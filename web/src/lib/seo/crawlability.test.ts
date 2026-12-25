import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { middleware } from '@/middleware';
import {
  buildContactPageJsonLd,
  buildOrganizationJsonLd,
  HOME_SEO_TITLE,
  STATIC_INDEXABLE_PATHS,
} from '@/lib/seo';
import { COMPETITOR_PROFILES, COMPETITOR_SLUGS } from '@/lib/seo/competitors';
import { buildAllIndexableSiteUrls } from '@/lib/seo/indexnow';
import { buildLlmsTxt } from '@/lib/seo/llms';
import { buildRobotsTxt } from '@/lib/seo/robots';
import { buildSitemap } from '@/lib/seo/sitemap';
import { SITE_CONFIG } from '@/lib/site-config';
import {
  generateMetadata as generateBlogMetadata,
  generateStaticParams as generateBlogStaticParams,
} from '@/app/blog/[slug]/page';
import {
  generateMetadata as generateVsMetadata,
  generateStaticParams as generateVsStaticParams,
} from '@/app/vs/[competitor]/page';

function makeRequest(url: string, headers: Record<string, string>) {
  return new NextRequest(url, { headers });
}

describe('SEO title, NAP consistency, blog crawlability, and competitor pages', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ROOT_DOMAIN', 'bookturfly.in');
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://bookturfly.in');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://demo.supabase.co');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'public-anon-key');
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.unstubAllEnvs();
  });

  it('uses the commercial homepage title tag without duplicating brand name and stays under 60 chars', () => {
    expect(HOME_SEO_TITLE).toBe(
      '0% Commission Turf Booking Software India | BookTurfly'
    );
    expect(HOME_SEO_TITLE.length).toBeLessThanOrEqual(60);
  });

  it('emits a single canonical NAP phone (+919225133102) across Organization and ContactPage JSON-LD', () => {
    expect(SITE_CONFIG.businessPhone).toBe('+919225133102');
    expect(SITE_CONFIG.businessPhoneDisplay).toBe('+91 92251 33102');
    expect(SITE_CONFIG.whatsappNumber).toBe('919225133102');

    const org = buildOrganizationJsonLd('https://bookturfly.in') as any;
    const contact = buildContactPageJsonLd('https://bookturfly.in') as any;

    expect(org.telephone).toBe('+919225133102');
    expect(org.contactPoint.telephone).toBe('+919225133102');
    expect(org.contactPoint.availableLanguage).toContain('Marathi');

    expect(contact['@type']).toBe('ContactPage');
    expect(contact.mainEntity.telephone).toBe('+919225133102');
    expect(contact.mainEntity.contactPoint.telephone).toBe('+919225133102');

    const serialized = JSON.stringify({ org, contact });
    expect(serialized).not.toContain('89833');
    expect(serialized).not.toContain('55654');
  });

  it('serves blog, contact, and competitor URLs with 200 OK and zero external RPCs for crawlers', async () => {
    const fetchSpy = vi.fn(() => {
      throw new Error('middleware must not call external fetch for platform host crawlers');
    });
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    const crawlerAgents = [
      'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
      'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
      'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)',
      'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0)',
      'curl/8.7.1',
      '',
    ];

    const targetUrls = [
      'https://bookturfly.in/',
      'https://bookturfly.in/contact',
      'https://bookturfly.in/blog',
      'https://bookturfly.in/blog/manage-walk-in-cash-and-upi-turf-payments-cleanly',
      'https://www.bookturfly.in/blog/manage-walk-in-cash-and-upi-turf-payments-cleanly',
      'https://bookturfly.in/vs/playo',
      'https://bookturfly.in/vs/hudle',
      'https://bookturfly.in/playo-pricing',
      'https://bookturfly.in/hudle-pricing',
    ];

    for (const url of targetUrls) {
      const parsed = new URL(url);
      for (const ua of crawlerAgents) {
        const headers: Record<string, string> = { host: parsed.host };
        if (ua) headers['user-agent'] = ua;
        const res = await middleware(makeRequest(url, headers));
        expect(res.status).toBe(200);
        expect(res.headers.get('location')).toBeNull();
        expect(res.headers.get('x-robots-tag')).toBeNull();
        const cc = res.headers.get('cache-control') || '';
        expect(cc).not.toContain('no-store');
        expect(cc).not.toContain('private');
      }
    }

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('pre-renders the cash & UPI blog playbook with full indexable metadata', async () => {
    const params = generateBlogStaticParams();
    expect(params).toContainEqual({
      slug: 'manage-walk-in-cash-and-upi-turf-payments-cleanly',
    });

    const meta = await generateBlogMetadata({
      params: Promise.resolve({
        slug: 'manage-walk-in-cash-and-upi-turf-payments-cleanly',
      }),
    });
    expect(String(meta.title)).toContain('Walk-In Cash');
    expect(meta.alternates?.canonical).toBe(
      '/blog/manage-walk-in-cash-and-upi-turf-payments-cleanly'
    );
    expect((meta.robots as any)?.index).toBe(true);
  });

  it('generates static params, accurate disclaimers, and full SEO index coverage for Playo and Hudle pages', async () => {
    const vsParams = generateVsStaticParams();
    expect(vsParams).toEqual([
      { competitor: 'playo' },
      { competitor: 'hudle' },
      { competitor: 'district-play' },
      { competitor: 'turftown' },
      { competitor: 'turf-captain' },
      { competitor: 'playzo' },
    ]);

    for (const slug of COMPETITOR_SLUGS) {
      const profile = COMPETITOR_PROFILES[slug];
      expect(profile.termsDisclaimer.toLowerCase()).toContain('negotiation');
      expect(profile.vsFaqs.length).toBeGreaterThanOrEqual(4);
      expect(profile.pricingFaqs.length).toBeGreaterThanOrEqual(4);

      const meta = await generateVsMetadata({
        params: Promise.resolve({ competitor: slug }),
      });
      expect(meta.alternates?.canonical).toBe(`/vs/${slug}`);
      expect((meta.robots as any)?.index).toBe(true);
    }

    const staticPaths = STATIC_INDEXABLE_PATHS.map((entry) => entry.path);
    const sitemapUrls = buildSitemap({ siteUrl: 'https://bookturfly.in', venues: [] }).map(
      (entry) => entry.url
    );
    const indexNowUrls = buildAllIndexableSiteUrls('https://bookturfly.in');
    const llms = buildLlmsTxt({ appUrl: 'https://bookturfly.in', venues: [] });
    const robots = buildRobotsTxt({ siteUrl: 'https://bookturfly.in' });

    for (const path of [
      '/vs/playo',
      '/vs/hudle',
      '/vs/district-play',
      '/playo-pricing',
      '/hudle-pricing',
      '/district-play-pricing',
      '/box-cricket-booking-software',
    ]) {
      expect(staticPaths).toContain(path);
      expect(sitemapUrls).toContain(`https://bookturfly.in${path}`);
      expect(indexNowUrls).toContain(`https://bookturfly.in${path}`);
      expect(llms).toContain(`https://bookturfly.in${path}`);
    }

    expect(robots).toContain('Allow: /blog');
    expect(robots).toContain('Allow: /blog/');
    expect(robots).toContain('Allow: /vs/');
    expect(robots).toContain('Allow: /playo-pricing');
    expect(robots).toContain('Allow: /hudle-pricing');
  });
});

import { describe, expect, it } from 'vitest';
import { BLOG_ARTICLES } from '@/lib/blog/articles';
import { buildRssFeed, staticFeedPubDate } from './feed';
import { SITE_CONTENT_UPDATED } from '@/lib/seo';

const SITE = 'https://turfly.in';

function venues() {
  return [
    {
      slug: 'fresh-pitch',
      name: 'Fresh Pitch & Turf "Anna Nagar"',
      locality: 'Adyar',
      city: 'Chennai',
      starting_price_paise: 80000,
      published_at: '2026-10-01T10:00:00Z',
      created_at: '2026-09-01T10:00:00Z',
    },
    {
      slug: 'sun-turf',
      name: 'Sun Turf',
      locality: null,
      city: null,
      starting_price_paise: null,
      published_at: null,
      created_at: '2026-09-02T10:00:00Z',
    },
  ];
}

describe('buildRssFeed', () => {
  it('emits a valid RSS 2.0 envelope with static marketing items', () => {
    const xml = buildRssFeed({ siteUrl: SITE, venues: [] });
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<rss version="2.0"');
    expect(xml).toContain(`<title>BookTurfly</title>`);
    expect(xml).toContain(`<link>${SITE}</link>`);
    expect(xml).toContain('<language>en-IN</language>');
    expect(xml).toContain(`<atom:link href="${SITE}/feed.xml" rel="self" type="application/rss+xml" />`);
    expect(xml).toContain(`<link>${SITE}/for-owners</link>`);
    expect(xml).toContain(`<link>${SITE}/for-players</link>`);
    expect(xml).toContain(`<pubDate>${staticFeedPubDate()}</pubDate>`);
  });

  it('escapes ampersands, angle brackets and quotes in titles', () => {
    const xml = buildRssFeed({ siteUrl: SITE, venues: venues() });
    expect(xml).toContain('<title>Fresh Pitch &amp; Turf &quot;Anna Nagar&quot;</title>');
    expect(xml).not.toContain('Fresh Pitch & Turf');
    expect(xml).not.toContain('"Anna Nagar"</title>');
  });

  it('uses the canonical venue URL as link and guid and the exposed timestamp as pubDate', () => {
    const xml = buildRssFeed({ siteUrl: SITE, venues: venues() });
    const item = xml.split('    <item>').find((chunk) => chunk.includes('/t/fresh-pitch')) || '';
    expect(xml).toContain(`<link>${SITE}/t/fresh-pitch</link>`);
    expect(xml).toContain(`<guid isPermaLink="true">${SITE}/t/fresh-pitch</guid>`);
    expect(item).toContain(`<pubDate>${new Date('2026-10-01T10:00:00Z').toUTCString()}</pubDate>`);
  });

  it('falls back to city-less descriptions and created_at timestamps', () => {
    const xml = buildRssFeed({ siteUrl: SITE, venues: venues() });
    expect(xml).toContain('<description>A public venue site on BookTurfly.</description>');
    expect(xml).toContain(`<pubDate>${new Date('2026-09-02T10:00:00Z').toUTCString()}</pubDate>`);
  });

  it('keeps static pubDates fixed and independent of build time', () => {
    expect(staticFeedPubDate()).toBe(new Date(`${SITE_CONTENT_UPDATED}T00:00:00Z`).toUTCString());
  });

  it('syndicates blog articles newest-first with MRSS 1200x675 preview images for Google Discover', () => {
    const xml = buildRssFeed({ siteUrl: SITE, venues: [] });
    expect(xml).toContain('xmlns:media="http://search.yahoo.com/mrss/"');

    const sortedArticles = BLOG_ARTICLES.slice().sort(
      (a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.slug.localeCompare(b.slug)
    );
    const firstSlug = sortedArticles[0].slug;
    const lastSlug = sortedArticles[sortedArticles.length - 1].slug;

    expect(xml.indexOf(`/blog/${firstSlug}</link>`)).toBeGreaterThan(-1);
    expect(xml.indexOf(`/blog/${firstSlug}</link>`)).toBeLessThan(xml.indexOf(`/blog/${lastSlug}</link>`));

    const firstChunk = xml.split('    <item>').find((chunk) => chunk.includes(`/blog/${firstSlug}`)) || '';
    expect(firstChunk).toContain(`<category>`);
    expect(firstChunk).toContain(
      `<media:content url="${SITE}/blog/${firstSlug}/opengraph-image" medium="image" type="image/png" width="1200" height="675" />`
    );
  });
});

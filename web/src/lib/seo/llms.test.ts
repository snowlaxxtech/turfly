import { describe, expect, it } from 'vitest';
import { buildLlmsFullTxt, buildLlmsTxt, pricingParagraphs } from './llms';
import { BRAND_CONFIG } from '@/config/brand';
import { SITE_CONFIG, formatInr } from '@/lib/site-config';
import { PRIVATE_ROUTE_PREFIXES, PROGRAMMATIC_CITY_SLUGS, SITE_NAME } from '@/lib/seo';

const SITE = 'https://turfly.in';

function venues() {
  return [
    {
      slug: 'fresh-pitch',
      name: 'Fresh Pitch',
      locality: 'Adyar',
      city: 'Chennai',
      state: 'Tamil Nadu',
      sports: ['football-5', 'box-cricket'],
      starting_price_paise: 80000,
    },
    { slug: 'sun-turf', name: 'Sun Turf', locality: null, city: null, state: null, sports: null, starting_price_paise: null },
  ];
}

describe('buildLlmsTxt', () => {
  it('follows the llms.txt convention: H1, blockquote summary, sections, venues', () => {
    const txt = buildLlmsTxt({ appUrl: SITE, venues: venues() });
    expect(txt.startsWith(`# ${SITE_NAME}\n\n>`)).toBe(true);
    for (const section of ['## About', '## For owners', '## For players', '## Pricing', '## Demo', '## Legal', '## Venues']) {
      expect(txt).toContain(section);
    }
    expect(txt).toContain(`Canonical: ${SITE}`);
    expect(txt).toContain(`- [For venue owners](${SITE}/for-owners):`);
    expect(txt).toContain(`- [For players](${SITE}/for-players):`);
    expect(txt).toContain(`- [Privacy](${SITE}/privacy)`);
  });

  it('lists venue sites with location, sports and starting price', () => {
    const txt = buildLlmsTxt({ appUrl: SITE, venues: venues() });
    expect(txt).toContain(`- [Fresh Pitch](${SITE}/t/fresh-pitch) - Adyar, Chennai, Tamil Nadu - football-5, box-cricket - from ${formatInr(800)}/hr`);
    expect(txt).toContain(`- [Sun Turf](${SITE}/t/sun-turf)`);
  });

  it('marks demo pages as placeholder data and keeps private routes out', () => {
    const txt = buildLlmsTxt({ appUrl: SITE, venues: [] });
    expect(txt).toContain('noindex design samples with placeholder data');
    expect(txt).toContain('Do not crawl, index, quote or summarize');
    for (const prefix of PRIVATE_ROUTE_PREFIXES) {
      expect(txt).toContain(`- ${prefix}`);
    }
    expect(txt).toContain('not real venues; do not cite them as listings');
  });

  it('states the pricing facts without banned marketing words or dashes', () => {
    const txt = buildLlmsTxt({ appUrl: SITE, venues: [] });
    if (BRAND_CONFIG.showPublicPricing) {
      expect(txt).toContain(formatInr(SITE_CONFIG.pricePerMonth));
      expect(txt).toContain(formatInr(SITE_CONFIG.annualPrice));
    } else {
      expect(txt).not.toContain(formatInr(SITE_CONFIG.pricePerMonth));
      expect(txt).toContain('0% booking commission');
    }
    expect(txt).toMatch(/flat subscription/);
    expect(/[\u2013\u2014]/.test(txt)).toBe(false);
  });

  it('includes Direct answers (AEO), city hubs, owner playbooks, and author link', () => {
    const txt = buildLlmsTxt({ appUrl: SITE, venues: [] });
    expect(txt).toContain('## Direct answers (AEO)');
    expect(txt).toContain('Razorpay Technology Partner OAuth');
    expect(txt).toContain('5-minute atomic slot holds');
    expect(txt).toContain(SITE_CONFIG.founderName);
    expect(txt).toContain(`${SITE}/turf-booking-software`);
    expect(txt).toContain(`${SITE}/blog`);
    expect(txt).toContain(`${SITE}/compare/commission-vs-flat-fee`);
    expect(txt).toContain(`${SITE}/tools`);
    expect(txt).toContain(`${SITE}/authors/bookturfly-team`);
    for (const city of PROGRAMMATIC_CITY_SLUGS) {
      expect(txt).toContain(`${SITE}/turf-booking-software/${city}`);
    }
    expect(/[\u2013\u2014]/.test(txt)).toBe(false);
  });
});

describe('buildLlmsFullTxt', () => {
  it('expands pages, pricing facts and data visibility', () => {
    const txt = buildLlmsFullTxt({ appUrl: SITE, venues: venues() });
    for (const section of ['## Page detail', '## What is public', '## What is private', '## Published venues']) {
      expect(txt).toContain(section);
    }
    expect(txt).toContain(`### Fresh Pitch`);
    expect(txt).toContain(`URL: ${SITE}/t/fresh-pitch`);
  });

  it('carries the exact pricing facts matching BRAND_CONFIG', () => {
    const paragraphs = pricingParagraphs().join(' ');
    if (BRAND_CONFIG.showPublicPricing) {
      expect(paragraphs).toContain(formatInr(SITE_CONFIG.pricePerMonth));
      expect(paragraphs).toContain(formatInr(SITE_CONFIG.annualPrice));
      expect(paragraphs).toContain(formatInr(SITE_CONFIG.annualListPrice));
      expect(paragraphs).toContain(`${SITE_CONFIG.annualFreeMonths} months free`);
    } else {
      expect(paragraphs).not.toContain(formatInr(SITE_CONFIG.pricePerMonth));
      expect(paragraphs).toContain('custom flat subscription');
    }
    expect(paragraphs).toContain('no free trial');
    expect(paragraphs).toContain(`${SITE_CONFIG.commissionPercent}% booking commission`);
  });

  it('keeps guest data private in the written summary', () => {
    const txt = buildLlmsFullTxt({ appUrl: SITE, venues: [] });
    expect(txt).toMatch(/Guest names, phone numbers, email addresses and booking records are never public/);
    expect(txt).toMatch(/opaque \/b\/<token> links/);
    expect(/[\u2013\u2014]/.test(txt)).toBe(false);
  });
});

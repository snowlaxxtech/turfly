import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildSitemap, venueLastModified, venueSitemapEntries } from './sitemap';
import {
  PROGRAMMATIC_CITY_SLUGS,
  SITE_CONTENT_UPDATED,
  STATIC_INDEXABLE_PATHS,
} from '@/lib/seo';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { listPublicVenueSummaries } from '@/lib/supabase/queries';

const SITE = 'https://turfly.in';

vi.mock('@/lib/supabase/clients', () => ({
  supabaseServerReadClient: vi.fn(),
}));

function venueRow(overrides: Record<string, unknown> = {}) {
  return {
    slug: 'fresh-pitch',
    published_at: '2026-10-01T10:00:00Z',
    created_at: '2026-09-01T10:00:00Z',
    site_pages: { enabled: ['about', 'faq', 'policies'] },
    ...overrides,
  };
}

function mockedDb(result: { data: unknown; error: unknown }): any {
  const chain: any = {};
  chain.select = vi.fn(() => chain);
  chain.order = vi.fn(() => chain);
  chain.limit = vi.fn(() => Promise.resolve(result));
  return {
    from: vi.fn((table: string) => {
      expect(table).toBe('public_venues');
      return chain;
    }),
  };
}

describe('sitemap builder', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('lists static marketing and legal routes with a stable lastModified', () => {
    const entries = buildSitemap({ siteUrl: SITE, venues: [] });
    const urls = entries.map((entry) => entry.url);
    expect(urls[0]).toBe(`${SITE}/`);
    expect(urls).toContain(`${SITE}/for-owners`);
    expect(urls).toContain(`${SITE}/for-players`);
    expect(urls).toContain(`${SITE}/turf-booking-software`);
    expect(urls).toContain(`${SITE}/authors/bookturfly-team`);
    for (const city of PROGRAMMATIC_CITY_SLUGS) {
      const cityEntry = entries.find((entry) => entry.url === `${SITE}/turf-booking-software/${city}`);
      expect(cityEntry).toBeDefined();
      expect(cityEntry?.priority).toBe(0.85);
      expect(cityEntry?.changeFrequency).toBe('weekly');
      expect(cityEntry?.lastModified).toEqual(new Date(`${SITE_CONTENT_UPDATED}T00:00:00Z`));
    }
    for (const path of ['/privacy', '/terms', '/refund', '/grievance']) {
      expect(urls).toContain(`${SITE}${path}`);
    }
    // /demo-website is noindex by design and must never appear.
    expect(urls).not.toContain(`${SITE}/demo-website`);
    expect(urls).not.toContain(`${SITE}/demo`);
    expect(entries[0].lastModified).toEqual(new Date(`${SITE_CONTENT_UPDATED}T00:00:00Z`));
  });

  it('adds venue homes and only enabled content pages from the mocked DB rows', () => {
    const entries = venueSitemapEntries(SITE, [
      venueRow(),
      venueRow({ slug: 'a1-turf', site_pages: { enabled: [] } }),
      venueRow({ slug: 'zz-park', site_pages: null }),
      venueRow({ slug: '' }),
    ]);
    const urls = entries.map((entry) => entry.url);
    expect(urls).toContain(`${SITE}/t/a1-turf`);
    expect(urls).toContain(`${SITE}/t/fresh-pitch`);
    expect(urls).toContain(`${SITE}/t/fresh-pitch/about`);
    expect(urls).toContain(`${SITE}/t/fresh-pitch/faq`);
    // 'policies' is not in VENUE_CONTENT_PAGE_IDS and disabled pages stay out.
    expect(urls).not.toContain(`${SITE}/t/fresh-pitch/policies`);
    // Output is deterministic regardless of DB order.
    expect(urls.indexOf(`${SITE}/t/a1-turf`)).toBeLessThan(urls.indexOf(`${SITE}/t/fresh-pitch`));
    expect(urls.filter((url) => url.startsWith(`${SITE}/t/`))).toHaveLength(5);
  });

  it('falls back to static and city hub entries only when the DB errors', () => {
    const entries = buildSitemap({ siteUrl: SITE, venues: [] });
    expect(entries.map((entry) => entry.url)).toHaveLength(
      STATIC_INDEXABLE_PATHS.length + PROGRAMMATIC_CITY_SLUGS.length
    );
    expect(entries.every((entry) => entry.url.startsWith(SITE))).toBe(true);
  });

  it('uses the newest exposed timestamp as lastmod', () => {
    expect(venueLastModified(venueRow())).toEqual(new Date('2026-10-01T10:00:00Z'));
    expect(venueLastModified({ slug: 'x', published_at: null, created_at: '2026-01-02T00:00:00Z' })).toEqual(
      new Date('2026-01-02T00:00:00Z')
    );
    expect(venueLastModified({ slug: 'x', published_at: null, created_at: null })).toBeNull();
  });
});

describe('listPublicVenueSummaries', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('selects only minimal public fields from the public_venues view', async () => {
    const rows = [
      {
        slug: 'fresh-pitch',
        name: 'Fresh Pitch',
        locality: 'Adyar',
        city: 'Chennai',
        state: 'Tamil Nadu',
        sports: ['football-5'],
        starting_price_paise: 80000,
        published_at: '2026-10-01T10:00:00Z',
        created_at: '2026-09-01T10:00:00Z',
        site_pages: { enabled: ['about'] },
      },
    ];
    vi.mocked(supabaseServerReadClient).mockResolvedValue(
      mockedDb({ data: rows, error: null }) as never
    );
    const venues = await listPublicVenueSummaries();
    expect(venues).toHaveLength(1);
    expect(venues[0]).toMatchObject({ slug: 'fresh-pitch', name: 'Fresh Pitch', city: 'Chennai' });
    // No PII columns are part of the summary contract.
    expect(Object.keys(venues[0]).sort()).toEqual(
      [
        'city',
        'created_at',
        'locality',
        'name',
        'published_at',
        'site_pages',
        'slug',
        'sports',
        'starting_price_paise',
        'state',
      ].sort()
    );
  });

  it('throws on a mocked DB failure so callers can fall back to static entries', async () => {
    vi.mocked(supabaseServerReadClient).mockResolvedValue(
      mockedDb({ data: null, error: { message: 'db down' } }) as never
    );
    await expect(listPublicVenueSummaries()).rejects.toThrow('db down');
  });
});

import type { MetadataRoute } from 'next';
import {
  PROGRAMMATIC_CITY_SLUGS,
  SITE_CONTENT_UPDATED,
  STATIC_INDEXABLE_PATHS,
  absoluteUrl,
} from '@/lib/seo';
import { VENUE_CONTENT_PAGE_IDS, normalizeEnabledSitePages } from '@/lib/venue-site/pages';

/** Timestamp columns the safe public_venues view exposes (it has no updated_at). */
export interface VenueSitemapRow {
  slug: string;
  published_at?: string | null;
  created_at?: string | null;
  site_pages?: { enabled?: unknown } | null;
}

export interface BuildSitemapInput {
  siteUrl: string;
  venues?: VenueSitemapRow[];
}

/** Fixed lastmod for static marketing and legal pages so output stays deterministic. */
export function staticSitemapLastModified(): Date {
  return new Date(`${SITE_CONTENT_UPDATED}T00:00:00Z`);
}

/** Latest timestamp the view exposes for a venue, or null when it has none. */
export function venueLastModified(venue: VenueSitemapRow): Date | null {
  const stamps = [venue.published_at, venue.created_at].filter(
    (value): value is string => typeof value === 'string' && value.length > 0
  );
  if (stamps.length === 0) return null;
  const latest = stamps.sort().at(-1)!;
  const date = new Date(latest);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Programmatic city hubs under /turf-booking-software/<city>. */
export function cityHubSitemapEntries(siteUrl: string): MetadataRoute.Sitemap {
  const lastModified = staticSitemapLastModified();
  return PROGRAMMATIC_CITY_SLUGS.map((city) => ({
    url: absoluteUrl(siteUrl, `/turf-booking-software/${city}`),
    lastModified,
    changeFrequency: 'weekly' as const,
    priority: 0.85,
  }));
}

function staticEntries(siteUrl: string): MetadataRoute.Sitemap {
  const lastModified = staticSitemapLastModified();
  const baseEntries: MetadataRoute.Sitemap = STATIC_INDEXABLE_PATHS.map((page) => ({
    url: absoluteUrl(siteUrl, page.path),
    lastModified,
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));
  return [...baseEntries, ...cityHubSitemapEntries(siteUrl)];
}

/** Venue home plus only the content pages the owner enabled (disabled pages 404). */
export function venueSitemapEntries(siteUrl: string, venues: VenueSitemapRow[]): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [];
  const rows = [...venues].sort((a, b) => a.slug.localeCompare(b.slug));
  for (const venue of rows) {
    const slug = typeof venue.slug === 'string' ? venue.slug.trim() : '';
    if (!slug) continue;
    const lastModified = venueLastModified(venue);
    entries.push({
      url: absoluteUrl(siteUrl, `/t/${slug}`),
      lastModified: lastModified ?? undefined,
      changeFrequency: 'daily',
      priority: 0.9,
    });
    const enabled = normalizeEnabledSitePages(venue.site_pages?.enabled ?? null).filter((page) =>
      (VENUE_CONTENT_PAGE_IDS as readonly string[]).includes(page)
    );
    for (const page of enabled) {
      entries.push({
        url: absoluteUrl(siteUrl, `/t/${slug}/${page}`),
        lastModified: lastModified ?? undefined,
        changeFrequency: 'monthly',
        priority: 0.6,
      });
    }
  }
  return entries;
}

/**
 * Combined sitemap: static marketing and legal routes first, then every public
 * venue site and its enabled content pages. Callers pass an empty venue list
 * (for example when the database is unavailable) so the static entries always ship.
 */
export function buildSitemap(input: BuildSitemapInput): MetadataRoute.Sitemap {
  return [...staticEntries(input.siteUrl), ...venueSitemapEntries(input.siteUrl, input.venues ?? [])];
}

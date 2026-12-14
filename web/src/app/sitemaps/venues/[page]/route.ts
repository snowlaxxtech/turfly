import { getRequestHostContext } from '@/lib/host';
import { isHostSearchIndexable } from '@/lib/security/indexing';
import {
  SITEMAP_PAGE_SIZE,
  sitemapUrlEntry,
  sitemapUrlSet,
  venueCanonicalUrl,
} from '@/lib/seo';
import { isSiteIndexingReady } from '@/lib/venue-site/schema';
import { resolveSiteConfigFromBranding } from '@/lib/venue-site/resolve';

export const dynamic = 'force-dynamic';

interface VenueRow {
  id: string;
  slug: string;
  about: string | null;
  seo_title: string | null;
  seo_description: string | null;
  published_at: string | null;
  created_at: string | null;
}

interface BrandingRow {
  venue_id: string;
  config: unknown;
  published_at: string | null;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ page: string }> }
) {
  const context = await getRequestHostContext();
  const developmentDiscovery = process.env.NODE_ENV !== 'production';
  if (!context.isMainHost || (!isHostSearchIndexable(context.hostname) && !developmentDiscovery)) {
    return new Response(sitemapUrlSet([]), {
      status: 404,
      headers: {
        'content-type': 'application/xml; charset=utf-8',
        'cache-control': 'private, no-store, max-age=0',
        'x-robots-tag': 'noindex, nofollow',
      },
    });
  }

  const { page } = await params;
  const pageNumber = Number.parseInt(page.replace(/\.xml$/, ''), 10);
  if (!Number.isInteger(pageNumber) || pageNumber < 1) {
    return new Response('Not found', { status: 404 });
  }

  const { supabaseServerReadClient } = await import('@/lib/supabase/clients');
  const supabase = await supabaseServerReadClient();
  const from = (pageNumber - 1) * SITEMAP_PAGE_SIZE;
  const to = from + SITEMAP_PAGE_SIZE - 1;
  const { data: venues } = await supabase
    .from('public_venues')
    .select('id, slug, about, seo_title, seo_description, published_at, created_at')
    .order('created_at', { ascending: true })
    .range(from, to);

  const rows = (venues as VenueRow[] | null) || [];
  const ids = rows.map((venue) => venue.id);
  const branding = ids.length > 0
    ? await supabase
        .from('public_venue_branding')
        .select('venue_id, config, published_at')
        .in('venue_id', ids)
    : { data: [] as BrandingRow[] };
  const brandingByVenue = new Map(
    ((branding.data as BrandingRow[] | null) || []).map((row) => [row.venue_id, row])
  );

  const entries: string[] = [];
  for (const venue of rows) {
    const brandingRow = brandingByVenue.get(venue.id);
    if (brandingRow) {
      const resolved = resolveSiteConfigFromBranding(brandingRow.config, {
        about: venue.about,
        seoTitle: venue.seo_title,
        seoDescription: venue.seo_description,
      });
      if (!isSiteIndexingReady(resolved)) continue;
    }

    const timestamps = [venue.published_at, venue.created_at, brandingRow?.published_at].filter(
      (value): value is string => typeof value === 'string' && value.length > 0
    );
    const lastmod = timestamps.sort().at(-1);
    const canonical = venueCanonicalUrl(context, { venue });
    entries.push(sitemapUrlEntry({
      loc: canonical,
      lastmod,
      changefreq: 'daily',
      priority: 0.9,
    }));
    entries.push(sitemapUrlEntry({
      loc: `${canonical}/policies`,
      lastmod,
      changefreq: 'monthly',
      priority: 0.5,
    }));
  }

  if (entries.length === 0) {
    return new Response('Not found', {
      status: 404,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': 'public, s-maxage=300, stale-while-revalidate=3600',
        'x-robots-tag': 'noindex, nofollow',
      },
    });
  }

  return new Response(sitemapUrlSet(entries), {
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      'cache-control': 'public, s-maxage=600, stale-while-revalidate=86400',
    },
  });
}

import { getRequestHostContext } from '@/lib/host';
import { getPublicVenueBySlug } from '@/lib/supabase/queries';
import { isHostSearchIndexable } from '@/lib/security/indexing';
import {
  SITEMAP_PAGE_SIZE,
  sitemapIndex,
  sitemapUrlEntry,
  sitemapUrlSet,
  venueCanonicalUrl,
  venueIndexState,
} from '@/lib/seo';
import { isSiteIndexingReady } from '@/lib/venue-site/schema';
import { resolveSiteConfigFromBranding } from '@/lib/venue-site/resolve';

export const dynamic = 'force-dynamic';

const NO_STORE = 'private, no-store, max-age=0';

function unavailable(): Response {
  return new Response('Not found', {
    status: 404,
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': NO_STORE,
      'x-robots-tag': 'noindex, nofollow',
    },
  });
}

export async function GET() {
  const developmentDiscovery = process.env.NODE_ENV !== 'production';
  const context = await getRequestHostContext();
  if (!isHostSearchIndexable(context.hostname) && !developmentDiscovery) return unavailable();

  if (!context.isMainHost && context.tenantSlug) {
    const program = await getPublicVenueBySlug(context.tenantSlug).catch(() => null);
    const state = venueIndexState(program);
    if (!state.indexable || !program) return unavailable();

    const { supabaseServerReadClient } = await import('@/lib/supabase/clients');
    const supabase = await supabaseServerReadClient();
    const [{ data: venueRow }, { data: brandingRow }] = await Promise.all([
      supabase
        .from('public_venues')
        .select('published_at, created_at')
        .eq('slug', program.venue.slug)
        .maybeSingle(),
      supabase
        .from('public_venue_branding')
        .select('published_at')
        .eq('venue_id', program.venue.id)
        .maybeSingle(),
    ]);
    const timestamps = [
      (venueRow as { published_at?: string | null; created_at?: string | null } | null)?.published_at,
      (venueRow as { created_at?: string | null } | null)?.created_at,
      (brandingRow as { published_at?: string | null } | null)?.published_at,
    ].filter((value): value is string => typeof value === 'string' && value.length > 0);
    const lastmod = timestamps.sort().at(-1);

    const canonical = venueCanonicalUrl(context, program);
    const entries = [
      sitemapUrlEntry({ loc: canonical, lastmod, changefreq: 'daily', priority: 1 }),
      sitemapUrlEntry({ loc: `${canonical}/policies`, lastmod, changefreq: 'monthly', priority: 0.6 }),
    ];
    return new Response(sitemapUrlSet(entries), {
      headers: {
        'content-type': 'application/xml; charset=utf-8',
        'cache-control': 'public, s-maxage=600, stale-while-revalidate=86400',
      },
    });
  }

  if (!context.isMainHost) return unavailable();

  const { supabaseServerReadClient } = await import('@/lib/supabase/clients');
  const supabase = await supabaseServerReadClient();
  const [{ data: venueRows }, { data: brandingRows }] = await Promise.all([
    supabase
      .from('public_venues')
      .select('id, slug, about, seo_title, seo_description, published_at, created_at')
      .order('created_at', { ascending: true }),
    supabase.from('public_venue_branding').select('venue_id, config, published_at'),
  ]);

  const brandingByVenue = new Map(
    (
      (brandingRows as { venue_id: string; config: unknown; published_at: string | null }[] | null) ||
      []
    ).map((row) => [row.venue_id, row])
  );

  let indexableVenueCount = 0;
  let venueLastmod: string | undefined;

  for (const venue of (venueRows as
    | {
        id: string;
        slug: string;
        about: string | null;
        seo_title: string | null;
        seo_description: string | null;
        published_at: string | null;
        created_at: string | null;
      }[]
    | null) || []) {
    const brandingRow = brandingByVenue.get(venue.id);
    if (brandingRow) {
      const resolved = resolveSiteConfigFromBranding(brandingRow.config, {
        about: venue.about,
        seoTitle: venue.seo_title,
        seoDescription: venue.seo_description,
      });
      if (!isSiteIndexingReady(resolved)) continue;
    }
    indexableVenueCount += 1;
    const candidateLastmod = [venue.published_at, venue.created_at, brandingRow?.published_at]
      .filter((v): v is string => typeof v === 'string' && v.length > 0)
      .sort()
      .at(-1);
    if (candidateLastmod && (!venueLastmod || candidateLastmod > venueLastmod)) {
      venueLastmod = candidateLastmod;
    }
  }

  const pages = indexableVenueCount > 0 ? Math.ceil(indexableVenueCount / SITEMAP_PAGE_SIZE) : 0;
  const entries = [
    { loc: `${context.appUrl}/sitemaps/main.xml` },
    ...Array.from({ length: pages }, (_, index) => ({
      loc: `${context.appUrl}/sitemaps/venues/${index + 1}.xml`,
      lastmod: venueLastmod,
    })),
  ];

  return new Response(sitemapIndex(entries), {
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      'cache-control': 'public, s-maxage=600, stale-while-revalidate=86400',
    },
  });
}

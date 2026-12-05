import { getRequestHostContext } from '@/lib/host';
import { getPublicVenueBySlug, listPublicVenueSummaries } from '@/lib/supabase/queries';
import { parseVenueBranding } from '@/lib/venue-theme';
import { SEARCH_INDEX_BLOCKER_HINTS, searchIndexingBlocker } from '@/lib/security/indexing';
import { SITE_NAME, venueCanonicalUrl, venueIndexState, venueLlmsText } from '@/lib/seo';
import { buildLlmsTxt, type LlmsVenueSummary } from '@/lib/seo/llms';

export const dynamic = 'force-dynamic';

const NO_STORE = 'private, no-store, max-age=0';

export async function GET() {
  const developmentDiscovery = process.env.NODE_ENV !== 'production';
  const context = await getRequestHostContext();
  const blocker = searchIndexingBlocker(process.env, context.hostname);

  if (blocker && !developmentDiscovery) {
    return new Response(`# ${SITE_NAME}\n\n> ${SEARCH_INDEX_BLOCKER_HINTS[blocker]}\n`, {
      status: 404,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': NO_STORE,
        'x-robots-tag': 'noindex, nofollow',
      },
    });
  }

  if (!context.isMainHost && context.tenantSlug) {
    const program = await getPublicVenueBySlug(context.tenantSlug).catch(() => null);
    if (!venueIndexState(program).indexable || !program) {
      return new Response(`# ${SITE_NAME}\n\n> This venue is not currently public.\n`, {
        status: 404,
        headers: {
          'content-type': 'text/plain; charset=utf-8',
          'cache-control': NO_STORE,
          'x-robots-tag': 'noindex, nofollow',
        },
      });
    }
    const branding = parseVenueBranding(program.branding);
    return new Response(venueLlmsText(program, branding, venueCanonicalUrl(context, program)), {
      headers: {
        'content-type': 'text/markdown; charset=utf-8',
        'cache-control': 'public, s-maxage=600, stale-while-revalidate=86400',
      },
    });
  }

  let venues: LlmsVenueSummary[] = [];
  try {
    venues = await listPublicVenueSummaries();
  } catch {
    // The index must still serve if the database is unavailable.
    venues = [];
  }

  return new Response(buildLlmsTxt({ appUrl: context.appUrl, venues }), {
    headers: {
      'content-type': 'text/markdown; charset=utf-8',
      'cache-control': 'public, s-maxage=600, stale-while-revalidate=86400',
    },
  });
}

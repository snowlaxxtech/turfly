import { getRequestHostContext } from '@/lib/host';
import { getPublicVenueBySlug } from '@/lib/supabase/queries';
import { isHostSearchIndexable, SEARCH_INDEX_BLOCKER_HINTS, searchIndexingBlocker } from '@/lib/security/indexing';
import { isVenueIndexable } from '@/lib/seo';
import { buildRobotsTxt } from '@/lib/seo/robots';

export const dynamic = 'force-dynamic';

const NO_STORE = 'private, no-store, max-age=0';

function disallowAll(reason: string): Response {
  const body = ['# BookTurfly', `# ${reason}`, 'User-agent: *', 'Disallow: /', ''].join('\n');
  return new Response(body, {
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

  if (!isHostSearchIndexable(context.hostname) && !developmentDiscovery) {
    const blocker = searchIndexingBlocker(process.env, context.hostname);
    return disallowAll(
      blocker ? SEARCH_INDEX_BLOCKER_HINTS[blocker] : 'This deployment is not indexable.'
    );
  }

  if (!context.isMainHost) {
    const program = context.tenantSlug
      ? await getPublicVenueBySlug(context.tenantSlug).catch(() => null)
      : null;
    if (!isVenueIndexable(program)) {
      return disallowAll('This venue is not currently indexable.');
    }
    const lines = buildRobotsTxt({ siteUrl: context.baseUrl, heading: '# BookTurfly venue robots' });
    return new Response(lines + '\n', {
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': 'public, s-maxage=600, stale-while-revalidate=86400',
        'x-robots-tag': 'all',
      },
    });
  }

  const body = buildRobotsTxt({ siteUrl: context.appUrl });
  return new Response(body, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, s-maxage=3600, stale-while-revalidate=86400',
      'x-robots-tag': 'all',
    },
  });
}

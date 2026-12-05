import { buildRssFeed, type FeedVenue } from '@/lib/seo/feed';
import { siteUrl } from '@/lib/seo/site-url';
import { listPublicVenueSummaries } from '@/lib/supabase/queries';

export const revalidate = 3600;

/**
 * RSS 2.0 feed of public pages and public venue sites. If the database is
 * unavailable the static items still ship.
 */
export async function GET(): Promise<Response> {
  let venues: FeedVenue[] = [];
  try {
    venues = await listPublicVenueSummaries();
  } catch {
    venues = [];
  }
  return new Response(buildRssFeed({ siteUrl: siteUrl(), venues }), {
    headers: {
      'content-type': 'application/rss+xml; charset=utf-8',
      'cache-control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}

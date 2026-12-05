import { BLOG_ARTICLES } from '@/lib/blog/articles';
import { getRequestHostContext } from '@/lib/host';
import { isHostSearchIndexable } from '@/lib/security/indexing';
import {
  PROGRAMMATIC_CITY_SLUGS,
  SITE_CONTENT_UPDATED,
  STATIC_INDEXABLE_PATHS,
  absoluteUrl,
  sitemapUrlEntry,
  sitemapUrlSet,
} from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function GET() {
  const developmentDiscovery = process.env.NODE_ENV !== 'production';
  const context = await getRequestHostContext();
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
  const staticEntries = STATIC_INDEXABLE_PATHS.map((page) =>
    sitemapUrlEntry({
      loc: absoluteUrl(context.appUrl, page.path),
      lastmod: SITE_CONTENT_UPDATED,
      changefreq: page.changeFrequency,
      priority: page.priority,
    })
  );
  const cityEntries = PROGRAMMATIC_CITY_SLUGS.map((city) =>
    sitemapUrlEntry({
      loc: absoluteUrl(context.appUrl, `/turf-booking-software/${city}`),
      lastmod: SITE_CONTENT_UPDATED,
      changefreq: 'weekly',
      priority: 0.85,
    })
  );
  const articleEntries = BLOG_ARTICLES.map((article) =>
    sitemapUrlEntry({
      loc: absoluteUrl(context.appUrl, `/blog/${article.slug}`),
      lastmod: article.updatedAt || article.publishedAt,
      changefreq: 'monthly',
      priority: 0.7,
    })
  );
  return new Response(sitemapUrlSet([...staticEntries, ...cityEntries, ...articleEntries]), {
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      'cache-control': 'public, s-maxage=600, stale-while-revalidate=86400',
    },
  });
}

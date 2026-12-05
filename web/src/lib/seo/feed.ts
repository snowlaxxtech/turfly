import { BLOG_ARTICLES } from '@/lib/blog/articles';
import { SITE_CONTENT_UPDATED, SITE_DESCRIPTION, SITE_NAME, escapeXml } from '@/lib/seo';
import { formatInr } from '@/lib/site-config';

/** Public venue fields needed by the RSS feed. No PII, no owner data. */
export interface FeedVenue {
  slug: string;
  name: string;
  locality?: string | null;
  city?: string | null;
  starting_price_paise?: number | null;
  published_at?: string | null;
  created_at?: string | null;
}

export interface BuildRssFeedInput {
  siteUrl: string;
  venues?: FeedVenue[];
}

/** Fixed pubDate for the static marketing items so output stays deterministic. */
export function staticFeedPubDate(): string {
  return new Date(`${SITE_CONTENT_UPDATED}T00:00:00Z`).toUTCString();
}

function rfc822Timestamp(value: string | null | undefined): string | null {
  if (!value) return null;
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : value;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date.toUTCString();
}

function venueDescription(venue: FeedVenue): string {
  const where = [venue.locality, venue.city].filter(Boolean).join(', ');
  const parts = [where];
  if (typeof venue.starting_price_paise === 'number' && venue.starting_price_paise > 0) {
    parts.push(`from ${formatInr(Math.round(venue.starting_price_paise / 100))}/hr`);
  }
  return parts.filter(Boolean).join(' - ') || 'A public venue site on BookTurfly.';
}

function feedItem(input: {
  title: string;
  link: string;
  description: string;
  pubDate: string;
  category?: string;
  mediaImageUrl?: string;
}): string {
  const lines = [
    '    <item>',
    `      <title>${escapeXml(input.title)}</title>`,
    `      <link>${escapeXml(input.link)}</link>`,
    `      <guid isPermaLink="true">${escapeXml(input.link)}</guid>`,
    `      <pubDate>${escapeXml(input.pubDate)}</pubDate>`,
  ];
  if (input.category) {
    lines.push(`      <category>${escapeXml(input.category)}</category>`);
  }
  lines.push(`      <description>${escapeXml(input.description)}</description>`);
  if (input.mediaImageUrl) {
    lines.push(
      `      <media:content url="${escapeXml(input.mediaImageUrl)}" medium="image" type="image/png" width="1200" height="675" />`
    );
  }
  lines.push('    </item>');
  return lines.join('\n');
}

/**
 * RSS 2.0 + MRSS feed for Google Discover and feed syndication: owner playbook
 * articles (sorted newest publishedAt first with 16:9 1200x675 previews), core
 * public marketing pages, and published venue sites. Every value is XML-escaped.
 */
export function buildRssFeed(input: BuildRssFeedInput): string {
  const siteUrl = input.siteUrl.replace(/\/+$/, '');
  const staticPubDate = staticFeedPubDate();

  const articleItems = BLOG_ARTICLES.slice()
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.slug.localeCompare(b.slug))
    .map((article) => {
      const link = `${siteUrl}/blog/${article.slug}`;
      return feedItem({
        title: article.title,
        link,
        category: article.category,
        description: article.description || article.excerpt,
        pubDate: rfc822Timestamp(article.publishedAt) || staticPubDate,
        mediaImageUrl: `${siteUrl}/blog/${article.slug}/opengraph-image`,
      });
    });

  const staticItems = [
    {
      title: `${SITE_NAME} - Your turf booking website`,
      link: `${siteUrl}/`,
      description: SITE_DESCRIPTION,
      pubDate: staticPubDate,
    },
    {
      title: 'For venue owners',
      link: `${siteUrl}/for-owners`,
      description: 'Publish a venue website and manage courts, pricing and bookings.',
      pubDate: staticPubDate,
    },
    {
      title: 'For players',
      link: `${siteUrl}/for-players`,
      description: "How to book through a venue's own booking link.",
      pubDate: staticPubDate,
    },
  ].map(feedItem);

  const venueItems = (input.venues ?? [])
    .slice()
    .sort((a, b) => a.slug.localeCompare(b.slug))
    .map((venue) => {
      const link = `${siteUrl}/t/${venue.slug}`;
      return feedItem({
        title: venue.name,
        link,
        description: venueDescription(venue),
        pubDate: rfc822Timestamp(venue.published_at || venue.created_at) || staticPubDate,
      });
    });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">',
    '  <channel>',
    `    <title>${escapeXml(SITE_NAME)}</title>`,
    `    <link>${escapeXml(siteUrl)}</link>`,
    `    <description>${escapeXml(SITE_DESCRIPTION)}</description>`,
    '    <language>en-IN</language>',
    `    <lastBuildDate>${escapeXml(staticPubDate)}</lastBuildDate>`,
    `    <atom:link href="${escapeXml(`${siteUrl}/feed.xml`)}" rel="self" type="application/rss+xml" />`,
    ...articleItems,
    ...staticItems,
    ...venueItems,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}

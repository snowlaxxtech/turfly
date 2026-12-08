import { AI_CRAWLERS, PRIVATE_ROUTE_PREFIXES } from '@/lib/seo';

/**
 * Public paths called out explicitly in every crawler group. They are already
 * covered by `Allow: /`, but naming them documents that public marketing,
 * legal and venue-site routes stay open even as private prefixes grow.
 * Only real routes under src/app may appear here.
 */
export const ROBOTS_EXPLICIT_PUBLIC_PATHS = [
  '/for-owners',
  '/for-players',
  '/how-it-works',
  '/turf-booking-software',
  '/box-cricket-booking-software',
  '/blog',
  '/blog/',
  '/compare/',
  '/vs/',
  '/playo-pricing',
  '/hudle-pricing',
  '/district-play-pricing',
  '/tools',
  '/about',
  '/faq',
  '/contact',
  '/privacy',
  '/terms',
  '/refund',
  '/grievance',
  '/t/',
] as const;

function groupLines(userAgents: readonly string[]): string[] {
  const lines: string[] = [];
  for (const userAgent of userAgents) {
    lines.push(`User-agent: ${userAgent}`);
    lines.push('Allow: /');
    for (const path of ROBOTS_EXPLICIT_PUBLIC_PATHS) {
      lines.push(`Allow: ${path}`);
    }
    for (const prefix of PRIVATE_ROUTE_PREFIXES) {
      lines.push(`Disallow: ${prefix}`);
    }
    lines.push('');
  }
  return lines;
}

/**
 * robots.txt body for an indexable host. One rule group for all user agents
 * (plus explicit public allows) and one group per AI crawler, each with the
 * identical disallow list so private areas stay closed to every crawler.
 */
export function buildRobotsTxt(input: { siteUrl: string; heading?: string }): string {
  return [
    input.heading ?? '# BookTurfly robots',
    `# Canonical host: ${input.siteUrl}`,
    '',
    ...groupLines(['*']),
    '# Search and AI crawlers are welcome on public venue and owner-information pages.',
    ...groupLines(AI_CRAWLERS),
    `Sitemap: ${input.siteUrl}/sitemap.xml`,
    `# RSS feed: ${input.siteUrl}/feed.xml`,
    `# LLM index: ${input.siteUrl}/llms.txt`,
    `# Full LLM index: ${input.siteUrl}/llms-full.txt`,
    '',
  ].join('\n');
}

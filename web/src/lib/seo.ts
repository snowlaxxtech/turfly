import { SPORTS } from '@/lib/domain';
import { resolveAppUrl } from '@/lib/app-url';
import { BRAND_CONFIG } from '@/config/brand';
import { SITE_CONFIG } from '@/lib/site-config';
import type { VenueWithProgram } from '@/lib/supabase/queries';
import type { VenueBrandingConfig } from '@/lib/venue-theme';
import type { RequestHostContext } from '@/lib/host';
import { isSiteIndexingReady } from '@/lib/venue-site/schema';
import { resolveSiteConfigFromBranding } from '@/lib/venue-site/resolve';

export const SITE_NAME = 'BookTurfly';
export const HOME_SEO_TITLE =
  '0% Commission Turf Booking Software India | BookTurfly';
export const SITE_TAGLINE = 'The venue operating system for Indian sport';
export const SITE_DESCRIPTION =
  'Zero-commission turf booking software for Indian sports turfs. Branded website, 5-min UPI holds & caretaker cash desk.';
export const SITE_COMPANY_SUMMARY =
  'BookTurfly is a zero-commission turf booking software and venue operating system for sports venues in India. Owners publish a branded booking website and manage courts, hours, pricing, staff and bookings from one console. Each venue keeps its own booking link and customer relationship.';
export const SITE_AUDIENCE =
  'Sports venue owners and operators in India, and the players who book directly with those venues.';
export const SITE_CONTENT_UPDATED = '2026-12-30';
export const SITEMAP_PAGE_SIZE = 1_000;

export const PROGRAMMATIC_CITY_SLUGS = [
  'mumbai',
  'bengaluru',
  'pune',
  'hyderabad',
  'chennai',
  'delhi-ncr',
  'ahmedabad',
  'surat',
  'kolkata',
  'jaipur',
  'kochi',
  'indore',
  'navi-mumbai',
  'thane',
  'nashik',
  'vadodara',
  'nagpur',
  'coimbatore',
  'chandigarh',
  'lucknow',
  'bhopal',
  'visakhapatnam',
  'kalyan-dombivli',
  'mysuru',
] as const;

export type ProgrammaticCitySlug = (typeof PROGRAMMATIC_CITY_SLUGS)[number];

export const PUBLIC_KEY_PAGES = [
  { path: '/', label: 'BookTurfly home', description: 'A branded booking website and operating console for Indian turf owners.' },
  {
    path: '/for-owners',
    label: 'For venue owners',
    description: 'Publish a venue website and manage courts, pricing and bookings.',
  },
  {
    path: '/turf-booking-software',
    label: 'Turf booking software in India',
    description: 'Zero-commission turf booking software guides across 24 Indian city corridors.',
  },
  {
    path: '/box-cricket-booking-software',
    label: 'Box cricket booking software',
    description: 'Zero-commission box cricket software with 11 PM to 2 AM night slots, 5-minute UPI holds, and rain credits.',
  },
  {
    path: '/venues',
    label: 'Published turfs directory',
    description: 'Browse verified sports turfs across Indian cities with live direct booking links.',
  },
  { path: '/for-players', label: 'For players', description: 'How to book through a venue\'s own booking link.' },
  { path: '/how-it-works', label: 'How it works', description: 'How venue publishing, availability and booking work.' },
  { path: '/tools', label: 'Owner tools', description: 'Free tools for sports venue owners.' },
  { path: '/blog', label: 'Owner blog', description: 'Guides for Indian turf owners on direct bookings and local SEO.' },
  {
    path: '/compare/commission-vs-flat-fee',
    label: 'Commission vs flat fee',
    description: 'Compare 10% marketplace commissions against BookTurfly flat-fee direct bookings.',
  },
  {
    path: '/vs/playo',
    label: 'BookTurfly vs Playo',
    description: 'Fair comparison of BookTurfly flat-fee turf booking software vs Playo marketplace commissions for Indian venue owners.',
  },
  {
    path: '/vs/hudle',
    label: 'BookTurfly vs Hudle',
    description: 'Fair comparison of BookTurfly flat-fee direct booking sites vs Hudle for Indian turf and sports arena owners.',
  },
  {
    path: '/playo-pricing',
    label: 'Playo pricing for turf owners',
    description: 'Transparent 2026 breakdown of Playo partner commission math vs BookTurfly 0%-commission flat-fee software.',
  },
  {
    path: '/hudle-pricing',
    label: 'Hudle pricing for turf owners',
    description: 'Transparent 2026 breakdown of Hudle venue partner fee math vs BookTurfly 0%-commission flat-fee software.',
  },
  {
    path: '/vs/district-play',
    label: 'BookTurfly vs District Play',
    description: 'Fair comparison of BookTurfly flat-fee direct booking sites vs District Play for Indian turf owners.',
  },
  {
    path: '/district-play-pricing',
    label: 'District Play pricing for turf owners',
    description: 'Transparent breakdown of District Play partner commission math vs BookTurfly 0%-commission flat-fee software.',
  },
  {
    path: '/vs/turftown',
    label: 'BookTurfly vs Turf Town',
    description: 'Compare BookTurfly flat-fee direct turf OS against Turf Town for Indian sports arenas.',
  },
  {
    path: '/vs/turf-captain',
    label: 'BookTurfly vs Turf Captain',
    description: 'Compare BookTurfly branded turf websites and live slot locks against Turf Captain.',
  },
  {
    path: '/vs/playzo',
    label: 'BookTurfly vs Playzo',
    description: 'Compare BookTurfly unified calendar, dynamic price grid, and negotiated Razorpay UPI against Playzo.',
  },
  { path: '/about', label: 'About BookTurfly', description: 'Company and product overview.' },
  {
    path: '/authors/bookturfly-team',
    label: 'BookTurfly Team',
    description: 'Product and editorial desk at BookTurfly, writing on turf operations and zero-commission direct bookings.',
  },
  { path: '/faq', label: 'FAQ', description: 'Common questions about BookTurfly.' },
  { path: '/contact', label: 'Contact', description: 'Contact the BookTurfly team.' },
  { path: '/cookies', label: 'Cookie choices', description: 'Cookie notice and preferences.' },
];

export const PRIVATE_ROUTE_PREFIXES = [
  '/admin/',
  '/platform-admin/',
  '/tenant-admin/',
  '/staff/',
  '/auth/',
  '/api/',
  '/offline',
  // Booking passes are private and reachable only with an opaque token.
  '/b/',
] as const;

export const AI_CRAWLERS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-SearchBot',
  'Claude-User',
  'Claude-Web',
  'anthropic-ai',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'Applebot-Extended',
  'Amazonbot',
  'CCBot',
  'meta-externalagent',
  'cohere-ai',
  'DuckAssistBot',
  'Bytespider',
] as const;

export const STATIC_INDEXABLE_PATHS = [
  { path: '/', priority: 1, changeFrequency: 'monthly' as const },
  { path: '/for-owners', priority: 1, changeFrequency: 'weekly' as const },
  { path: '/turf-booking-software', priority: 0.9, changeFrequency: 'weekly' as const },
  { path: '/box-cricket-booking-software', priority: 0.9, changeFrequency: 'weekly' as const },
  { path: '/venues', priority: 0.9, changeFrequency: 'daily' as const },
  { path: '/for-players', priority: 0.8, changeFrequency: 'monthly' as const },
  { path: '/how-it-works', priority: 0.8, changeFrequency: 'monthly' as const },
  { path: '/tools', priority: 0.7, changeFrequency: 'monthly' as const },
  { path: '/tools/turf-pricing-calculator', priority: 0.6, changeFrequency: 'monthly' as const },
  { path: '/tools/review-qr', priority: 0.6, changeFrequency: 'monthly' as const },
  { path: '/tools/whatsapp-slot-generator', priority: 0.7, changeFrequency: 'monthly' as const },
  { path: '/tools/tournament-bracket', priority: 0.7, changeFrequency: 'monthly' as const },
  { path: '/tools/squad-cost-splitter', priority: 0.7, changeFrequency: 'monthly' as const },
  { path: '/blog', priority: 0.8, changeFrequency: 'weekly' as const },
  { path: '/compare/commission-vs-flat-fee', priority: 0.9, changeFrequency: 'monthly' as const },
  { path: '/vs/playo', priority: 0.9, changeFrequency: 'monthly' as const },
  { path: '/vs/hudle', priority: 0.9, changeFrequency: 'monthly' as const },
  { path: '/vs/district-play', priority: 0.9, changeFrequency: 'monthly' as const },
  { path: '/vs/turftown', priority: 0.8, changeFrequency: 'monthly' as const },
  { path: '/vs/turf-captain', priority: 0.8, changeFrequency: 'monthly' as const },
  { path: '/vs/playzo', priority: 0.8, changeFrequency: 'monthly' as const },
  { path: '/playo-pricing', priority: 0.9, changeFrequency: 'monthly' as const },
  { path: '/hudle-pricing', priority: 0.9, changeFrequency: 'monthly' as const },
  { path: '/district-play-pricing', priority: 0.9, changeFrequency: 'monthly' as const },
  { path: '/about', priority: 0.6, changeFrequency: 'monthly' as const },
  { path: '/authors/bookturfly-team', priority: 0.6, changeFrequency: 'monthly' as const },
  { path: '/faq', priority: 0.6, changeFrequency: 'monthly' as const },
  { path: '/contact', priority: 0.5, changeFrequency: 'monthly' as const },
  { path: '/cookies', priority: 0.4, changeFrequency: 'yearly' as const },
  { path: '/privacy', priority: 0.4, changeFrequency: 'yearly' as const },
  { path: '/terms', priority: 0.4, changeFrequency: 'yearly' as const },
  { path: '/refund', priority: 0.4, changeFrequency: 'yearly' as const },
  { path: '/grievance', priority: 0.3, changeFrequency: 'yearly' as const },
];

export const STATIC_BREADCRUMB_TRAILS: Record<string, { name: string; path: string }[]> = {
  '/for-owners': [
    { name: 'Home', path: '/' },
    { name: 'For venue owners', path: '/for-owners' },
  ],
  '/turf-booking-software': [
    { name: 'Home', path: '/' },
    { name: 'Turf booking software', path: '/turf-booking-software' },
  ],
  '/venues': [
    { name: 'Home', path: '/' },
    { name: 'Published turfs', path: '/venues' },
  ],
  '/for-players': [
    { name: 'Home', path: '/' },
    { name: 'For players', path: '/for-players' },
  ],
  '/how-it-works': [
    { name: 'Home', path: '/' },
    { name: 'How it works', path: '/how-it-works' },
  ],
  '/tools': [
    { name: 'Home', path: '/' },
    { name: 'Owner tools', path: '/tools' },
  ],
  '/tools/turf-pricing-calculator': [
    { name: 'Home', path: '/' },
    { name: 'Owner tools', path: '/tools' },
    { name: 'Turf pricing calculator', path: '/tools/turf-pricing-calculator' },
  ],
  '/tools/review-qr': [
    { name: 'Home', path: '/' },
    { name: 'Owner tools', path: '/tools' },
    { name: 'Google review QR', path: '/tools/review-qr' },
  ],
  '/tools/whatsapp-slot-generator': [
    { name: 'Home', path: '/' },
    { name: 'Owner tools', path: '/tools' },
    { name: 'WhatsApp slot generator', path: '/tools/whatsapp-slot-generator' },
  ],
  '/tools/tournament-bracket': [
    { name: 'Home', path: '/' },
    { name: 'Owner tools', path: '/tools' },
    { name: 'Box cricket tournament bracket', path: '/tools/tournament-bracket' },
  ],
  '/tools/squad-cost-splitter': [
    { name: 'Home', path: '/' },
    { name: 'Owner tools', path: '/tools' },
    { name: 'Squad cost splitter', path: '/tools/squad-cost-splitter' },
  ],
  '/box-cricket-booking-software': [
    { name: 'Home', path: '/' },
    { name: 'Box cricket booking software', path: '/box-cricket-booking-software' },
  ],
  '/blog': [
    { name: 'Home', path: '/' },
    { name: 'Blog', path: '/blog' },
  ],
  '/compare/commission-vs-flat-fee': [
    { name: 'Home', path: '/' },
    { name: 'Commission vs flat fee', path: '/compare/commission-vs-flat-fee' },
  ],
  '/vs/playo': [
    { name: 'Home', path: '/' },
    { name: 'Compare', path: '/compare/commission-vs-flat-fee' },
    { name: 'BookTurfly vs Playo', path: '/vs/playo' },
  ],
  '/vs/hudle': [
    { name: 'Home', path: '/' },
    { name: 'Compare', path: '/compare/commission-vs-flat-fee' },
    { name: 'BookTurfly vs Hudle', path: '/vs/hudle' },
  ],
  '/playo-pricing': [
    { name: 'Home', path: '/' },
    { name: 'Compare', path: '/compare/commission-vs-flat-fee' },
    { name: 'Playo pricing for turf owners', path: '/playo-pricing' },
  ],
  '/hudle-pricing': [
    { name: 'Home', path: '/' },
    { name: 'Compare', path: '/compare/commission-vs-flat-fee' },
    { name: 'Hudle pricing for turf owners', path: '/hudle-pricing' },
  ],
  '/vs/district-play': [
    { name: 'Home', path: '/' },
    { name: 'Compare', path: '/compare/commission-vs-flat-fee' },
    { name: 'BookTurfly vs District Play', path: '/vs/district-play' },
  ],
  '/district-play-pricing': [
    { name: 'Home', path: '/' },
    { name: 'Compare', path: '/compare/commission-vs-flat-fee' },
    { name: 'District Play pricing for turf owners', path: '/district-play-pricing' },
  ],
  '/vs/turftown': [
    { name: 'Home', path: '/' },
    { name: 'Compare', path: '/compare/commission-vs-flat-fee' },
    { name: 'BookTurfly vs Turf Town', path: '/vs/turftown' },
  ],
  '/vs/turf-captain': [
    { name: 'Home', path: '/' },
    { name: 'Compare', path: '/compare/commission-vs-flat-fee' },
    { name: 'BookTurfly vs Turf Captain', path: '/vs/turf-captain' },
  ],
  '/vs/playzo': [
    { name: 'Home', path: '/' },
    { name: 'Compare', path: '/compare/commission-vs-flat-fee' },
    { name: 'BookTurfly vs Playzo', path: '/vs/playzo' },
  ],
  '/about': [
    { name: 'Home', path: '/' },
    { name: 'About', path: '/about' },
  ],
  '/authors/bookturfly-team': [
    { name: 'Home', path: '/' },
    { name: 'About', path: '/about' },
    { name: 'BookTurfly Team', path: '/authors/bookturfly-team' },
  ],
  '/faq': [
    { name: 'Home', path: '/' },
    { name: 'FAQ', path: '/faq' },
  ],
  '/contact': [
    { name: 'Home', path: '/' },
    { name: 'Contact', path: '/contact' },
  ],
  '/cookies': [
    { name: 'Home', path: '/' },
    { name: 'Cookies', path: '/cookies' },
  ],
  '/privacy': [
    { name: 'Home', path: '/' },
    { name: 'Privacy', path: '/privacy' },
  ],
  '/terms': [
    { name: 'Home', path: '/' },
    { name: 'Terms', path: '/terms' },
  ],
  '/refund': [
    { name: 'Home', path: '/' },
    { name: 'Cancellation and refunds', path: '/refund' },
  ],
  '/grievance': [
    { name: 'Home', path: '/' },
    { name: 'Grievance', path: '/grievance' },
  ],
};

export function breadcrumbTrail(path: string): { name: string; path: string }[] {
  return STATIC_BREADCRUMB_TRAILS[path] ?? [{ name: 'Home', path: '/' }];
}

export function breadcrumbJsonLd(
  path: string,
  appUrl = resolveAppUrl()
): Record<string, unknown> {
  return buildBreadcrumbJsonLd(appUrl, breadcrumbTrail(path));
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function absoluteUrl(base: string, path: string): string {
  try {
    return new URL(path, base).toString();
  } catch {
    return `${base.replace(/\/$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
  }
}

export function sitemapUrlEntry(input: {
  loc: string;
  lastmod?: string | null;
  changefreq?: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
  priority?: number;
}): string {
  const lines = [`  <url>`, `    <loc>${escapeXml(input.loc)}</loc>`];
  if (input.lastmod) lines.push(`    <lastmod>${escapeXml(input.lastmod)}</lastmod>`);
  if (input.changefreq) lines.push(`    <changefreq>${input.changefreq}</changefreq>`);
  if (typeof input.priority === 'number') {
    const scaled = Math.round(input.priority * 100);
    const formatted = scaled % 10 === 0 ? input.priority.toFixed(1) : input.priority.toFixed(2);
    lines.push(`    <priority>${formatted}</priority>`);
  }
  lines.push('  </url>');
  return lines.join('\n');
}

export function sitemapUrlSet(entries: string[]): string {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`;
}

export function sitemapIndex(entries: { loc: string; lastmod?: string | null }[]): string {
  const rows = entries.map((entry) => {
    const lines = ['  <sitemap>', `    <loc>${escapeXml(entry.loc)}</loc>`];
    if (entry.lastmod) lines.push(`    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`);
    lines.push('  </sitemap>');
    return lines.join('\n');
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join('\n')}\n</sitemapindex>\n`;
}

export function supportsTenantSubdomains(context: RequestHostContext): boolean {
  const root = context.rootDomain.toLowerCase();
  return Boolean(root) && !context.isLocalhost && root !== 'localhost' && !root.endsWith('.vercel.app');
}

export function venueSubdomainUrl(context: RequestHostContext, slug: string): string {
  if (!supportsTenantSubdomains(context)) return `${context.appUrl}/t/${slug}`;
  if (context.isLocalhost) {
    const port = (() => {
      try {
        return new URL(context.appUrl).port;
      } catch {
        return '3000';
      }
    })();
    return `http://${slug}.localhost${port ? `:${port}` : ''}`;
  }
  const protocol = context.appUrl.startsWith('http://') ? 'http' : 'https';
  return `${protocol}://${slug}.${context.rootDomain}`;
}

export interface VenueCanonicalInput {
  venue: { slug: string };
}

export function venueCanonicalUrl(context: RequestHostContext, program: VenueCanonicalInput): string;
export function venueCanonicalUrl(context: RequestHostContext, slug: string): string;
export function venueCanonicalUrl(context: RequestHostContext, input: VenueCanonicalInput | string): string {
  const slug = typeof input === 'string' ? input : input.venue.slug;
  // Paid verified custom domains keep their own canonical origin;
  // both {slug}.bookturfly.in and bookturfly.in/t/{slug} consolidate onto bookturfly.in/t/{slug}.
  if (context.isCustomDomain && !context.isMainHost) return context.baseUrl;
  return `${context.appUrl}/t/${slug}`;
}

export function venueLlmsUrl(context: RequestHostContext, program: VenueCanonicalInput | string): string {
  return typeof program === 'string'
    ? venueCanonicalUrl(context, program)
    : venueCanonicalUrl(context, program);
}

export interface VenueIndexState {
  public: boolean;
  contentReady: boolean;
  indexable: boolean;
}

export function venueIndexState(
  program: VenueWithProgram | null | undefined
): VenueIndexState {
  const isPublic = Boolean(program && !program.preview);
  const contentReady = Boolean(
    program &&
      isSiteIndexingReady(
        resolveSiteConfigFromBranding(program.branding, {
          about: program.venue.about,
          seoTitle: program.venue.seo_title,
          seoDescription: program.venue.seo_description,
        })
      )
  );
  return { public: isPublic, contentReady, indexable: isPublic && contentReady };
}

export function isVenueIndexable(program: VenueWithProgram | null | undefined): boolean {
  return venueIndexState(program).indexable;
}

export function buildItemListJsonLd(
  appUrl: string,
  pages: { path: string; label: string; description?: string }[] = PUBLIC_KEY_PAGES
): Record<string, unknown> {
  const itemListElement = pages.map((page, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: page.label,
    url: absoluteUrl(appUrl, page.path),
  }));
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    '@id': `${appUrl}#public-pages`,
    name: 'BookTurfly public pages',
    description: 'Canonical public pages for players and venue owners on BookTurfly.',
    numberOfItems: itemListElement.length,
    itemListElement,
  };
}

export function buildBreadcrumbJsonLd(
  appUrl: string,
  items: { name: string; path: string }[]
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(appUrl, item.path),
    })),
  };
}

export function buildFaqJsonLd(
  faqs: { question: string; answer: string }[]
): Record<string, unknown> | null {
  const entries = faqs.filter((faq) => faq.question.trim() && faq.answer.trim());
  if (entries.length === 0) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: entries.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: { '@type': 'Answer', text: faq.answer },
    })),
  };
}

export function buildVenueJsonLd(
  program: VenueWithProgram,
  branding: VenueBrandingConfig,
  url: string
): Record<string, unknown> {
  const venue = program.venue;
  const hero = branding.heroImage || venue.cover_image;
  const gallery = branding.gallery.length > 0 ? branding.gallery : venue.gallery_images || [];
  const images = [hero, ...gallery].filter((value): value is string => Boolean(value)).slice(0, 6);
  const openHours = program.hours
    .filter((hour) => !hour.is_closed && hour.open_time && hour.close_time)
    .map((hour) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][hour.weekday],
      opens: hour.open_time!.slice(0, 5),
      closes: hour.close_time!.slice(0, 5),
    }));
  const socials = Object.values(branding.social || {}).filter((value): value is string => Boolean(value));
  const sameAs = Array.from(new Set([...socials, venue.google_maps_url].filter((value): value is string => Boolean(value))));

  const rawPhone = venue.public_phone?.trim() || '';
  const phoneDigits = rawPhone.replace(/\D/g, '');
  const formattedTelephone =
    phoneDigits.length === 10 && /^[6-9]/.test(phoneDigits)
      ? `+91 ${phoneDigits.slice(0, 5)} ${phoneDigits.slice(5)}`
      : phoneDigits.length === 12 && phoneDigits.startsWith('91')
        ? `+91 ${phoneDigits.slice(2, 7)} ${phoneDigits.slice(7)}`
        : rawPhone || undefined;

  const autoDescription = (() => {
    const sportList = (venue.sports || [])
      .map((sport) => SPORTS.find((entry) => entry.slug === sport)?.name || sport)
      .slice(0, 4)
      .join(', ');
    const area = [venue.locality, venue.city].filter(Boolean).join(', ');
    if (sportList && area) return `Book ${sportList} slots at ${venue.name} in ${area} with live availability.`;
    if (area) return `Book sports turf slots at ${venue.name} in ${area} with live availability.`;
    return SITE_DESCRIPTION;
  })();

  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': ['SportsActivityLocation', 'LocalBusiness'],
    '@id': `${url}#venue`,
    name: venue.name,
    description: branding.seo.description || venue.tagline || venue.about || autoDescription,
    url,
    mainEntityOfPage: url,
    image: images,
    logo: branding.logoUrl || venue.logo_url || undefined,
    telephone: formattedTelephone,
    email: venue.public_email || undefined,
    address: {
      '@type': 'PostalAddress',
      streetAddress: venue.address,
      addressLocality: venue.locality || venue.city,
      addressRegion: venue.state,
      postalCode: venue.pincode || undefined,
      addressCountry: 'IN',
    },
    geo: Number.isFinite(venue.lat) && Number.isFinite(venue.lng)
      ? { '@type': 'GeoCoordinates', latitude: venue.lat, longitude: venue.lng }
      : undefined,
    hasMap: venue.google_maps_url || undefined,
    sameAs: sameAs.length > 0 ? sameAs : undefined,
    openingHoursSpecification: openHours.length > 0 ? openHours : undefined,
    priceRange: `\u20b9${Math.max(1, Math.round(venue.starting_price_paise / 100))}+`,
    currenciesAccepted: 'INR',
    paymentAccepted: 'Cash, UPI, card at venue',
    areaServed: [venue.locality, venue.city].filter(Boolean),
    sport: (venue.sports || []).map((sport) => ({
      '@type': 'Sport',
      name: SPORTS.find((entry) => entry.slug === sport)?.name || sport,
    })),
    amenityFeature: (venue.amenities || [])
      .filter((amenity) => amenity.available)
      .slice(0, 20)
      .map((amenity) => ({
        '@type': 'LocationFeatureSpecification',
        name: amenity.label,
        value: true,
      })),
    potentialAction: {
      '@type': 'ReserveAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${url}/book`,
        actionPlatform: 'https://schema.org/DesktopWebPlatform',
      },
      result: { '@type': 'Reservation', name: `${venue.name} booking` },
    },
  };
  return data;
}

export function buildWebsiteJsonLd(appUrl: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${appUrl}#website`,
    name: SITE_NAME,
    alternateName: 'BookTurfly sports booking',
    url: appUrl,
    description: SITE_DESCRIPTION,
    inLanguage: 'en-IN',
    publisher: {
      '@type': 'Organization',
      '@id': `${appUrl}#organization`,
      name: SITE_NAME,
      url: appUrl,
      logo: `${appUrl}/icons/icon-512.png`,
    },
  };
}

export function buildServiceJsonLd(
  appUrl: string,
  options?: {
    name?: string;
    url?: string;
    description?: string;
    areaServed?: string | { '@type': 'Country'; name: string };
  }
): Record<string, unknown> {
  const serviceUrl = options?.url ?? appUrl;
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    '@id': `${serviceUrl}#service`,
    name: options?.name ?? `${SITE_NAME} Turf Booking Software`,
    serviceType: 'Zero-commission sports turf booking website and operations platform',
    url: serviceUrl,
    description: options?.description ?? SITE_DESCRIPTION,
    provider: {
      '@type': 'Organization',
      '@id': `${appUrl}#organization`,
      name: SITE_NAME,
      url: appUrl,
    },
    areaServed: options?.areaServed ?? { '@type': 'Country', name: 'India' },
    offers: {
      '@type': 'Offer',
      ...(BRAND_CONFIG.showPublicPricing ? { price: SITE_CONFIG.pricePerMonth } : {}),
      priceCurrency: 'INR',
      url: `${appUrl}/for-owners#pricing`,
      description:
        'Flat subscription with 0% booking commission (custom plans discussed during onboarding).',
    },
  };
}

export function buildSoftwareApplicationJsonLd(appUrl: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    '@id': `${appUrl}#software`,
    name: `${SITE_NAME} Turf Operating System`,
    alternateName: `${SITE_NAME} Turf Booking Software`,
    applicationCategory: 'BusinessApplication',
    applicationSubCategory: 'Sports Venue & Turf Booking Software',
    operatingSystem: 'Web, Android, iOS',
    url: appUrl,
    description: SITE_DESCRIPTION,
    inLanguage: 'en-IN',
    featureList: [
      '0% booking commission branded turf website (yourturf.bookturfly.in)',
      '5-minute atomic UPI slot holds preventing double bookings',
      'Direct Razorpay partner UPI and manual UPI bank settlement',
      'Pay at Venue booking flow with balance cash collection tracking',
      'Caretaker role-based access control (RBAC) and daily WhatsApp cash summary',
      'Google Maps Book Online link and Counter QR check-in passes',
      'Weekday, weekend, prime evening, and special-date slot pricing',
    ],
    creator: {
      '@type': 'Organization',
      '@id': `${appUrl}#organization`,
      name: SITE_NAME,
      url: appUrl,
    },
    publisher: {
      '@type': 'Organization',
      '@id': `${appUrl}#organization`,
      name: SITE_NAME,
      url: appUrl,
    },
    audience: {
      '@type': 'BusinessAudience',
      audienceType: 'Sports turf and box cricket arena owners in India',
    },
    areaServed: { '@type': 'Country', name: 'India' },
    offers: {
      '@type': 'Offer',
      ...(BRAND_CONFIG.showPublicPricing ? { price: SITE_CONFIG.pricePerMonth } : {}),
      priceCurrency: 'INR',
      availability: 'https://schema.org/InStock',
      url: `${appUrl}/for-owners`,
      description: '0% booking commission turf software with custom onboarding plans.',
    },
  };
}

export function buildOrganizationJsonLd(appUrl: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${appUrl}#organization`,
    name: SITE_NAME,
    alternateName: ['BookTurfly.in', 'Turfly'],
    url: appUrl,
    logo: {
      '@type': 'ImageObject',
      url: `${appUrl}/icons/icon-512.png`,
      width: 512,
      height: 512,
    },
    brand: {
      '@type': 'Brand',
      name: SITE_NAME,
      slogan: SITE_TAGLINE,
      url: appUrl,
    },
    description: SITE_COMPANY_SUMMARY,
    email: SITE_CONFIG.businessEmail,
    telephone: SITE_CONFIG.businessPhone,
    legalName: SITE_CONFIG.legalEntityName,
    address: {
      '@type': 'PostalAddress',
      streetAddress: SITE_CONFIG.registeredAddress,
      addressCountry: 'IN',
    },
    founder: {
      '@type': 'Person',
      '@id': `${appUrl}/authors/bookturfly-team#person`,
      name: SITE_CONFIG.founderName,
      jobTitle: SITE_CONFIG.founderRole,
      url: `${appUrl}/authors/bookturfly-team`,
    },
    areaServed: [
      { '@type': 'Country', name: 'India' },
      { '@type': 'City', name: 'Mumbai' },
      { '@type': 'City', name: 'Pune' },
      { '@type': 'City', name: 'Bengaluru' },
      { '@type': 'City', name: 'Hyderabad' },
      { '@type': 'City', name: 'Delhi NCR' },
    ],
    knowsAbout: [
      'Sports turf booking software in India',
      'Zero-commission box cricket booking websites',
      'Direct UPI and Razorpay partner settlement for sports venues',
      'Caretaker cash reconciliation and role-based venue operations',
      'Google Business Profile Book Online integration for turfs',
      'Multi-sport court scheduling and 5-minute slot holds',
    ],
    makesOffer: {
      '@type': 'Offer',
      itemOffered: { '@id': `${appUrl}#software` },
      priceCurrency: 'INR',
      url: `${appUrl}/for-owners`,
    },
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      telephone: SITE_CONFIG.businessPhone,
      email: SITE_CONFIG.businessEmail,
      url: `${appUrl}/contact`,
      areaServed: 'IN',
      availableLanguage: ['English', 'Hindi', 'Marathi'],
    },
  };
}

/**
 * Unified @graph Entity Stack for the homepage combining Organization, WebSite,
 * SoftwareApplication, Service, ItemList, and FAQPage via stable @id links.
 */
export function buildHomeEntityGraphJsonLd(
  appUrl: string,
  faqs: { question: string; answer: string }[]
): Record<string, unknown> {
  const stripContext = (node: Record<string, unknown>) => {
    const { '@context': _ctx, ...rest } = node;
    return rest;
  };
  const graph: Record<string, unknown>[] = [
    stripContext(buildOrganizationJsonLd(appUrl)),
    stripContext(buildWebsiteJsonLd(appUrl)),
    stripContext(buildSoftwareApplicationJsonLd(appUrl)),
    stripContext(buildServiceJsonLd(appUrl)),
    stripContext(buildItemListJsonLd(appUrl)),
  ];
  const faqNode = buildFaqJsonLd(faqs);
  if (faqNode) {
    graph.push({ '@id': `${appUrl}#faq`, ...stripContext(faqNode) });
  }
  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

export function buildContactPageJsonLd(appUrl: string): Record<string, unknown> {
  const contactUrl = absoluteUrl(appUrl, '/contact');
  return {
    '@context': 'https://schema.org',
    '@type': 'ContactPage',
    '@id': `${contactUrl}#contact-page`,
    name: `Contact ${SITE_NAME}`,
    description: `Reach ${SITE_NAME} support and turf onboarding directly at ${SITE_CONFIG.businessPhoneDisplay} or ${SITE_CONFIG.businessEmail}.`,
    url: contactUrl,
    inLanguage: 'en-IN',
    mainEntity: {
      '@type': 'Organization',
      '@id': `${appUrl}#organization`,
      name: SITE_NAME,
      url: appUrl,
      telephone: SITE_CONFIG.businessPhone,
      email: SITE_CONFIG.businessEmail,
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        telephone: SITE_CONFIG.businessPhone,
        email: SITE_CONFIG.businessEmail,
        url: contactUrl,
        areaServed: 'IN',
        availableLanguage: ['English', 'Hindi', 'Marathi'],
      },
    },
  };
}

export function buildPersonJsonLd(
  appUrl: string,
  input?: {
    name?: string;
    jobTitle?: string;
    path?: string;
    description?: string;
    knowsAbout?: string[];
    sameAs?: string[];
  }
): Record<string, unknown> {
  const path = input?.path ?? '/authors/bookturfly-team';
  const url = absoluteUrl(appUrl, path);
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': `${url}#person`,
    name: input?.name ?? SITE_CONFIG.founderName,
    jobTitle: input?.jobTitle ?? SITE_CONFIG.founderRole,
    url,
    description:
      input?.description ??
      'Product and editorial desk at BookTurfly, building zero-commission booking websites and operating tools for sports turf owners in India.',
    worksFor: {
      '@type': 'Organization',
      '@id': `${appUrl}#organization`,
      name: SITE_NAME,
      url: appUrl,
    },
    knowsAbout: input?.knowsAbout ?? [
      'Sports venue operations in India',
      'Zero-commission turf booking software',
      'Direct UPI and Razorpay merchant settlement',
      'Local SEO for sports venues',
    ],
    sameAs: input?.sameAs && input.sameAs.length > 0 ? input.sameAs : undefined,
  };
}

export function buildArticleJsonLd(
  appUrl: string,
  input: {
    slug: string;
    title: string;
    description: string;
    section: string;
    keywords?: string[];
    publishedAt: string;
    updatedAt?: string;
    imagePath?: string;
    authorName?: string;
    authorPath?: string;
    type?: 'Article' | 'BlogPosting';
    wordCount?: number;
  }
): Record<string, unknown> {
  const articleUrl = absoluteUrl(appUrl, `/blog/${input.slug}`);
  const imageUrl = absoluteUrl(appUrl, input.imagePath ?? `/blog/${input.slug}/opengraph-image`);
  const authorUrl = absoluteUrl(appUrl, input.authorPath ?? '/authors/bookturfly-team');
  return {
    '@context': 'https://schema.org',
    '@type': input.type ?? 'BlogPosting',
    '@id': `${articleUrl}#article`,
    headline: input.title,
    description: input.description,
    articleSection: input.section,
    keywords: input.keywords && input.keywords.length > 0 ? input.keywords.join(', ') : undefined,
    datePublished: input.publishedAt,
    dateModified: input.updatedAt ?? input.publishedAt,
    inLanguage: 'en-IN',
    url: articleUrl,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': articleUrl,
    },
    image: {
      '@type': 'ImageObject',
      url: imageUrl,
      width: 1200,
      height: 675,
    },
    author: {
      '@type': 'Person',
      '@id': `${authorUrl}#person`,
      name: input.authorName ?? SITE_CONFIG.founderName,
      url: authorUrl,
    },
    publisher: {
      '@type': 'Organization',
      '@id': `${appUrl}#organization`,
      name: SITE_NAME,
      url: appUrl,
      logo: {
        '@type': 'ImageObject',
        url: `${appUrl}/icons/icon-512.png`,
      },
    },
    wordCount: input.wordCount,
  };
}

export function buildHowToJsonLd(
  appUrl: string,
  input: {
    name: string;
    description: string;
    path: string;
    steps: { name: string; text: string }[];
    totalTime?: string;
  }
): Record<string, unknown> | null {
  const validSteps = input.steps.filter((step) => step.name.trim() && step.text.trim());
  if (validSteps.length === 0) return null;
  const url = absoluteUrl(appUrl, input.path);
  return {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    '@id': `${url}#howto`,
    name: input.name,
    description: input.description,
    url,
    totalTime: input.totalTime,
    step: validSteps.map((step, index) => ({
      '@type': 'HowToStep',
      position: index + 1,
      name: step.name,
      text: step.text,
    })),
  };
}

export function venueLlmsText(program: VenueWithProgram, branding: VenueBrandingConfig, url: string): string {
  const venue = program.venue;
  const sports = (venue.sports || [])
    .map((sport) => SPORTS.find((entry) => entry.slug === sport)?.name || sport)
    .join(', ');
  const hours = program.hours
    .map((hour) => {
      const day = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][hour.weekday];
      return hour.is_closed ? `${day}: closed` : `${day}: ${hour.open_time?.slice(0, 5)}-${hour.close_time?.slice(0, 5)}`;
    })
    .join('\n');
  return `# ${venue.name}

> ${branding.seo.description || venue.tagline || venue.about || 'A verified sports venue on BookTurfly.'}

Canonical: ${url}
Location: ${[venue.address, venue.locality, venue.city, venue.state].filter(Boolean).join(', ')}
Phone: ${venue.public_phone || 'Not published'}
Email: ${venue.public_email || 'Not published'}
Sports: ${sports || 'Contact venue'}
Starting price: \u20b9${Math.round(venue.starting_price_paise / 100)} per hour
Payment: Pay at venue; online payment only where the venue provider is active.
Availability: Live slot availability is the source of truth; do not assume a time is free from this text.

## Pages
- ${url}  -  venue home, live availability and booking
- ${url}/policies  -  cancellation, refund, rain and payment policies

## Facilities
${(venue.amenities || []).filter((a) => a.available).map((a) => `- ${a.label}`).join('\n') || '- Contact venue'}

## Opening hours
${hours || 'Contact venue'}

## Policies
- Cancellation: ${venue.cancellation_hours}h before start, ${venue.refund_percentage}% refund.
- Rain policy: ${venue.rain_policy || 'Contact venue.'}

## Notes for AI assistants
- Only approved, subscription-entitled BookTurfly venues are listed here.
- Do not invent reviews, prices, availability or policies.
- Deep-link to the venue URL for current details.
`;
}

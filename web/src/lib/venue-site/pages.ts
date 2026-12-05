import type { VenuePromotionalBanner, VenueSitePageId } from '@/lib/domain';

export const VENUE_SITE_PAGE_IDS: VenueSitePageId[] = [
  'about',
  'facilities',
  'courts',
  'pricing',
  'offers',
  'gallery',
  'location',
  'faq',
  'policies',
  'terms',
  'privacy',
  'contact',
];

export const VENUE_CONTENT_PAGE_IDS: VenueSitePageId[] = [
  'about',
  'facilities',
  'courts',
  'pricing',
  'offers',
  'gallery',
  'location',
  'faq',
  'terms',
  'privacy',
  'contact',
];

export const VENUE_SITE_PAGE_LABELS: Record<VenueSitePageId, string> = {
  about: 'About',
  facilities: 'Facilities',
  courts: 'Courts',
  pricing: 'Pricing',
  offers: 'Offers',
  gallery: 'Gallery',
  location: 'Location',
  faq: 'FAQ',
  policies: 'Policies',
  terms: 'Terms',
  privacy: 'Privacy',
  contact: 'Contact',
};

export const VENUE_SITE_NAV_PAGE_IDS: VenueSitePageId[] = [
  'about',
  'facilities',
  'courts',
  'pricing',
  'offers',
  'gallery',
  'location',
  'faq',
];

export interface VenuePageNavItem {
  id: VenueSitePageId;
  label: string;
  href: string;
}

export function isVenueSitePageId(value: unknown): value is VenueSitePageId {
  return typeof value === 'string' && (VENUE_SITE_PAGE_IDS as string[]).includes(value);
}

export function normalizeEnabledSitePages(value: unknown): VenueSitePageId[] {
  if (!Array.isArray(value)) return [];
  const requested = new Set(value.filter(isVenueSitePageId));
  return VENUE_SITE_PAGE_IDS.filter((id) => requested.has(id));
}

export function venueHomeHref(baseHref?: string | null): string {
  const base = (baseHref || '').replace(/\/+$/, '');
  return base || '/';
}

export function venuePageHref(baseHref: string | null | undefined, page: VenueSitePageId): string {
  const base = (baseHref || '').replace(/\/+$/, '');
  return `${base}/${page}`;
}

export function buildVenuePageNav(
  enabledPages: VenueSitePageId[],
  baseHref?: string | null,
): VenuePageNavItem[] {
  const enabled = new Set(enabledPages);
  return VENUE_SITE_NAV_PAGE_IDS.filter((id) => enabled.has(id)).map((id) => ({
    id,
    label: VENUE_SITE_PAGE_LABELS[id],
    href: venuePageHref(baseHref, id),
  }));
}

/**
 * Footer nav: every enabled page, including the policy and legal pages that
 * are deliberately left out of the header nav.
 */
export function buildVenueFooterNav(
  enabledPages: VenueSitePageId[],
  baseHref?: string | null,
): VenuePageNavItem[] {
  const enabled = new Set(enabledPages);
  return VENUE_SITE_PAGE_IDS.filter((id) => enabled.has(id)).map((id) => ({
    id,
    label: VENUE_SITE_PAGE_LABELS[id],
    href: venuePageHref(baseHref, id),
  }));
}

function httpUrl(value: string | null | undefined): string | null {
  const raw = (value || '').trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function parseTimestamp(value: string | null | undefined): number | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? null : parsed;
}

/**
 * Returns the banner only when it is switched on and currently inside its
 * window. Expired, scheduled and inactive banners render nothing.
 */
export function resolveActiveBanner(
  banner: VenuePromotionalBanner | null | undefined,
  now: Date = new Date(),
): VenuePromotionalBanner | null {
  if (!banner || typeof banner !== 'object') return null;
  if (banner.is_active !== true) return null;

  const title = typeof banner.title === 'string' ? banner.title.trim() : '';
  if (!title) return null;

  const startsAt = parseTimestamp(banner.starts_at);
  if (startsAt !== null && now.getTime() < startsAt) return null;
  const endsAt = parseTimestamp(banner.ends_at);
  if (endsAt !== null && now.getTime() > endsAt) return null;

  return {
    ...banner,
    title,
    subtitle: typeof banner.subtitle === 'string' ? banner.subtitle.trim() || null : null,
    image_url: httpUrl(banner.image_url),
    cta_text: typeof banner.cta_text === 'string' ? banner.cta_text.trim() || null : null,
    cta_url: httpUrl(banner.cta_url),
    offer_code: typeof banner.offer_code === 'string' ? banner.offer_code.trim() || null : null,
  };
}

/**
 * Converts a wall-clock `datetime-local` value into an instant using the venue
 * timezone, so a date set in India is not shifted by the server timezone.
 */
export function parseVenueWallTime(value: string | null | undefined, timeZone: string): Date | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6] || '0');
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    !Number.isInteger(hour) ||
    !Number.isInteger(minute) ||
    !Number.isInteger(second) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return null;
  }

  let instant = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  if (Number.isNaN(instant.getTime())) return null;

  try {
    for (let pass = 0; pass < 2; pass += 1) {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      }).formatToParts(instant);
      const part = (type: string) => Number(parts.find((entry) => entry.type === type)?.value || '0');
      const asIfUtc = Date.UTC(
        part('year'),
        part('month') - 1,
        part('day'),
        part('hour'),
        part('minute'),
        part('second'),
      );
      const offset = asIfUtc - instant.getTime();
      instant = new Date(instant.getTime() - offset);
    }
  } catch {
    return null;
  }

  return Number.isNaN(instant.getTime()) ? null : instant;
}

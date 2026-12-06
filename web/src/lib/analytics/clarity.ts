/**
 * Privacy-hardened Microsoft Clarity policy and non-PII session tagging.
 *
 * Clarity runs strictly on public marketing, editorial, city-hub, free-tool,
 * and public venue storefront landing pages. It NEVER loads on login, signup,
 * OTP, checkout, payment, guest booking-pass, owner console, or admin routes.
 */
import { classifyBookingChannel, type VisitAttributionPayload } from './booking-channels';
import { isVercelAnalyticsEnabled } from './vercel';

export const CLARITY_PROJECT_ID = 'zop3wpxfrx';
export const CLARITY_SCRIPT_URL = `https://www.clarity.ms/tag/${CLARITY_PROJECT_ID}?ref=bwt`;

const CLARITY_EXCLUDED_ROOT_SEGMENTS = new Set([
  'owner',
  'platform-admin',
  'admin',
  'tenant-admin',
  'staff',
  'account',
  'auth',
  'login',
  'signup',
  'register',
  'booking',
  'bookings',
  'b',
  'checkout',
  'payment',
  'payments',
  'otp',
  'verify',
  'verify-email',
  'verify-mobile',
  'forgot-password',
  'reset-password',
  'api',
  'offline',
]);

const CLARITY_EXCLUDED_ANY_SEGMENTS = new Set([
  'book',
  'booking',
  'checkout',
  'payment',
  'payments',
  'otp',
  'verify',
  'finance',
  'billing',
]);

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** True when Clarity must NOT run on this path. */
export function isExcludedClarityPath(pathname: string | null | undefined): boolean {
  if (!pathname) return true;
  const clean = pathname.split(/[?#]/, 1)[0] ?? '';
  const segments = clean
    .split('/')
    .filter(Boolean)
    .map((segment) => safeDecode(segment).toLowerCase());

  if (segments.length === 0) return false;
  if (CLARITY_EXCLUDED_ROOT_SEGMENTS.has(segments[0])) return true;
  return segments.some((segment) => CLARITY_EXCLUDED_ANY_SEGMENTS.has(segment));
}

export function shouldEnableClarity(pathname: string | null | undefined): boolean {
  if (!isVercelAnalyticsEnabled()) return false;
  return !isExcludedClarityPath(pathname);
}

/**
 * Build strictly non-PII Clarity session tags so heatmaps and traffic can be
 * segmented by AI engine (ChatGPT, Gemini, Perplexity, Claude), Google Maps,
 * WhatsApp, Instagram, and platform vs. turf subdomain.
 */
export function buildClaritySessionTags(input: {
  hostname?: string | null;
  attribution?: VisitAttributionPayload | null;
}): Record<string, string> {
  const tags: Record<string, string> = {};
  const host = (input.hostname || '').trim().toLowerCase().replace(/^www\./, '');
  const isVenueSubdomain =
    Boolean(host) &&
    host !== 'bookturfly.in' &&
    host !== 'localhost' &&
    !host.endsWith('.vercel.app');

  tags.surface = isVenueSubdomain ? 'venue_subdomain' : 'platform';

  const resolved = classifyBookingChannel({
    utm_source: input.attribution?.utm_source,
    utm_medium: input.attribution?.utm_medium,
    utm_campaign: input.attribution?.utm_campaign,
    referrer_host: input.attribution?.referrer_host,
  });

  tags.traffic_channel = resolved.traffic_channel;
  if (resolved.utm_source) tags.utm_source = resolved.utm_source;
  if (resolved.utm_medium) tags.utm_medium = resolved.utm_medium;
  if (resolved.utm_campaign) tags.utm_campaign = resolved.utm_campaign;

  return tags;
}

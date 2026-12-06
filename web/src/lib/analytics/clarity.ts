/**
 * Privacy-hardened Microsoft Clarity policy, consent mapping, and non-PII
 * session tagging for `@microsoft/clarity`.
 *
 * Clarity runs strictly on public marketing, editorial, city-hub, free-tool,
 * and public venue storefront landing pages. It NEVER loads on login, signup,
 * OTP, checkout, payment, guest booking-pass, owner console, or admin routes,
 * and NEVER sends PII via `Clarity.identify()`.
 */
import {
  AI_BOOKING_CHANNELS,
  classifyBookingChannel,
  type VisitAttributionPayload,
} from './booking-channels';
import { isVercelAnalyticsEnabled } from './vercel';

export const CLARITY_PROJECT_ID = 'zop3wpxfrx';
export const CLARITY_SCRIPT_URL = `https://www.clarity.ms/tag/${CLARITY_PROJECT_ID}?ref=npm`;

const CLARITY_RESERVED_SUBDOMAINS = new Set([
  'www',
  'app',
  'admin',
  'api',
  'owner',
  'staff',
  'auth',
  'mail',
  'cdn',
  'static',
  'docs',
  'status',
  'staging',
  'preview',
]);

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

export interface ClarityConsentV2Options {
  ad_Storage: 'granted' | 'denied';
  analytics_Storage: 'granted' | 'denied';
}

export interface ClaritySmartEventsPlan {
  events: string[];
  upgradeReason: string | null;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Resolve the Clarity project ID from env (if overridden) or default to BookTurfly's ID. */
export function resolveClarityProjectId(): string {
  const configured = (process.env.NEXT_PUBLIC_CLARITY_PROJECT_ID || '').trim();
  if (/^[a-z0-9]{6,24}$/i.test(configured)) {
    return configured;
  }
  return CLARITY_PROJECT_ID;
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
 * Extract the public venue subdomain slug (e.g. `greenlaneturf` from
 * `greenlaneturf.bookturfly.in`). Returns null on root/platform/preview hosts.
 */
export function extractVenueSubdomainSlug(hostname: string | null | undefined): string | null {
  const host = (hostname || '').trim().toLowerCase().replace(/^www\./, '').split(':')[0];
  if (
    !host ||
    host === 'bookturfly.in' ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.vercel.app')
  ) {
    return null;
  }

  if (host.endsWith('.bookturfly.in')) {
    const slug = host.slice(0, -'.bookturfly.in'.length);
    if (!slug || slug.includes('.') || CLARITY_RESERVED_SUBDOMAINS.has(slug)) {
      return null;
    }
    return /^[a-z0-9-]+$/.test(slug) ? slug : null;
  }

  // Verified custom venue domain (e.g. book.greenlaneturf.com)
  return /^[a-z0-9.-]+$/.test(host) ? host : null;
}

/** Map BookTurfly consent categories into Clarity Consent API v2 options. */
export function buildClarityConsentOptions(input: {
  analytics: boolean;
  marketing: boolean;
}): ClarityConsentV2Options {
  return {
    ad_Storage: input.marketing ? 'granted' : 'denied',
    analytics_Storage: input.analytics ? 'granted' : 'denied',
  };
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
  const venueSubdomain = extractVenueSubdomainSlug(input.hostname);

  tags.surface = venueSubdomain ? 'venue_subdomain' : 'platform';
  if (venueSubdomain) {
    tags.venue_subdomain = venueSubdomain;
  }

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
  if (resolved.referrer_host) tags.referrer_host = resolved.referrer_host;

  return tags;
}

/**
 * Derive non-PII Clarity smart events (`Clarity.event`) and session recording
 * priority upgrades (`Clarity.upgrade`) for high-value acquisition channels.
 */
export function buildClaritySmartEvents(input: {
  hostname?: string | null;
  attribution?: VisitAttributionPayload | null;
}): ClaritySmartEventsPlan {
  const events: string[] = [];
  let upgradeReason: string | null = null;

  const venueSubdomain = extractVenueSubdomainSlug(input.hostname);
  if (venueSubdomain) {
    events.push('venue_subdomain_visit');
  }

  const resolved = classifyBookingChannel({
    utm_source: input.attribution?.utm_source,
    utm_medium: input.attribution?.utm_medium,
    utm_campaign: input.attribution?.utm_campaign,
    referrer_host: input.attribution?.referrer_host,
  });

  if (AI_BOOKING_CHANNELS.has(resolved.traffic_channel)) {
    events.push('ai_engine_visit');
    upgradeReason = `ai_engine_${resolved.traffic_channel}`;
  } else if (resolved.traffic_channel === 'google_maps') {
    events.push('gbp_maps_visit');
  }

  return { events, upgradeReason };
}

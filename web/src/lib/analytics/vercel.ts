/**
 * Privacy-hardened Vercel Web Analytics & Speed Insights helpers.
 *
 * Enforces BookTurfly security invariants:
 * - Drops authenticated owner/admin/account/auth/API routes before transmission
 *   (while preserving public acquisition routes like /owner/signup).
 * - Redacts opaque guest booking lookup tokens, UUIDs, and PII-shaped segments.
 * - Uses a strict allowlist for query parameters so tokens, OAuth codes,
 *   payment IDs, emails, and phone numbers never leave the browser.
 * - Sanitizes custom conversion event properties before calling `@vercel/analytics`.
 */
import { track, type BeforeSendEvent } from '@vercel/analytics';
import { containsPiiKey, looksLikePiiString } from './pii';

export type VercelAllowedPropertyValue = string | number | boolean | null;
export type VercelEventProperties = Record<string, VercelAllowedPropertyValue>;

export interface SpeedInsightsBeforeSendEvent {
  type: 'vital';
  url: string;
  route?: string;
}

const EXCLUDED_ROOT_SEGMENTS = new Set([
  'platform-admin',
  'admin',
  'tenant-admin',
  'staff',
  'account',
  'auth',
  'api',
  'offline',
]);

/**
 * Public acquisition routes under /owner that remain trackable for signup
 * funnel attribution. All other /owner/* routes are tenant-private and dropped.
 */
const ALLOWED_OWNER_PUBLIC_SEGMENTS = new Set([
  'signup',
  'register',
  'login',
]);

/**
 * Segments whose following child segment may hold an opaque guest lookup token
 * or private booking identifier.
 */
const TOKEN_PARENT_SEGMENTS = new Set(['booking', 'bookings', 'b', 'checkout']);
const SAFE_BOOKING_SUBSEGMENTS = new Set(['lookup', 'search', 'help']);

/**
 * Strict query-parameter allowlist. Every other parameter (token, code, state,
 * email, phone, otp, razorpay_*, next, etc.) is stripped automatically.
 */
const ALLOWED_QUERY_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'ref',
  'src',
  'platform',
  'channel',
  'cid',
  'campaign_id',
  'ref_id',
  'category',
  'city',
  'sport',
  'source',
  'plan',
  'interval',
  'view',
  'tab',
  'page',
]);

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HEX_TOKEN_PATTERN = /^[0-9a-f]{16,}$/i;
const OPAQUE_TOKEN_PATTERN = /^(?=.*[a-zA-Z])(?=.*\d)[A-Za-z0-9_-]{24,}$/;
const EVENT_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 _:-]{0,119}$/;

const MAX_CUSTOM_EVENT_KEYS = 8;
const MAX_PROPERTY_VALUE_LENGTH = 255;

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function isDoNotTrackEnabled(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & {
    doNotTrack?: string | null;
    msDoNotTrack?: string | null;
  };
  const win =
    typeof window !== 'undefined'
      ? (window as Window & { doNotTrack?: string | null })
      : null;
  return [nav.doNotTrack, nav.msDoNotTrack, win?.doNotTrack].some(
    (value) => value === '1' || value === 'yes'
  );
}

export function isVercelAnalyticsEnabled(): boolean {
  if (typeof process !== 'undefined') {
    const raw = process.env.NEXT_PUBLIC_ANALYTICS_ENABLED?.trim().toLowerCase();
    if (raw && ['false', '0', 'off', 'disabled', 'no'].includes(raw)) {
      return false;
    }
  }
  if (isDoNotTrackEnabled()) return false;
  return true;
}

/**
 * Returns true if the pathname belongs to a private, authenticated, or admin
 * surface that should never be sent to third-party web analytics.
 */
export function isExcludedVercelPath(pathname: string): boolean {
  const normalized = pathname.split(/[?#]/, 1)[0] ?? '';
  const segments = normalized
    .split('/')
    .filter(Boolean)
    .map((segment) => safeDecode(segment).toLowerCase());

  if (segments.length === 0) return false;
  const [first, second] = segments;

  if (EXCLUDED_ROOT_SEGMENTS.has(first)) return true;

  if (first === 'owner') {
    if (!second) return true;
    return !ALLOWED_OWNER_PUBLIC_SEGMENTS.has(second);
  }

  return false;
}

function sanitizePathSegment(
  rawSegment: string,
  prevSegmentLower: string | null
): string {
  const decoded = safeDecode(rawSegment);
  const lower = decoded.toLowerCase();

  if (prevSegmentLower && TOKEN_PARENT_SEGMENTS.has(prevSegmentLower)) {
    return SAFE_BOOKING_SUBSEGMENTS.has(lower) ? lower : '[redacted]';
  }

  if (looksLikePiiString(decoded) || decoded.includes('@')) {
    return '[redacted]';
  }
  if (
    UUID_PATTERN.test(decoded) ||
    HEX_TOKEN_PATTERN.test(decoded) ||
    OPAQUE_TOKEN_PATTERN.test(decoded)
  ) {
    return '[redacted]';
  }
  if (decoded.length > 80) {
    return '[redacted]';
  }
  return rawSegment;
}

/**
 * Sanitize a full or relative URL before it leaves the browser for Vercel
 * Analytics or Speed Insights. Returns `null` when the URL is excluded/invalid.
 */
export function sanitizeVercelUrl(rawUrl: string): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const isRelative = trimmed.startsWith('/');
  let parsed: URL;
  try {
    parsed = new URL(trimmed, 'https://bookturfly.in');
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  if (isExcludedVercelPath(parsed.pathname)) {
    return null;
  }

  const rawSegments = parsed.pathname.split('/').filter(Boolean);
  const sanitizedSegments = rawSegments.map((segment, index) => {
    const prevLower =
      index > 0 ? safeDecode(rawSegments[index - 1]).toLowerCase() : null;
    return sanitizePathSegment(segment, prevLower);
  });
  const sanitizedPath =
    sanitizedSegments.length > 0 ? `/${sanitizedSegments.join('/')}` : '/';

  const cleanParams = new URLSearchParams();
  parsed.searchParams.forEach((value, key) => {
    const lowerKey = key.toLowerCase();
    if (!ALLOWED_QUERY_PARAMS.has(lowerKey)) return;
    const trimmedValue = value.trim();
    if (!trimmedValue || trimmedValue.length > 120) return;
    if (trimmedValue.includes('@') || looksLikePiiString(trimmedValue)) return;
    cleanParams.set(lowerKey, trimmedValue);
  });

  const query = cleanParams.toString();
  const pathWithQuery = query ? `${sanitizedPath}?${query}` : sanitizedPath;
  return isRelative ? pathWithQuery : `${parsed.origin}${pathWithQuery}`;
}

/**
 * `beforeSend` hook for `@vercel/analytics/next` `<Analytics />`.
 */
export function sanitizeVercelAnalyticsEvent(
  event: BeforeSendEvent
): BeforeSendEvent | null {
  if (!isVercelAnalyticsEnabled()) return null;
  const cleanUrl = sanitizeVercelUrl(event.url);
  if (!cleanUrl) return null;
  return { ...event, url: cleanUrl };
}

/**
 * `beforeSend` hook for `@vercel/speed-insights/next` `<SpeedInsights />`.
 */
export function sanitizeVercelSpeedInsightsEvent(
  event: SpeedInsightsBeforeSendEvent
): SpeedInsightsBeforeSendEvent | null {
  if (!isVercelAnalyticsEnabled()) return null;
  const cleanUrl = sanitizeVercelUrl(event.url);
  if (!cleanUrl) return null;
  if (event.route && isExcludedVercelPath(event.route)) return null;
  return { ...event, url: cleanUrl };
}

/**
 * Enforce Vercel Web Analytics custom-event constraints:
 * flat primitive values only, <= 255 chars, <= 8 keys, and zero PII.
 */
export function sanitizeVercelEventProperties(
  properties?: Record<string, unknown>
): VercelEventProperties | undefined {
  if (!properties) return undefined;
  const clean: VercelEventProperties = {};
  let count = 0;

  for (const [rawKey, rawValue] of Object.entries(properties)) {
    if (count >= MAX_CUSTOM_EVENT_KEYS) break;
    const key = rawKey.trim();
    if (!key || key.length > 64) continue;
    if (containsPiiKey({ [key]: true })) continue;

    if (rawValue === undefined) continue;
    if (rawValue === null || typeof rawValue === 'boolean') {
      clean[key] = rawValue;
      count += 1;
      continue;
    }
    if (typeof rawValue === 'number') {
      if (!Number.isFinite(rawValue)) continue;
      clean[key] = rawValue;
      count += 1;
      continue;
    }
    if (typeof rawValue === 'string') {
      const value = rawValue.trim();
      if (!value) continue;
      if (value.includes('@') || looksLikePiiString(value)) continue;
      clean[key] =
        value.length > MAX_PROPERTY_VALUE_LENGTH
          ? value.slice(0, MAX_PROPERTY_VALUE_LENGTH)
          : value;
      count += 1;
    }
  }

  return count > 0 ? clean : undefined;
}

/**
 * Safely send a custom conversion event to Vercel Web Analytics.
 * Never throws and drops PII or events on excluded routes.
 */
export function trackVercelEvent(
  name: string,
  properties?: Record<string, unknown>,
  trackImpl: typeof track = track
): boolean {
  if (typeof window === 'undefined') return false;
  if (!isVercelAnalyticsEnabled()) return false;
  if (isExcludedVercelPath(window.location.pathname || '/')) return false;

  const eventName = name.trim();
  if (!EVENT_NAME_PATTERN.test(eventName)) return false;

  const cleanProps = sanitizeVercelEventProperties(properties);
  try {
    if (cleanProps) {
      trackImpl(eventName, cleanProps);
    } else {
      trackImpl(eventName);
    }
    return true;
  } catch {
    return false;
  }
}

export interface GrowthCtaEvent {
  name: string;
  properties: VercelEventProperties;
}

/**
 * Classify a clicked anchor or CTA element into a clean, non-PII Vercel
 * conversion event without needing per-link client component wrappers.
 */
export function classifyGrowthCtaClick(input: {
  href?: string | null;
  explicitEvent?: string | null;
  explicitLabel?: string | null;
  currentPathname: string;
}): GrowthCtaEvent | null {
  if (isExcludedVercelPath(input.currentPathname)) return null;

  const fromRoute =
    sanitizeVercelUrl(input.currentPathname)?.split('?', 1)[0] ?? '/';

  const explicit = input.explicitEvent?.trim();
  if (explicit && EVENT_NAME_PATTERN.test(explicit)) {
    const props: VercelEventProperties = { from_route: fromRoute };
    const label = input.explicitLabel?.trim();
    if (label && !label.includes('@') && !looksLikePiiString(label)) {
      props.label = label.slice(0, 80);
    }
    return { name: explicit, properties: props };
  }

  const rawHref = input.href?.trim();
  if (!rawHref) return null;

  if (rawHref === '#live-preview' || rawHref === '/#live-preview') {
    return {
      name: 'demo_preview_clicked',
      properties: { target: 'live_preview', from_route: fromRoute },
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawHref, 'https://bookturfly.in');
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname.toLowerCase();

  if (host === 'wa.me' || host === 'api.whatsapp.com') {
    const isBlogShare = fromRoute.startsWith('/blog/');
    return {
      name: isBlogShare ? 'blog_share_clicked' : 'whatsapp_cta_clicked',
      properties: isBlogShare
        ? { channel: 'whatsapp', from_route: fromRoute }
        : { from_route: fromRoute },
    };
  }

  // Only inspect internal BookTurfly paths beyond WhatsApp links.
  if (
    rawHref.startsWith('http://') ||
    rawHref.startsWith('https://')
  ) {
    if (!host.endsWith('bookturfly.in') && !host.endsWith('turfly.in')) {
      return null;
    }
  }

  if (path === '/owner/signup' || path === '/owner/register') {
    const cityParam = parsed.searchParams.get('city')?.trim().toLowerCase();
    const props: VercelEventProperties = { from_route: fromRoute };
    if (cityParam && /^[a-z0-9-]{2,40}$/.test(cityParam)) {
      props.city = cityParam;
    }
    return { name: 'owner_signup_cta_clicked', properties: props };
  }

  if (path === '/demo-website' || path.startsWith('/demo-website/')) {
    return {
      name: 'demo_preview_clicked',
      properties: { target: 'demo_website', from_route: fromRoute },
    };
  }

  if (path === '/compare/commission-vs-flat-fee') {
    return {
      name: 'commission_compare_clicked',
      properties: { from_route: fromRoute },
    };
  }

  if (path.startsWith('/tools/')) {
    const toolSlug = path.slice('/tools/'.length).split('/', 1)[0];
    if (toolSlug && /^[a-z0-9-]{2,50}$/.test(toolSlug)) {
      return {
        name: 'free_tool_clicked',
        properties: { tool: toolSlug, from_route: fromRoute },
      };
    }
  }

  if (path.startsWith('/turf-booking-software/')) {
    const citySlug = path.slice('/turf-booking-software/'.length).split('/', 1)[0];
    if (citySlug && /^[a-z0-9-]{2,40}$/.test(citySlug)) {
      return {
        name: 'city_hub_clicked',
        properties: { city: citySlug, from_route: fromRoute },
      };
    }
  }

  return null;
}

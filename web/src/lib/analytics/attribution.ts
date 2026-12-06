/**
 * Cookie-light first-party UTM/referrer attribution.
 *
 * - One host-only cookie (`tf_attr`), SameSite=Lax, 30-day cap by default.
 * - Only allow-listed UTM keys and the external referrer *host* are stored.
 * - No query strings, paths, names, emails, phones or raw IPs.
 * - Same-site referrers are ignored as attribution.
 */
import type { AnalyticsContext } from './events';
import { isPlainObject, looksLikePiiString } from './pii';

export const ATTRIBUTION_COOKIE_NAME = 'tf_attr';
export const ATTRIBUTION_COOKIE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;
export const ATTRIBUTION_COOKIE_MAX_BYTES = 512;
export const ATTRIBUTION_VALUE_MAX_LENGTH = 80;

export const ATTRIBUTION_UTM_KEYS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
] as const;

export type AttributionUtmKey = (typeof ATTRIBUTION_UTM_KEYS)[number];

export interface Attribution {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
  referrer_host?: string;
  captured_at: string;
}

export interface ParseAttributionInput {
  search?: string;
  referrer?: string;
  siteHost?: string;
  now?: Date;
}

export type AttributionContext = Pick<
  AnalyticsContext,
  'source' | 'utm_source' | 'utm_medium' | 'utm_campaign' | 'utm_term' | 'utm_content'
>;

function byteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

function normaliseSearch(search?: string): string {
  const value = search?.trim() ?? '';
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) {
    try {
      return new URL(value).search;
    } catch {
      return '';
    }
  }
  return value.startsWith('?') ? value.slice(1) : value;
}

/** Normalise an attribution value to a bounded, lowercase token. */
export function sanitizeAttributionValue(value: string): string | null {
  const original = value.trim();
  if (!original || original.length > 400 || looksLikePiiString(original)) return null;

  const normalised = original
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9._~-]/g, '')
    .replace(/[._~-]{2,}/g, '_')
    .replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '')
    .slice(0, ATTRIBUTION_VALUE_MAX_LENGTH);

  if (!normalised || looksLikePiiString(normalised)) return null;
  return normalised;
}

function isIpAddress(host: string): boolean {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':');
}

/** Extract an external referrer host, never its path or query. */
export function extractReferrerHost(
  referrer: string | undefined,
  siteHost: string | undefined
): string | null {
  if (!referrer) return null;
  let url: URL;
  try {
    url = new URL(referrer);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;

  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  if (!host || host.length > 120) return null;
  if (!/^[a-z0-9.-]+$/.test(host)) return null;
  if (isIpAddress(host) || host === 'localhost' || host.endsWith('.localhost')) return null;

  const site = siteHost?.toLowerCase().replace(/^www\./, '').split(':')[0];
  if (site && (host === site || host.endsWith(`.${site}`))) return null; // same-site navigation
  return host;
}

function normaliseReferrerHost(value: string): string | null {
  const host = value.trim().toLowerCase().replace(/^www\./, '');
  if (!host || host.length > 120) return null;
  if (!/^[a-z0-9.-]+$/.test(host)) return null;
  if (isIpAddress(host) || host === 'localhost' || host.endsWith('.localhost')) return null;
  return host;
}

const SOURCE_ALIAS_KEYS = ['source', 'src', 'platform', 'channel', 'ref'] as const;
const MEDIUM_ALIAS_KEYS = ['medium', 'med'] as const;
const CAMPAIGN_ALIAS_KEYS = ['cid', 'campaign_id', 'ref_id', 'promo_id'] as const;

/** Parse UTM/platform/click-ID/referrer attribution. Returns null when nothing is worth storing. */
export function parseAttribution(input: ParseAttributionInput): Attribution | null {
  const params = new URLSearchParams(normaliseSearch(input.search));
  const attribution: Attribution = {
    captured_at: (input.now ?? new Date()).toISOString(),
  };

  for (const key of ATTRIBUTION_UTM_KEYS) {
    const raw = params.get(key);
    if (!raw) continue;
    const value = sanitizeAttributionValue(raw);
    if (value) attribution[key] = value;
  }

  // Fallback platform/source query params (e.g. ?platform=gemini, ?ref=chatgpt.com, ?src=gbp)
  if (!attribution.utm_source) {
    for (const alias of SOURCE_ALIAS_KEYS) {
      const raw = params.get(alias);
      if (!raw) continue;
      const value = sanitizeAttributionValue(raw);
      if (value) {
        attribution.utm_source = value;
        break;
      }
    }
  }

  if (!attribution.utm_medium) {
    for (const alias of MEDIUM_ALIAS_KEYS) {
      const raw = params.get(alias);
      if (!raw) continue;
      const value = sanitizeAttributionValue(raw);
      if (value) {
        attribution.utm_medium = value;
        break;
      }
    }
  }

  // Redirect / campaign / partner IDs (never storing PII-shaped values)
  if (!attribution.utm_campaign) {
    for (const alias of CAMPAIGN_ALIAS_KEYS) {
      const raw = params.get(alias);
      if (!raw) continue;
      const value = sanitizeAttributionValue(raw);
      if (value) {
        attribution.utm_campaign = value;
        break;
      }
    }
  }

  // Auto-detect standard ad/social click identifiers without storing raw click IDs
  if (!attribution.utm_source) {
    if (params.has('gclid') || params.has('gbraid') || params.has('wbraid')) {
      attribution.utm_source = 'google_ads';
      if (!attribution.utm_medium) attribution.utm_medium = 'cpc';
    } else if (params.has('igshid')) {
      attribution.utm_source = 'instagram';
      if (!attribution.utm_medium) attribution.utm_medium = 'social';
    } else if (params.has('fbclid')) {
      attribution.utm_source = 'facebook';
      if (!attribution.utm_medium) attribution.utm_medium = 'social';
    } else if (params.has('msclkid')) {
      attribution.utm_source = 'bing';
      if (!attribution.utm_medium) attribution.utm_medium = 'cpc';
    }
  }

  const referrerHost = extractReferrerHost(input.referrer, input.siteHost);
  if (referrerHost) attribution.referrer_host = referrerHost;

  const hasUtm = ATTRIBUTION_UTM_KEYS.some((key) => Boolean(attribution[key]));
  if (!hasUtm && !attribution.referrer_host) return null;
  return attribution;
}

function sanitizeAttributionRecord(value: unknown): Attribution | null {
  if (!isPlainObject(value)) return null;

  const attribution: Attribution = {
    captured_at: new Date().toISOString(),
  };

  const captured = value.captured_at;
  if (typeof captured === 'string' && !Number.isNaN(Date.parse(captured))) {
    attribution.captured_at = new Date(captured).toISOString();
  }

  for (const key of ATTRIBUTION_UTM_KEYS) {
    const raw = value[key];
    if (typeof raw !== 'string') continue;
    const clean = sanitizeAttributionValue(raw);
    if (clean) attribution[key] = clean;
  }

  if (typeof value.referrer_host === 'string') {
    const host = normaliseReferrerHost(value.referrer_host);
    if (host) attribution.referrer_host = host;
  }

  const hasUtm = ATTRIBUTION_UTM_KEYS.some((key) => Boolean(attribution[key]));
  if (!hasUtm && !attribution.referrer_host) return null;
  return attribution;
}

/** Serialise to a bounded cookie value, or null when it cannot fit safely. */
export function serializeAttribution(attribution: Attribution): string | null {
  const clean = sanitizeAttributionRecord(attribution);
  if (!clean) return null;
  const encoded = encodeURIComponent(JSON.stringify(clean));
  if (byteLength(encoded) > ATTRIBUTION_COOKIE_MAX_BYTES) return null;
  return encoded;
}

/** Parse and validate the `tf_attr` cookie value from a Cookie header. */
export function parseAttributionCookieValue(value: string | null | undefined): Attribution | null {
  if (!value || value.length > ATTRIBUTION_COOKIE_MAX_BYTES * 2) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return null;
  }
  if (byteLength(decoded) > ATTRIBUTION_COOKIE_MAX_BYTES) return null;
  try {
    return sanitizeAttributionRecord(JSON.parse(decoded));
  } catch {
    return null;
  }
}

/** Read the attribution cookie from a raw Cookie header. */
export function readAttributionCookie(cookieHeader: string | null | undefined): Attribution | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0) continue;
    const name = part.slice(0, separator).trim();
    if (name !== ATTRIBUTION_COOKIE_NAME) continue;
    return parseAttributionCookieValue(part.slice(separator + 1).trim());
  }
  return null;
}

export interface AttributionCookieOptions {
  secure?: boolean;
  maxAgeSeconds?: number;
  sameSite?: 'Lax' | 'Strict';
}

/**
 * Build a host-only, SameSite cookie. No Domain attribute is emitted, so the
 * value cannot leak to another registrable domain.
 */
export function buildAttributionCookie(
  attribution: Attribution,
  options: AttributionCookieOptions = {}
): string | null {
  const value = serializeAttribution(attribution);
  if (!value) return null;
  const maxAge = Math.max(
    0,
    Math.min(
      Math.round(options.maxAgeSeconds ?? ATTRIBUTION_COOKIE_MAX_AGE_SECONDS),
      365 * 24 * 60 * 60
    )
  );
  const parts = [
    `${ATTRIBUTION_COOKIE_NAME}=${value}`,
    'Path=/',
    `Max-Age=${maxAge}`,
    `SameSite=${options.sameSite ?? 'Lax'}`,
  ];
  if (options.secure) parts.push('Secure');
  return parts.join('; ');
}

function inferSource(attribution: Attribution): NonNullable<AnalyticsContext['source']> {
  const source = attribution.utm_source ?? '';
  const medium = attribution.utm_medium ?? '';
  if (medium === 'email') return 'email';
  if (source === 'whatsapp' || medium === 'whatsapp') return 'whatsapp';
  if (
    ['cpc', 'ppc', 'paid', 'display', 'retargeting'].includes(medium) ||
    ['google_ads', 'facebook_ads', 'linkedin_ads'].includes(source)
  ) {
    return 'paid';
  }
  if (
    ['social', 'social-media', 'organic-social'].includes(medium) ||
    ['instagram', 'facebook', 'linkedin', 'twitter', 'x', 'youtube'].includes(source)
  ) {
    return 'social';
  }
  if (source || medium) return 'referral';
  if (attribution.referrer_host) {
    if (/(^|\.)google\.|(^|\.)bing\.com$|(^|\.)duckduckgo\.com$/.test(attribution.referrer_host)) {
      return 'organic';
    }
    return 'referral';
  }
  return 'direct';
}

/** Convert stored attribution into the event context allow-list. */
export function attributionToContext(attribution: Attribution | null): AttributionContext {
  if (!attribution) return {};
  return {
    source: inferSource(attribution),
    ...(attribution.utm_source ? { utm_source: attribution.utm_source } : {}),
    ...(attribution.utm_medium ? { utm_medium: attribution.utm_medium } : {}),
    ...(attribution.utm_campaign ? { utm_campaign: attribution.utm_campaign } : {}),
    ...(attribution.utm_term ? { utm_term: attribution.utm_term } : {}),
    ...(attribution.utm_content ? { utm_content: attribution.utm_content } : {}),
  };
}

export interface CaptureAttributionOptions extends ParseAttributionInput {
  secure?: boolean;
  maxAgeSeconds?: number;
}

/**
 * Browser helper: capture a new campaign touch and store it in the single
 * first-party cookie. Existing UTM data is not overwritten by a bare referrer.
 * Returns null during SSR.
 */
export function captureAttributionFromLocation(
  options: CaptureAttributionOptions = {}
): Attribution | null {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;

  const search = options.search ?? window.location.search;
  const referrer = options.referrer ?? document.referrer;
  const siteHost = options.siteHost ?? window.location.hostname;
  const existing = readAttributionCookie(document.cookie);
  const parsed = parseAttribution({ search, referrer, siteHost, now: options.now });
  if (!parsed) return existing;

  const hasUtm = ATTRIBUTION_UTM_KEYS.some((key) => Boolean(parsed[key]));
  if (existing && !hasUtm) return existing;

  const cookie = buildAttributionCookie(parsed, {
    secure: options.secure ?? window.location.protocol === 'https:',
    maxAgeSeconds: options.maxAgeSeconds,
  });
  if (!cookie) return existing;
  document.cookie = cookie;
  return parsed;
}

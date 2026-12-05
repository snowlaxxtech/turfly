/**
 * Privacy-first Core Web Vitals reporting.
 *
 * Sends only: metric name, numeric value, rating and a sanitized route.
 * Never collects session replay, DOM snapshots, input values or referrers.
 * Owner/admin/finance/OTP/payment/account routes are excluded at the source.
 */
import type { AnalyticsEventInput } from './events';
import { looksLikePiiString } from './pii';

export const WEB_VITAL_NAMES = ['CLS', 'FCP', 'INP', 'LCP', 'TTFB'] as const;
export type WebVitalName = (typeof WEB_VITAL_NAMES)[number];
export type WebVitalRating = 'good' | 'needs-improvement' | 'poor';

export type WebVitalPayload = AnalyticsEventInput<'web_vital_reported'>;

export interface WebVitalInput {
  name: WebVitalName;
  value: number;
}

export interface WebVitalsOptions {
  pathname?: string;
  /** Explicit override for tests/embedding; route exclusions still apply. */
  enabled?: boolean;
  endpoint?: string;
  onMetric?: (payload: WebVitalPayload) => void;
  fetchImpl?: typeof fetch;
  respectDoNotTrack?: boolean;
}

const EXCLUDED_ROOT_SEGMENTS = new Set([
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
  'checkout',
  'payment',
  'payments',
  'otp',
  'verify',
  'verify-email',
  'verify-mobile',
  'forgot-password',
  'reset-password',
  'finance',
  'billing',
  'offline',
  'api',
]);

const EXCLUDED_ANY_SEGMENTS = new Set([
  'book',
  'booking',
  'checkout',
  'payment',
  'payments',
  'otp',
  'verify',
  'verify-email',
  'verify-mobile',
  'finance',
  'billing',
]);

const UUID_LIKE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HEX_LIKE = /^[0-9a-f]{16,}$/i;

// FCP/TTFB belong to the document, not an individual client-side navigation.
const documentMetricsReported = new Set<WebVitalName>();

function pathOnly(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  let path = raw;
  if (/^https?:\/\//i.test(path)) {
    try {
      path = new URL(path).pathname;
    } catch {
      return null;
    }
  }
  path = path.split(/[?#]/, 1)[0] ?? '';
  if (!path.startsWith('/')) path = `/${path}`;
  path = path.replace(/\/{2,}/g, '/');
  if (path.length > 1) path = path.replace(/\/+$/, '');
  return path || null;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** True for owner/admin/finance/OTP/payment/account surfaces and API routes. */
export function isExcludedRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return true;
  const path = pathOnly(pathname);
  if (!path) return true;
  const segments = path.split('/').filter(Boolean).map((segment) => safeDecode(segment).toLowerCase());
  if (segments.length === 0) return false;
  if (EXCLUDED_ROOT_SEGMENTS.has(segments[0])) return true;
  return segments.some((segment) => EXCLUDED_ANY_SEGMENTS.has(segment));
}

/**
 * Remove query strings, obvious IDs, emails and over-long segments. Venue
 * slugs under /t and /venues become `:slug`; other dynamic ids become `:id`.
 */
export function sanitizeRoute(pathname: string | null | undefined): string | null {
  if (!pathname) return null;
  const path = pathOnly(pathname);
  if (!path) return null;
  if (path === '/') return '/';

  const rawSegments = path.split('/').filter(Boolean);
  const limited = rawSegments.slice(0, 8);
  const segments = limited.map((rawSegment, index) => {
    const decoded = safeDecode(rawSegment);
    const lower = decoded.toLowerCase();

    if (looksLikePiiString(decoded) || decoded.includes('@')) return ':id';
    if (UUID_LIKE.test(decoded) || HEX_LIKE.test(decoded) || /^\d+$/.test(decoded)) return ':id';
    if (decoded.length > 60) return ':id';
    if ((rawSegments[0] === 't' || rawSegments[0] === 'venues') && index === 1) return ':slug';
    if (!/^[A-Za-z0-9._~-]+$/.test(decoded)) return ':id';
    return lower;
  });

  if (rawSegments.length > limited.length) segments.push(':rest');
  const route = `/${segments.join('/')}`;
  return route.length <= 120 ? route : null;
}

/** Rating thresholds from the Web Vitals guidance, rounded by metric. */
export function rateWebVital(name: WebVitalName, value: number): WebVitalRating {
  const thresholds: Record<WebVitalName, { good: number; poor: number }> = {
    LCP: { good: 2_500, poor: 4_000 },
    INP: { good: 200, poor: 500 },
    CLS: { good: 0.1, poor: 0.25 },
    FCP: { good: 1_800, poor: 3_000 },
    TTFB: { good: 800, poor: 1_800 },
  };
  const threshold = thresholds[name];
  if (value <= threshold.good) return 'good';
  if (value <= threshold.poor) return 'needs-improvement';
  return 'poor';
}

export function normalizeWebVitalValue(name: WebVitalName, value: number): number | null {
  if (!Number.isFinite(value) || value < 0 || value > 120_000) return null;
  if (name === 'CLS') return Math.round(value * 1_000) / 1_000;
  return Math.round(value);
}

/** Build a strict payload, or null when the route is excluded/invalid. */
export function buildWebVitalPayload(
  input: WebVitalInput,
  pathname: string | null | undefined
): WebVitalPayload | null {
  if (!WEB_VITAL_NAMES.includes(input.name)) return null;
  if (isExcludedRoute(pathname)) return null;
  const route = sanitizeRoute(pathname);
  if (!route) return null;
  const value = normalizeWebVitalValue(input.name, input.value);
  if (value === null) return null;

  return {
    event: 'web_vital_reported',
    properties: {
      metric: input.name,
      value,
      rating: rateWebVital(input.name, value),
      route,
    },
  };
}

function envEnabled(): boolean {
  if (typeof process === 'undefined') return true;
  const raw = process.env.NEXT_PUBLIC_ANALYTICS_ENABLED?.trim().toLowerCase();
  if (!raw) return true;
  return !['false', '0', 'off', 'disabled', 'no'].includes(raw);
}

/** Reporting is enabled by default on public routes and opt-out via env. */
export function isWebVitalsReportingEnabled(
  pathname: string | null | undefined,
  explicit?: boolean
): boolean {
  if (explicit === false) return false;
  if (isExcludedRoute(pathname)) return false;
  if (explicit === true) return true;
  return envEnabled();
}

/**
 * POST one already-built payload. The same-origin credential carries the
 * consent cookie so the server can verify analytics consent; no other cookie
 * value is read or logged by this module.
 */
export async function reportWebVital(
  payload: WebVitalPayload | null,
  options: { endpoint?: string; fetchImpl?: typeof fetch } = {}
): Promise<boolean> {
  if (!payload) return false;
  const fetchImpl = options.fetchImpl ?? (typeof fetch === 'function' ? fetch : undefined);
  if (!fetchImpl) return false;

  try {
    const response = await fetchImpl(options.endpoint ?? '/api/events', {
      method: 'POST',
      cache: 'no-store',
      credentials: 'same-origin',
      keepalive: true,
      referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return response.ok;
  } catch {
    return false;
  }
}

function doNotTrackEnabled(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { doNotTrack?: string | null; msDoNotTrack?: string | null };
  const win = typeof window !== 'undefined'
    ? (window as Window & { doNotTrack?: string | null })
    : null;
  return [nav.doNotTrack, nav.msDoNotTrack, win?.doNotTrack].some(
    (value) => value === '1' || value === 'yes'
  );
}

interface LayoutShiftLike extends PerformanceEntry {
  value?: number;
  hadRecentInput?: boolean;
}

/**
 * Observe LCP/CLS/INP/FCP/TTFB once per page. Returns a cleanup function.
 * Safe during SSR and when the browser lacks PerformanceObserver.
 */
export function initWebVitalsReporting(options: WebVitalsOptions = {}): () => void {
  if (typeof window === 'undefined' || typeof performance === 'undefined') {
    return () => undefined;
  }

  const pathname = options.pathname ?? window.location.pathname;
  if (!isWebVitalsReportingEnabled(pathname, options.enabled)) return () => undefined;
  if ((options.respectDoNotTrack ?? true) && doNotTrackEnabled()) return () => undefined;
  if (typeof PerformanceObserver === 'undefined') return () => undefined;

  const endpoint = options.endpoint ?? '/api/events';
  const reported = new Set<WebVitalName>();
  const observers: PerformanceObserver[] = [];
  let lcp = 0;
  let inp = 0;
  let cls = 0;
  let clsMax = 0;
  let clsFirst = 0;
  let clsLast = 0;

  const report = (name: WebVitalName, value: number): void => {
    if (reported.has(name) || value <= 0) return;
    if ((name === 'FCP' || name === 'TTFB') && documentMetricsReported.has(name)) return;
    const payload = buildWebVitalPayload({ name, value }, pathname);
    if (!payload) return;
    reported.add(name);
    if (name === 'FCP' || name === 'TTFB') documentMetricsReported.add(name);
    options.onMetric?.(payload);
    void reportWebVital(payload, { endpoint, fetchImpl: options.fetchImpl });
  };

  const observe = (type: string, callback: (entries: PerformanceEntry[]) => void): void => {
    try {
      const observer = new PerformanceObserver((list) => callback(list.getEntries()));
      observer.observe({ type, buffered: true } as PerformanceObserverInit);
      observers.push(observer);
    } catch {
      // Unsupported entry type: ignore, never break the page.
    }
  };

  observe('largest-contentful-paint', (entries) => {
    for (const entry of entries) lcp = Math.max(lcp, entry.startTime);
  });

  observe('layout-shift', (entries) => {
    for (const entry of entries as LayoutShiftLike[]) {
      const shift = entry.value ?? 0;
      const time = entry.startTime;
      if (!clsFirst || time - clsLast > 1_000 || time - clsFirst > 5_000) {
        clsFirst = time;
        cls = 0;
      }
      clsLast = time;
      if (!entry.hadRecentInput) cls += shift;
      if (cls > 5) cls = 5;
      if (cls > clsMax) clsMax = cls;
    }
  });

  observe('event', (entries) => {
    for (const entry of entries) inp = Math.max(inp, entry.duration);
  });

  observe('paint', (entries) => {
    const fcp = entries.find((entry) => entry.name === 'first-contentful-paint');
    if (fcp) report('FCP', fcp.startTime);
  });

  const navigation = performance.getEntriesByType('navigation')[0] as
    | PerformanceNavigationTiming
    | undefined;
  if (navigation && Number.isFinite(navigation.responseStart) && navigation.responseStart > 0) {
    report('TTFB', navigation.responseStart);
  }

  const finalize = (): void => {
    if (lcp > 0) report('LCP', lcp);
    if (clsMax > 0) report('CLS', clsMax);
    if (inp > 0) report('INP', inp);
  };

  const onVisibility = (): void => {
    if (document.visibilityState === 'hidden') finalize();
  };

  window.addEventListener('pagehide', finalize);
  document.addEventListener('visibilitychange', onVisibility);

  return () => {
    window.removeEventListener('pagehide', finalize);
    document.removeEventListener('visibilitychange', onVisibility);
    for (const observer of observers) observer.disconnect();
  };
}

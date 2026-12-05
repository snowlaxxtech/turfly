/**
 * Origin / CSRF guard for cookie-authenticated API mutations.
 *
 * Scope:
 * - Only non-GET requests below `/api/` are checked. Server Actions and normal
 *   page navigations are not intercepted here.
 * - Payment webhooks are exempt because their route verifies a provider
 *   signature against the raw body.
 * - Bearer-token requests are exempt: a browser cannot set `Authorization`
 *   cross-site without a CORS preflight, and these requests do not ride on
 *   ambient cookies.
 *
 * A request without cookies has no ambient session to protect, so legacy/API
 * clients without an Origin header remain compatible.
 */

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const WEBHOOK_PREFIXES = ['/api/webhooks', '/api/v1/webhooks'];

export type OriginCheckFailure =
  | 'invalid_origin'
  | 'origin_mismatch'
  | 'same_site'
  | 'cross_site'
  | 'missing_origin';

export type OriginCheckResult = { ok: true } | { ok: false; reason: OriginCheckFailure };

export interface OriginCheckInput {
  method: string;
  pathname: string;
  origin: string | null;
  referer: string | null;
  secFetchSite: string | null;
  authorization: string | null;
  hasCookies: boolean;
  allowedOrigins: ReadonlyArray<string | null | undefined>;
}

function fail(reason: OriginCheckFailure): OriginCheckResult {
  return { ok: false, reason };
}

export function isWebhookPath(pathname: string): boolean {
  return WEBHOOK_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function shouldEnforceApiOrigin(method: string, pathname: string): boolean {
  if (SAFE_METHODS.has(method.toUpperCase())) return false;
  if (!pathname.startsWith('/api/')) return false;
  return !isWebhookPath(pathname);
}

/**
 * Normalise an Origin/Referer value to a serialized origin.
 * Rejects `"null"`, non-HTTP schemes, userinfo and values carrying a path,
 * query or fragment. Default ports are canonicalised by the URL parser.
 */
export function normalizeOrigin(value: string | null | undefined): string | null {
  if (!value) return null;
  const candidate = value.trim();
  if (!candidate || candidate.toLowerCase() === 'null') return null;
  try {
    const url = new URL(candidate);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (url.username || url.password) return null;
    if (url.pathname !== '/' || url.search || url.hash) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function buildRequestOrigin(protocol: 'http' | 'https', host: string): string | null {
  return normalizeOrigin(`${protocol}://${host}`);
}

/**
 * Referer carries a full URL (unlike Origin), so extract its origin while still
 * rejecting non-HTTP schemes and embedded credentials.
 */
function refererOrigin(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (url.username || url.password) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function checkApiOrigin(input: OriginCheckInput): OriginCheckResult {
  if (!shouldEnforceApiOrigin(input.method, input.pathname)) return { ok: true };

  // Bearer requests are not cookie-authenticated. Browser cross-site requests
  // cannot attach this header without a successfully preflighted CORS request.
  if (input.authorization && /^Bearer\s+\S+/i.test(input.authorization)) {
    return { ok: true };
  }

  const allowed = new Set(
    input.allowedOrigins
      .map((value) => normalizeOrigin(value))
      .filter((value): value is string => Boolean(value))
  );
  if (allowed.size === 0) return fail('origin_mismatch');

  if (input.origin !== null) {
    const origin = normalizeOrigin(input.origin);
    if (!origin) return fail('invalid_origin');
    return allowed.has(origin) ? { ok: true } : fail('origin_mismatch');
  }

  // No Origin header. A same-origin fetch/fetch-metadata signal is sufficient.
  if (!input.hasCookies) return { ok: true };
  const site = (input.secFetchSite || '').trim().toLowerCase();
  if (site === 'same-origin') return { ok: true };
  if (site === 'same-site') return fail('same_site');
  if (site === 'cross-site') return fail('cross_site');

  const referer = refererOrigin(input.referer);
  if (referer && allowed.has(referer)) return { ok: true };
  return fail('missing_origin');
}

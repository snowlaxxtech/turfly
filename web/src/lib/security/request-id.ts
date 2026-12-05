/**
 * Request correlation IDs.
 *
 * The ID is for support/incident correlation only. It is never an
 * authorisation signal, and it must not contain user data.
 */

export const REQUEST_ID_HEADER = 'x-request-id';

const VALID_REQUEST_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._:-]{7,127}$/;

function randomBytesHex(length: number): string {
  const bytes = new Uint8Array(Math.ceil(length / 2));
  const cryptoApi = globalThis.crypto;
  if (cryptoApi?.getRandomValues) {
    cryptoApi.getRandomValues(bytes);
  } else {
    // Defensive fallback for unusual runtimes. Not used for secrets.
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('').slice(0, length);
}

export function newRequestId(): string {
  const cryptoApi = globalThis.crypto;
  if (typeof cryptoApi?.randomUUID === 'function') return cryptoApi.randomUUID();
  return `req_${Date.now().toString(36)}_${randomBytesHex(16)}`;
}

/**
 * Accept a well-formed upstream ID (load balancer, proxy, logs) and otherwise
 * mint a fresh one. Rejecting arbitrary strings prevents header/log injection
 * and keeps IDs a bounded size.
 */
export function sanitizeRequestId(value: string | null | undefined): string | null {
  if (!value) return null;
  const candidate = value.trim();
  return VALID_REQUEST_ID_RE.test(candidate) ? candidate : null;
}

export function resolveRequestId(headers: Pick<Headers, 'get'>): string {
  return sanitizeRequestId(headers.get(REQUEST_ID_HEADER)) ?? newRequestId();
}

/**
 * Return a copy of the request headers with the correlation ID set. Callers can
 * pass this to `NextResponse.next({ request: { headers } })` so route handlers
 * and API routes can include the same ID in their own error payloads/logs.
 */
export function withRequestId(headers: Headers, requestId?: string): Headers {
  const resolved = sanitizeRequestId(requestId) ?? sanitizeRequestId(headers.get(REQUEST_ID_HEADER)) ?? newRequestId();
  const next = new Headers(headers);
  next.set(REQUEST_ID_HEADER, resolved);
  return next;
}

/**
 * Correlation context for error reports and spans.
 *
 * Only opaque platform IDs are allowed. Request IDs come from the existing
 * security helper; booking/venue IDs are database UUIDs; payment IDs are
 * provider-style opaque references. Anything that resembles contact data or a
 * credential is dropped rather than hashed.
 */

import { looksLikePiiString } from '../analytics/pii';
import { sanitizeRequestId } from '../security/request-id';

export interface CorrelationIds {
  request_id?: string;
  booking_id?: string;
  venue_id?: string;
  payment_id?: string;
}

export interface RequestHeaderReader {
  get(name: string): string | null;
}

export interface ContextScope {
  setContext(name: string, context: Record<string, unknown> | null): void;
}

export interface CorrelationInput {
  requestId?: string | null;
  bookingId?: string | null;
  venueId?: string | null;
  paymentId?: string | null;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OPAQUE_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{2,63}$/;

/** Database entities are UUIDs; reject short/route words such as `new`. */
export function sanitizeEntityId(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return UUID_PATTERN.test(trimmed) ? trimmed.toLowerCase() : undefined;
}

/** Payment references may be provider IDs (`pay_...`) or UUIDs. */
export function sanitizePaymentId(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!OPAQUE_ID_PATTERN.test(trimmed)) return undefined;
  if (looksLikePiiString(trimmed)) return undefined;
  return trimmed;
}

export function buildCorrelationContext(input: CorrelationInput = {}): CorrelationIds {
  const context: CorrelationIds = {};

  const requestId = sanitizeRequestId(input.requestId ?? undefined);
  if (requestId) context.request_id = requestId;

  const bookingId = sanitizeEntityId(input.bookingId);
  if (bookingId) context.booking_id = bookingId;

  const venueId = sanitizeEntityId(input.venueId);
  if (venueId) context.venue_id = venueId;

  const paymentId = sanitizePaymentId(input.paymentId);
  if (paymentId) context.payment_id = paymentId;

  return context;
}

function headerValue(headers: RequestHeaderReader, name: string): string | null {
  try {
    const value = headers.get(name);
    return typeof value === 'string' && value.trim() ? value : null;
  } catch {
    return null;
  }
}

/**
 * Supports explicitly propagated headers. Today the middleware sends request
 * IDs; the entity headers are reserved for future route handlers.
 */
export function correlationFromHeaders(headers: RequestHeaderReader): CorrelationIds {
  return buildCorrelationContext({
    requestId: headerValue(headers, 'x-request-id'),
    bookingId: headerValue(headers, 'x-booking-id'),
    venueId: headerValue(headers, 'x-venue-id'),
    paymentId: headerValue(headers, 'x-payment-id'),
  });
}

function pathnameOnly(path: string): string {
  const withoutHash = path.split('#')[0] ?? '';
  const withoutQuery = withoutHash.split('?')[0] ?? '';
  try {
    return decodeURIComponent(withoutQuery);
  } catch {
    return withoutQuery;
  }
}

/**
 * Best-effort extraction from known App Router paths. IDs are only used when
 * the path shape is unambiguous; unknown routes contribute nothing.
 */
export function correlationFromPath(path: string): CorrelationIds {
  const segments = pathnameOnly(path).split('/').filter(Boolean);
  if (segments.length === 0) return {};

  let venueId: string | undefined;
  let bookingId: string | undefined;

  const venuesIndex = segments.lastIndexOf('venues');
  if (venuesIndex >= 0) {
    venueId = sanitizeEntityId(segments[venuesIndex + 1]);
  }

  const bookingsIndex = segments.lastIndexOf('bookings');
  if (bookingsIndex >= 0) {
    bookingId = sanitizeEntityId(segments[bookingsIndex + 1]);
  }

  // `/account/bookings/[id]` has no `venues` marker.
  if (!bookingId && segments[0] === 'account' && segments[1] === 'bookings') {
    bookingId = sanitizeEntityId(segments[2]);
  }

  return buildCorrelationContext({ bookingId, venueId });
}

/** Attach the context only when at least one safe ID exists. */
export function applyCorrelationContext(
  context: CorrelationIds,
  scope?: ContextScope
): void {
  const entries = Object.entries(context).filter(([, value]) => typeof value === 'string' && value);
  if (entries.length === 0 || !scope) return;
  scope.setContext('turfly', Object.fromEntries(entries));
}

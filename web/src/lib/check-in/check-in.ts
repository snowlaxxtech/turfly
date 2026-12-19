/**
 * Pure QR check-in helpers.
 *
 * This module intentionally has no React, Supabase or Node imports: the owner
 * scanner, the server action and the customer pass all share these parsing,
 * masking and error-mapping rules, and they can be unit tested without a
 * database.
 *
 * The database remains the source of truth for permission, venue scope and
 * idempotent check-in. Nothing here is used to authorise a scan.
 */

export const CHECK_IN_TOKEN_MIN_LENGTH = 16;
export const CHECK_IN_TOKEN_MAX_LENGTH = 256;
export const QR_PASS_GRACE_MS = 24 * 60 * 60 * 1000;

const TOKEN_QUERY_KEYS = ['token', 'pass', 'p', 't', 'code'] as const;
const PRINTABLE_TOKEN = /^[\x21-\x7E]+$/;

/**
 * Accept a bare opaque token, a `TRF-XXXXXX` booking code, a structured JSON
 * pass payload (`{ pass, token, code, ... }`), or a URL wrapping the token.
 */
export function extractScannedToken(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const value = raw.trim();
  if (!value) return null;

  if (value.startsWith('{')) {
    try {
      const parsed = JSON.parse(value) as Record<string, unknown>;
      for (const key of ['pass', 'token', 'pass_token', 'code', 'bookingCode']) {
        const candidate = parsed[key];
        if (typeof candidate === 'string' && candidate.trim()) {
          return candidate.trim();
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  if (/^(?:https?:\/\/|turfly:)/i.test(value)) {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      return null;
    }
    for (const key of TOKEN_QUERY_KEYS) {
      const candidate = url.searchParams.get(key);
      if (candidate && candidate.trim()) return candidate;
    }
    return null;
  }

  return value;
}

const BOOKING_CODE_RE = /^TRF-[A-Z0-9]{4,16}$/i;

/**
 * Normalise a manual paste or camera result into the exact value sent to
 * `check_in_booking`. Accepts either a 16-256 char opaque pass/QR token
 * or a short `TRF-XXXXXX` booking code.
 */
export function normalizeCheckInToken(raw: unknown): string | null {
  const extracted = extractScannedToken(raw);
  if (!extracted) return null;

  const token = extracted.replace(/\s+/g, '');
  if (BOOKING_CODE_RE.test(token)) {
    return token.toUpperCase();
  }
  if (token.length < CHECK_IN_TOKEN_MIN_LENGTH || token.length > CHECK_IN_TOKEN_MAX_LENGTH) {
    return null;
  }
  if (!PRINTABLE_TOKEN.test(token)) return null;
  return token;
}

/** Mirrors `public.mask_phone()`: only the last four digits survive. */
export function maskPhone(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const digits = value.replace(/\D/g, '');
  if (!digits) return null;
  return `******${digits.slice(-4)}`;
}

/**
 * The check-in desk must not expose the full guest name. Keep a safe first
 * name for staff greeting and fall back to a neutral label.
 */
export function firstName(value: string | null | undefined): string {
  if (typeof value !== 'string') return 'Guest';
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, ' ').trim();
  if (!cleaned) return 'Guest';
  const first = cleaned.split(/\s+/)[0]?.slice(0, 40) ?? '';
  return first || 'Guest';
}

const CHECK_IN_ERROR_CODES = [
  'invalid_token',
  'token_expired',
  'check_in_not_open',
  'check_in_window_closed',
  'booking_not_confirmed',
  'not_authorized',
  'permission_denied',
  'invalid_transition',
  'booking_not_found',
  'invalid_booking_state',
  'check_in_failed',
  'not_authenticated',
  'venue_not_found',
  'invalid_venue',
  'wrong_venue',
  'network_error',
  'rpc_unavailable',
  'invalid_response',
] as const;

export type CheckInErrorCode = (typeof CHECK_IN_ERROR_CODES)[number] | 'unknown';

const CHECK_IN_ERROR_MESSAGES: Record<CheckInErrorCode, string> = {
  invalid_token:
    'This pass is not valid. Ask the customer to show the QR from their booking page, or check the code and try again.',
  token_expired:
    'This pass has expired. Ask the customer to open their booking page for a fresh pass.',
  check_in_not_open:
    'Check-in has not opened yet. It opens 60 minutes before the slot starts.',
  check_in_window_closed: 'The check-in window has closed for this booking.',
  booking_not_confirmed:
    'This booking is not confirmed, so it cannot be checked in. Check its status before allowing entry.',
  not_authorized: 'This pass belongs to a venue you do not have access to.',
  permission_denied:
    'You do not have check-in permission for this venue. Ask the owner or manager to grant it.',
  invalid_transition:
    'This booking cannot be checked in from its current state.',
  booking_not_found: 'This booking could not be found.',
  invalid_booking_state:
    'This booking cannot be checked in from its current state.',
  check_in_failed: 'Check-in could not be completed. Try the scan again.',
  not_authenticated: 'Your session has expired. Sign in again to check in.',
  venue_not_found: 'This pass belongs to a venue that is no longer available.',
  invalid_venue: 'Choose a venue before checking in.',
  wrong_venue: 'This pass belongs to a different venue.',
  network_error:
    'The check-in service could not be reached. Check your connection and try again.',
  rpc_unavailable:
    'Online check-in is not available on this environment yet. Use the booking code and ask an owner to apply the owner-operations migration.',
  invalid_response:
    'Check-in could not be confirmed. Check the booking before retrying.',
  unknown: 'Check-in could not be completed. Try again or check the booking code.',
};

/**
 * Collapse PostgREST/Postgres error text to a known code without ever
 * returning the raw server message to the UI.
 */
export function checkInErrorCode(raw: string | null | undefined): CheckInErrorCode {
  if (typeof raw !== 'string' || !raw.trim()) return 'unknown';
  const text = raw.toLowerCase();

  if (
    text.includes('could not find the function') ||
    text.includes('pgrst202') ||
    text.includes('function public.check_in_booking') ||
    text.includes('function public.has_venue_permission')
  ) {
    return 'rpc_unavailable';
  }

  for (const code of CHECK_IN_ERROR_CODES) {
    if (text.includes(code)) return code;
  }
  return 'unknown';
}

export function mapCheckInError(raw: string | null | undefined): string {
  return CHECK_IN_ERROR_MESSAGES[checkInErrorCode(raw)];
}

export function mapQrIssueError(raw: string | null | undefined): string {
  switch (checkInErrorCode(raw)) {
    case 'not_authorized':
      return 'You do not have access to this booking pass.';
    case 'invalid_booking_state':
      return 'A check-in pass is only available for confirmed bookings.';
    case 'check_in_window_closed':
      return 'The check-in pass window has closed.';
    case 'booking_not_found':
      return 'This booking could not be found.';
    case 'not_authenticated':
      return 'Sign in again to view your check-in pass.';
    case 'rpc_unavailable':
      return 'Online check-in is not available right now. Show your booking code at the venue.';
    default:
      return 'The check-in pass could not be prepared. Show your booking code at the venue.';
  }
}

export interface CheckInRpcResult {
  checkInId: string;
  bookingId: string;
  venueId: string;
  publicCode: string;
  customerName: string | null;
  customerPhoneMasked: string | null;
  sportSlug: string | null;
  courtName: string | null;
  startsAt: string;
  endsAt: string;
  bookingStatus: string;
  checkedInAt: string;
  totalAmountPaise: number;
  collectedPaise: number;
  outstandingPaise: number;
  paid: boolean;
  duplicate: boolean;
}

/** The only shape returned to the browser after a check-in RPC. No full phone. */
export interface CheckInReceipt {
  checkInId: string;
  bookingId: string;
  venueId: string;
  publicCode: string;
  customerFirstName: string;
  customerPhoneMasked: string | null;
  sportSlug: string | null;
  courtName: string | null;
  startsAt: string;
  endsAt: string;
  bookingStatus: string;
  checkedInAt: string;
  totalAmountPaise: number;
  collectedPaise: number;
  outstandingPaise: number;
  paid: boolean;
  duplicate: boolean;
}

export interface QrIssueResult {
  token: string;
  bookingId: string;
  venueId: string;
  publicCode: string;
  expiresAt: string;
  reissued: boolean;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function textValue(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function amountValue(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return value;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed >= 0) return parsed;
  }
  return null;
}

function isoValue(value: unknown): string | null {
  const text = textValue(value);
  if (!text || Number.isNaN(Date.parse(text))) return null;
  return text;
}

/**
 * Validate the JSONB returned by `public.check_in_booking()`. A malformed
 * response is treated as a failure rather than rendering invented details.
 */
export function parseCheckInRpcResult(data: unknown): CheckInRpcResult | null {
  const row = asRecord(data);
  if (!row || row.ok !== true) return null;

  const checkInId = textValue(row.check_in_id);
  const bookingId = textValue(row.booking_id);
  const venueId = textValue(row.venue_id);
  const startsAt = isoValue(row.starts_at);
  const endsAt = isoValue(row.ends_at);
  const checkedInAt = isoValue(row.checked_in_at);
  const totalAmountPaise = amountValue(row.total_amount_paise);
  if (!checkInId || !bookingId || !venueId || !startsAt || !endsAt || !checkedInAt) {
    return null;
  }
  if (totalAmountPaise === null) return null;

  const collectedPaise = amountValue(row.collected_paise) ?? 0;
  const outstandingPaise =
    amountValue(row.outstanding_paise) ?? Math.max(totalAmountPaise - collectedPaise, 0);

  return {
    checkInId,
    bookingId,
    venueId,
    publicCode: textValue(row.public_code) ?? '',
    customerName: textValue(row.customer_name),
    customerPhoneMasked: textValue(row.customer_phone_masked),
    sportSlug: textValue(row.sport_slug),
    courtName: textValue(row.court_name),
    startsAt,
    endsAt,
    bookingStatus: textValue(row.booking_status) ?? 'checked_in',
    checkedInAt,
    totalAmountPaise,
    collectedPaise,
    outstandingPaise,
    paid: typeof row.paid === 'boolean' ? row.paid : outstandingPaise <= 0,
    duplicate: row.duplicate === true,
  };
}

/** Strip the guest's full name and re-mask the phone before the browser sees it. */
export function toCheckInReceipt(result: CheckInRpcResult): CheckInReceipt {
  return {
    checkInId: result.checkInId,
    bookingId: result.bookingId,
    venueId: result.venueId,
    publicCode: result.publicCode,
    customerFirstName: firstName(result.customerName),
    customerPhoneMasked: maskPhone(result.customerPhoneMasked),
    sportSlug: result.sportSlug,
    courtName: result.courtName,
    startsAt: result.startsAt,
    endsAt: result.endsAt,
    bookingStatus: result.bookingStatus,
    checkedInAt: result.checkedInAt,
    totalAmountPaise: result.totalAmountPaise,
    collectedPaise: result.collectedPaise,
    outstandingPaise: result.outstandingPaise,
    paid: result.paid,
    duplicate: result.duplicate,
  };
}

/** Validate the JSONB returned by `public.issue_booking_qr()`. */
export function parseQrIssueResult(data: unknown): QrIssueResult | null {
  const row = asRecord(data);
  if (!row || row.ok !== true) return null;

  const token = normalizeCheckInToken(row.token);
  const bookingId = textValue(row.booking_id);
  const venueId = textValue(row.venue_id);
  const expiresAt = isoValue(row.expires_at);
  if (!token || !bookingId || !venueId || !expiresAt) return null;

  return {
    token,
    bookingId,
    venueId,
    publicCode: textValue(row.public_code) ?? '',
    expiresAt,
    reissued: row.reissued === true,
  };
}

/** `issue_booking_qr()` valid until 24 hours after the slot ends. */
export function qrPassExpiresAt(endsAt: string): Date | null {
  const end = Date.parse(endsAt);
  if (!Number.isFinite(end)) return null;
  return new Date(end + QR_PASS_GRACE_MS);
}

export function isQrPassEligible(input: {
  status: string;
  endsAt: string;
  now?: Date;
}): boolean {
  if (input.status !== 'confirmed' && input.status !== 'checked_in') return false;
  const expiresAt = qrPassExpiresAt(input.endsAt);
  if (!expiresAt) return false;
  const now = input.now ?? new Date();
  return now.getTime() <= expiresAt.getTime();
}

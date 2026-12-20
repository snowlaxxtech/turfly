import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { supabaseAdminClient } from '@/lib/supabase/admin';

const VPA_PATTERN = /^[A-Za-z0-9._-]{2,255}@[A-Za-z0-9]{2,64}$/;
const REFERENCE_PATTERN = /^[A-Za-z0-9_-]{6,35}$/;
const BOOKING_ID_PATTERN = /^[A-Za-z0-9_-]{3,64}$/;
const MAX_UPI_AMOUNT_PAISE = 10_000_000_000;

export interface UpiMerchant {
  vpa: string;
  payeeName: string;
}

export interface UpiQrIntentInput {
  bookingId: string;
  amountPaise: number;
  merchant: UpiMerchant;
  reference?: string;
  note?: string;
  now?: Date;
}

export interface UpiQrIntent {
  provider: 'upi_qr';
  reference: string;
  bookingId: string;
  amountPaise: number;
  currency: 'INR';
  payeeVpa: string;
  payeeName: string;
  upiUri: string;
  createdAt: string;
}

export type UpiQrErrorCode =
  | 'NOT_CONFIGURED'
  | 'INVALID_REQUEST'
  | 'NOT_AUTHORIZED'
  | 'BOOKING_NOT_FOUND'
  | 'BOOKING_NOT_PENDING'
  | 'UPI_MERCHANT_NOT_CONFIGURED'
  | 'UPI_QR_FAILED';

export class UpiQrError extends Error {
  constructor(
    readonly code: UpiQrErrorCode,
    message: string,
    readonly status: number = 400
  ) {
    super(message);
    this.name = 'UpiQrError';
  }
}

export function formatPaiseForUpi(amountPaise: number): string {
  if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0 || amountPaise > MAX_UPI_AMOUNT_PAISE) {
    throw new UpiQrError('INVALID_REQUEST', 'Invalid UPI amount.', 400);
  }
  const whole = Math.floor(amountPaise / 100);
  const fraction = String(amountPaise % 100).padStart(2, '0');
  return `${whole}.${fraction}`;
}

export function isValidUpiMerchant(merchant: UpiMerchant | null | undefined): merchant is UpiMerchant {
  return Boolean(
    merchant &&
      typeof merchant.vpa === 'string' &&
      VPA_PATTERN.test(merchant.vpa) &&
      typeof merchant.payeeName === 'string' &&
      merchant.payeeName.trim().length > 0 &&
      merchant.payeeName.trim().length <= 100
  );
}

export function generateUpiReference(
  bookingId: string,
  random: (size: number) => Buffer = randomBytes
): string {
  if (!BOOKING_ID_PATTERN.test(bookingId)) {
    throw new UpiQrError('INVALID_REQUEST', 'Invalid booking id.', 400);
  }
  const compact = bookingId.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  const bookingPart = (compact || 'BOOKING').slice(0, 8).padEnd(8, '0');
  const randomPart = random(5).toString('hex').toUpperCase();
  return `TFUPI${bookingPart}${randomPart}`;
}

export function isValidUpiReference(reference: string): boolean {
  return typeof reference === 'string' && REFERENCE_PATTERN.test(reference);
}

export function buildUpiQrIntent(input: UpiQrIntentInput): UpiQrIntent {
  if (!BOOKING_ID_PATTERN.test(input.bookingId)) {
    throw new UpiQrError('INVALID_REQUEST', 'Invalid booking id.', 400);
  }
  if (!isValidUpiMerchant(input.merchant)) {
    throw new UpiQrError('UPI_MERCHANT_NOT_CONFIGURED', 'UPI merchant VPA is not configured.', 409);
  }
  const amount = formatPaiseForUpi(input.amountPaise);
  const reference = input.reference || generateUpiReference(input.bookingId);
  if (!isValidUpiReference(reference)) {
    throw new UpiQrError('INVALID_REQUEST', 'Invalid UPI reference.', 400);
  }

  const note = (input.note || `BookTurfly ${reference}`).slice(0, 50);
  const params = new URLSearchParams();
  params.set('pa', input.merchant.vpa);
  params.set('pn', input.merchant.payeeName.trim());
  params.set('am', amount);
  params.set('cu', 'INR');
  params.set('tn', note);
  params.set('tr', reference);
  params.set('mode', '02');

  return {
    provider: 'upi_qr',
    reference,
    bookingId: input.bookingId,
    amountPaise: input.amountPaise,
    currency: 'INR',
    payeeVpa: input.merchant.vpa,
    payeeName: input.merchant.payeeName.trim(),
    upiUri: `upi://pay?${params.toString()}`,
    createdAt: (input.now || new Date()).toISOString(),
  };
}

export interface DynamicUpiQrResult {
  paymentId: string;
  reference: string;
  amountPaise: number;
  currency: 'INR';
  upiUri: string;
  payeeName: string;
  expiresAt: string | null;
  status: 'pending_manual_verification';
  totalAmountPaise?: number;
  balancePaise?: number;
  advancePercent?: number;
}

export interface CreateDynamicUpiQrInput {
  bookingId: string;
  lookupToken?: string | null;
  userId?: string | null;
  client?: SupabaseClient;
  advance?: boolean;
}

function hashLookupToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function lookupTokenMatches(token: string, storedHash: string | null | undefined): boolean {
  if (!token || !storedHash) return false;
  if (!/^[a-f0-9]{64}$/i.test(storedHash)) return false;
  const provided = hashLookupToken(token);
  try {
    return timingSafeEqual(Buffer.from(provided, 'hex'), Buffer.from(storedHash, 'hex'));
  } catch {
    return false;
  }
}

export function upiQrPaymentsEnabled(): boolean {
  return process.env.PAYMENT_MODE !== 'disabled';
}

function mapRpcError(message: string | null | undefined): UpiQrError {
  const text = (message || '').toLowerCase();
  if (text.includes('booking_not_found')) {
    return new UpiQrError('BOOKING_NOT_FOUND', 'Booking not found.', 404);
  }
  if (text.includes('booking_not_pending')) {
    return new UpiQrError('BOOKING_NOT_PENDING', 'This booking is not awaiting online payment.', 409);
  }
  if (
    text.includes('merchant_not_configured') ||
    text.includes('merchant_not_active') ||
    text.includes('merchant_not_found')
  ) {
    return new UpiQrError(
      'UPI_MERCHANT_NOT_CONFIGURED',
      'This venue has no active UPI merchant account. Pay at venue or use another method.',
      409
    );
  }
  if (text.includes('service_role_required')) {
    return new UpiQrError('NOT_CONFIGURED', 'Server payment configuration is incomplete.', 501);
  }
  return new UpiQrError('UPI_QR_FAILED', 'Could not create a UPI QR. Try again.', 502);
}

export async function createDynamicUpiQr(
  input: CreateDynamicUpiQrInput
): Promise<DynamicUpiQrResult> {
  if (!upiQrPaymentsEnabled()) {
    throw new UpiQrError('NOT_CONFIGURED', 'Online payments are not enabled.', 501);
  }
  if (!BOOKING_ID_PATTERN.test(input.bookingId)) {
    throw new UpiQrError('INVALID_REQUEST', 'Invalid booking id.', 400);
  }

  const client = input.client || supabaseAdminClient();
  const { data: booking, error: bookingError } = await client
    .from('bookings')
    .select('id, venue_id, status, total_amount_paise, lookup_token_hash, user_id')
    .eq('id', input.bookingId)
    .maybeSingle();

  if (bookingError) {
    throw new UpiQrError('UPI_QR_FAILED', 'Could not load the booking.', 502);
  }
  if (!booking) {
    throw new UpiQrError('BOOKING_NOT_FOUND', 'Booking not found.', 404);
  }

  const tokenAuthorized =
    typeof input.lookupToken === 'string' &&
    lookupTokenMatches(input.lookupToken, (booking as any).lookup_token_hash);
  const userAuthorized = Boolean(
    input.userId && (booking as any).user_id && input.userId === (booking as any).user_id
  );
  if (!tokenAuthorized && !userAuthorized) {
    throw new UpiQrError('NOT_AUTHORIZED', 'You are not authorized for this booking.', 403);
  }
  if (!input.advance && (booking as any).status !== 'pending_payment') {
    throw new UpiQrError('BOOKING_NOT_PENDING', 'This booking is not awaiting online payment.', 409);
  }
  if (
    input.advance &&
    !['pending_payment', 'confirmed', 'checked_in'].includes(String((booking as any).status))
  ) {
    throw new UpiQrError('BOOKING_NOT_PENDING', 'This booking can no longer accept an advance.', 409);
  }

  const { data, error } = input.advance
    ? await client.rpc('create_upi_qr_advance_payment', {
        p_booking_id: input.bookingId,
        p_expires_at: null,
      })
    : await client.rpc('create_upi_qr_payment', {
        p_booking_id: input.bookingId,
        p_expires_at: null,
      });
  if (error) throw mapRpcError(error.message);

  const row = (data || {}) as Record<string, any>;
  const amountPaise = Number(row.amount_paise);
  const reference = String(row.reference || '');
  const vpa = String(row.upi_vpa || '');
  const payeeName = String(row.payee_name || '').trim();

  const intent = buildUpiQrIntent({
    bookingId: input.bookingId,
    amountPaise,
    merchant: { vpa, payeeName: payeeName || 'BookTurfly venue' },
    reference,
  });

  return {
    paymentId: String(row.payment_id || ''),
    reference: intent.reference,
    amountPaise: intent.amountPaise,
    currency: 'INR',
    upiUri: intent.upiUri,
    payeeName: intent.payeeName,
    expiresAt: row.expires_at ? String(row.expires_at) : null,
    status: 'pending_manual_verification',
    totalAmountPaise: row.total_amount_paise ? Number(row.total_amount_paise) : undefined,
    balancePaise:
      row.balance_paise === undefined || row.balance_paise === null
        ? undefined
        : Number(row.balance_paise),
    advancePercent:
      row.advance_percent === undefined || row.advance_percent === null
        ? undefined
        : Number(row.advance_percent),
  };
}

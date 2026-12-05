'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { isValidIsoDate } from '@/lib/cash/date';
import { formatInr, normalizeIdempotencyKey, parseRupeesToPaise, toPaise } from '@/lib/cash/money';
import type {
  BookingPaymentSummary,
  CashActionResult,
  VenueOperationsSummary,
} from '@/lib/cash/types';

const uuid = z.string().uuid();
const amountText = z.string().trim().min(1).max(24);
const noteText = z.string().trim().max(500);
const businessDate = z.string().refine(isValidIsoDate, 'Invalid business date');
const optionalBusinessDate = z
  .string()
  .trim()
  .max(10)
  .refine((value) => value === '' || isValidIsoDate(value), 'Invalid business date');

function readString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === 'string' ? value : '';
}

function isConfirmed(formData: FormData): boolean {
  return formData.get('confirm') === 'on';
}

function isMissingFunction(message: string | undefined): boolean {
  const text = (message || '').toLowerCase();
  return (
    text.includes('could not find the function') ||
    text.includes('schema cache') ||
    (text.includes('does not exist') && text.includes('function'))
  );
}

/**
 * Map database errors to truthful, actionable copy. Unknown errors stay
 * generic so internal details are never surfaced as UI guidance.
 */
function mapCashError(message: string | undefined): string {
  const text = (message || '').toLowerCase();

  if (isMissingFunction(message)) {
    return 'The owner operations database migration is not applied to this environment. Finance actions are unavailable until it is applied.';
  }
  if (text.includes('not_authenticated')) return 'Your session expired. Sign in again and retry.';
  if (text.includes('cannot_decide_own_handover')) {
    return 'You cannot approve or reject a cash handover you requested. Ask another owner or manager.';
  }
  if (text.includes('handover_already_decided')) return 'This cash handover was already approved or rejected.';
  if (text.includes('handover_not_found')) return 'That cash handover reference was not found. Check the reference and retry.';
  if (text.includes('idempotency_conflict')) {
    return 'This retry no longer matches the earlier collection. Refresh the page and record the collection again.';
  }
  if (text.includes('amount_exceeds_outstanding')) {
    return 'The amount is higher than the remaining booking balance. Refresh and enter a smaller amount.';
  }
  if (text.includes('booking_already_paid')) return 'This booking is already fully paid.';
  if (text.includes('invalid_booking_state')) return 'This booking is not in a state where a collection can be recorded.';
  if (text.includes('booking_not_found')) return 'That booking no longer exists.';
  if (text.includes('closing_already_approved')) return 'This closing is already approved and cannot be changed.';
  if (text.includes('closing_not_submitted')) return 'Submit the day closing before approving it.';
  if (text.includes('closing_not_found')) return 'That daily closing was not found. Refresh and retry.';
  if (text.includes('future_date')) return 'You cannot close or inspect a future business date.';
  if (text.includes('invalid_target')) return 'Choose a different owner or manager to receive the cash.';
  if (text.includes('owner_required')) return 'Only the venue owner can perform this finance action.';
  if (text.includes('invalid_amount')) return 'Enter a valid positive amount in rupees.';
  if (text.includes('invalid_method')) return 'Choose cash, UPI, card or other.';
  if (text.includes('invalid_idempotency_key')) return 'The retry key was invalid. Reload the page and try again.';
  if (text.includes('invalid_shift_reference')) return 'Shift reference must be 60 characters or fewer.';
  if (text.includes('invalid_decision')) return 'Choose approve or reject.';
  if (text.includes('invalid_reference')) return 'Enter the bank/UPI UTR reference (6-64 letters or digits).';
  if (text.includes('duplicate_reference')) return 'That UTR was already used for another payment.';
  if (text.includes('payment_already_decided')) return 'This payment was already verified or rejected.';
  if (text.includes('not_upi_qr_payment')) return 'This is not a pending UPI QR payment.';
  if (text.includes('payment_not_found')) return 'That payment no longer exists.';
  if (text.includes('invalid_date')) return 'Choose a valid business date.';
  if (text.includes('permission_denied')) {
    return 'Your venue role does not include the permission required for this action. Ask the owner to update your permissions.';
  }
  if (text.includes('not_authorized')) return 'You are not authorized for this venue or action.';
  if (text.includes('venue_not_found')) return 'This venue no longer exists.';
  return 'The action could not be completed. Refresh and retry, or contact support if it repeats.';
}

function cashPath(venueId: string, params: Record<string, string>): string {
  const query = new URLSearchParams(params).toString();
  return `/owner/venues/${venueId}/cash${query ? `?${query}` : ''}`;
}

const collectionSchema = z.object({
  venue_id: uuid,
  booking_id: uuid,
  amount_rupees: amountText,
  method: z.enum(['cash', 'upi', 'card', 'other']),
  note: noteText.optional().default(''),
  idempotency_key: z.string().trim().max(128).optional().default(''),
  shift_reference: z.string().trim().max(60).optional().default(''),
});

/**
 * Record an offline collection against a booking.
 *
 * The page's amount limit is only a UX guard. This action re-reads the booking
 * and the server-computed outstanding balance, then the SQL RPC performs the
 * authoritative locked check. Idempotent retries replay safely.
 */
export async function recordCollection(
  _prev: CashActionResult | null,
  formData: FormData
): Promise<CashActionResult> {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in again to record a collection.' };

  const parsed = collectionSchema.safeParse({
    venue_id: readString(formData, 'venue_id'),
    booking_id: readString(formData, 'booking_id'),
    amount_rupees: readString(formData, 'amount_rupees'),
    method: readString(formData, 'method'),
    note: readString(formData, 'note'),
    idempotency_key: readString(formData, 'idempotency_key'),
    shift_reference: readString(formData, 'shift_reference'),
  });
  if (!parsed.success) {
    return { error: 'Enter a valid booking, amount, method and optional note.' };
  }

  const data = parsed.data;
  const amountPaise = parseRupeesToPaise(data.amount_rupees);
  if (amountPaise === null || amountPaise <= 0) {
    return { error: 'Enter a positive amount in rupees with up to 2 decimal places.' };
  }

  const rawKey = data.idempotency_key;
  const normalizedKey = normalizeIdempotencyKey(rawKey);
  if (rawKey.trim() !== '' && normalizedKey === null) {
    return { error: 'The retry key was invalid. Reload the page and try again.' };
  }

  const bookingResult = await supabase
    .from('bookings')
    .select('id, venue_id, public_code, status')
    .eq('id', data.booking_id)
    .maybeSingle();
  if (bookingResult.error) return { error: mapCashError(bookingResult.error.message) };

  const booking = bookingResult.data as
    | { id: string; venue_id: string; public_code: string; status: string }
    | null;
  if (!booking) return { error: 'That booking was not found or you no longer have access.' };
  if (booking.venue_id !== data.venue_id) {
    return { error: 'That booking belongs to a different venue.' };
  }
  if (!['confirmed', 'checked_in', 'completed'].includes(booking.status)) {
    return { error: 'This booking is not in a state where a collection can be recorded.' };
  }

  // Best-effort preflight for friendly copy; record_offline_collection() is the
  // authoritative, row-locked check and remains the source of truth.
  const balanceResult = await supabase.rpc('booking_payment_summary', {
    p_booking_id: data.booking_id,
  });
  if (!balanceResult.error && balanceResult.data) {
    const balance = balanceResult.data as unknown as BookingPaymentSummary;
    const outstanding = toPaise(balance.outstanding_paise);
    if (outstanding <= 0) {
      return { error: 'This booking is already fully paid. Refresh to see the latest balance.' };
    }
    if (amountPaise > outstanding) {
      return {
        error: `The amount is higher than the remaining balance of ${formatInr(outstanding, 2)}.`,
      };
    }
  }

  const { data: result, error } = await supabase.rpc('record_offline_collection', {
    p_booking_id: data.booking_id,
    p_amount_paise: amountPaise,
    p_method: data.method,
    p_note: data.note || null,
    p_idempotency_key: normalizedKey ?? randomUUID(),
    p_shift_reference: data.shift_reference || null,
  });
  if (error) return { error: mapCashError(error.message) };

  const row = (result ?? {}) as Record<string, unknown>;
  const duplicate = row.duplicate === true;

  revalidatePath(`/owner/venues/${data.venue_id}/payments`);
  revalidatePath(`/owner/venues/${data.venue_id}/cash`);

  const code = /^[A-Za-z0-9_-]{3,40}$/.test(booking.public_code)
    ? `&code=${encodeURIComponent(booking.public_code)}`
    : '';
  redirect(
    `/owner/venues/${data.venue_id}/payments?collection=${duplicate ? 'duplicate' : 'recorded'}${code}`
  );
}

const closeDaySchema = z.object({
  venue_id: uuid,
  business_date: businessDate,
  actual_cash_rupees: amountText,
  note: noteText.optional().default(''),
});

/** Submit/resubmit a daily closing. The database computes expected cash. */
export async function closeDay(
  _prev: CashActionResult | null,
  formData: FormData
): Promise<CashActionResult> {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in again to close the day.' };

  const parsed = closeDaySchema.safeParse({
    venue_id: readString(formData, 'venue_id'),
    business_date: readString(formData, 'business_date'),
    actual_cash_rupees: readString(formData, 'actual_cash_rupees'),
    note: readString(formData, 'note'),
  });
  if (!parsed.success) return { error: 'Enter a valid business date and counted cash amount.' };
  if (!isConfirmed(formData)) {
    return { error: 'Tick the confirmation box after counting the physical cash.' };
  }

  const data = parsed.data;
  const actualPaise = parseRupeesToPaise(data.actual_cash_rupees);
  if (actualPaise === null) {
    return { error: 'Counted cash must be zero or a positive rupee amount with up to 2 decimals.' };
  }

  const { error } = await supabase.rpc('close_day', {
    p_venue_id: data.venue_id,
    p_date: data.business_date,
    p_actual_cash_paise: actualPaise,
    p_note: data.note || null,
  });
  if (error) return { error: mapCashError(error.message) };

  revalidatePath(`/owner/venues/${data.venue_id}/cash`);
  revalidatePath(`/owner/venues/${data.venue_id}/payments`);
  redirect(cashPath(data.venue_id, { date: data.business_date, closed: '1' }));
}

const approveClosingSchema = z.object({
  venue_id: uuid,
  business_date: businessDate,
  closing_id: uuid,
});

/** Owner/manager approval. The RPC re-checks role, permission and state. */
export async function approveClosing(
  _prev: CashActionResult | null,
  formData: FormData
): Promise<CashActionResult> {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in again to approve the closing.' };

  const parsed = approveClosingSchema.safeParse({
    venue_id: readString(formData, 'venue_id'),
    business_date: readString(formData, 'business_date'),
    closing_id: readString(formData, 'closing_id'),
  });
  if (!parsed.success) return { error: 'This closing reference is invalid. Refresh and retry.' };
  if (!isConfirmed(formData)) {
    return { error: 'Tick the confirmation box to approve this immutable closing.' };
  }

  const data = parsed.data;
  const summaryResult = await supabase.rpc('venue_operations_summary', {
    p_venue_id: data.venue_id,
    p_date: data.business_date,
  });
  if (summaryResult.error) return { error: mapCashError(summaryResult.error.message) };

  const summary = summaryResult.data as unknown as VenueOperationsSummary | null;
  const closing = summary?.closing;
  if (!closing || closing.id !== data.closing_id) {
    return { error: 'That closing does not match this venue and business date. Refresh and retry.' };
  }
  if (closing.status === 'approved') {
    return { error: 'This closing is already approved and cannot be changed.' };
  }
  if (closing.status !== 'submitted') {
    return { error: 'Submit the day closing before approving it.' };
  }

  const { error } = await supabase.rpc('approve_daily_closing', {
    p_closing_id: data.closing_id,
  });
  if (error) return { error: mapCashError(error.message) };

  revalidatePath(`/owner/venues/${data.venue_id}/cash`);
  revalidatePath(`/owner/venues/${data.venue_id}/payments`);
  redirect(cashPath(data.venue_id, { date: data.business_date, approved: '1' }));
}

export interface CollectBookingResult {
  ok?: boolean;
  error?: string;
  duplicate?: boolean;
  public_code?: string;
  collected_paise?: number;
}

async function requireCollectionAccess(
  supabase: Awaited<ReturnType<typeof supabaseServerActionClient>>,
  venueId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { ok: false, error: 'Sign in again to record a collection.' };

  const [markRes, manageRes] = await Promise.all([
    supabase.rpc('has_venue_permission', { p_venue_id: venueId, p_permission: 'mark_collected' }),
    supabase.rpc('has_venue_permission', { p_venue_id: venueId, p_permission: 'manage_bookings' }),
  ]);
  if (markRes.error || manageRes.error) {
    return { ok: false, error: 'The server could not verify your venue permission. Refresh and retry.' };
  }
  if (markRes.data !== true && manageRes.data !== true) {
    return { ok: false, error: 'Your role needs Mark collected or Manage bookings to record a collection.' };
  }
  return { ok: true };
}

export async function collectBookingBalance(
  _prev: CollectBookingResult | null,
  formData: FormData
): Promise<CollectBookingResult> {
  const supabase = await supabaseServerActionClient();
  const parsed = collectionSchema.safeParse({
    venue_id: readString(formData, 'venue_id'),
    booking_id: readString(formData, 'booking_id'),
    amount_rupees: readString(formData, 'amount_rupees'),
    method: readString(formData, 'method'),
    note: readString(formData, 'note'),
    idempotency_key: readString(formData, 'idempotency_key'),
    shift_reference: readString(formData, 'shift_reference'),
  });
  if (!parsed.success) return { error: 'Enter a valid amount, method and optional note.' };

  const data = parsed.data;
  const amountPaise = parseRupeesToPaise(data.amount_rupees);
  if (amountPaise === null || amountPaise <= 0) {
    return { error: 'Enter a positive amount in rupees with up to 2 decimal places.' };
  }

  const rawKey = data.idempotency_key;
  const normalizedKey = normalizeIdempotencyKey(rawKey);
  if (rawKey.trim() !== '' && normalizedKey === null) {
    return { error: 'The retry key was invalid. Reload the page and try again.' };
  }

  const access = await requireCollectionAccess(supabase, data.venue_id);
  if (!access.ok) return { error: access.error };

  const bookingResult = await supabase
    .from('bookings')
    .select('id, venue_id, public_code, status')
    .eq('id', data.booking_id)
    .maybeSingle();
  if (bookingResult.error) return { error: mapCashError(bookingResult.error.message) };

  const booking = bookingResult.data as
    | { id: string; venue_id: string; public_code: string; status: string }
    | null;
  if (!booking) return { error: 'That booking was not found or you no longer have access.' };
  if (booking.venue_id !== data.venue_id) return { error: 'That booking belongs to a different venue.' };
  if (!['confirmed', 'checked_in', 'completed'].includes(booking.status)) {
    return { error: 'This booking is not in a state where a collection can be recorded.' };
  }

  const balanceResult = await supabase.rpc('booking_payment_summary', {
    p_booking_id: data.booking_id,
  });
  if (!balanceResult.error && balanceResult.data) {
    const balance = balanceResult.data as unknown as BookingPaymentSummary;
    const outstanding = toPaise(balance.outstanding_paise);
    if (outstanding <= 0) return { error: 'This booking is already fully paid. Refresh to see the latest balance.' };
    if (amountPaise > outstanding) {
      return { error: `The amount is higher than the remaining balance of ${formatInr(outstanding, 2)}.` };
    }
  }

  const { data: result, error } = await supabase.rpc('record_offline_collection', {
    p_booking_id: data.booking_id,
    p_amount_paise: amountPaise,
    p_method: data.method,
    p_note: data.note || null,
    p_idempotency_key: normalizedKey ?? randomUUID(),
    p_shift_reference: data.shift_reference || null,
  });
  if (error) return { error: mapCashError(error.message) };

  const row = (result ?? {}) as Record<string, unknown>;
  const duplicate = row.duplicate === true;

  revalidatePath(`/owner/venues/${data.venue_id}/bookings`);
  revalidatePath(`/owner/venues/${data.venue_id}/payments`);
  revalidatePath(`/owner/venues/${data.venue_id}/cash`);
  revalidatePath('/owner/dashboard');

  return {
    ok: true,
    duplicate,
    public_code: booking.public_code,
    collected_paise: amountPaise,
  };
}

export interface UpiVerificationResult {
  ok?: boolean;
  error?: string;
  duplicate?: boolean;
  booking_id?: string | null;
  balance_paise?: number | null;
}

const upiVerificationSchema = z.object({
  venue_id: uuid,
  payment_id: uuid,
  reference: z.string().trim().regex(/^[A-Za-z0-9]{6,64}$/),
  note: z.string().trim().max(280).optional().default(''),
});

export async function approveUpiPayment(
  _prev: UpiVerificationResult | null,
  formData: FormData
): Promise<UpiVerificationResult> {
  const supabase = await supabaseServerActionClient();
  const parsed = upiVerificationSchema.safeParse({
    venue_id: readString(formData, 'venue_id'),
    payment_id: readString(formData, 'payment_id'),
    reference: readString(formData, 'reference'),
    note: readString(formData, 'note'),
  });
  if (!parsed.success) {
    return { error: 'Enter the bank/UPI UTR reference (6-64 letters or digits).' };
  }

  const access = await requireCollectionAccess(supabase, parsed.data.venue_id);
  if (!access.ok) return { error: access.error };

  const paymentRes = await supabase
    .from('payments')
    .select('id, provider, status, verification_status, booking_id, bookings!inner(venue_id)')
    .eq('id', parsed.data.payment_id)
    .maybeSingle();
  if (paymentRes.error) return { error: mapCashError(paymentRes.error.message) };
  const payment = paymentRes.data as Record<string, any> | null;
  if (!payment) return { error: 'That payment was not found.' };
  const booking = Array.isArray(payment.bookings) ? payment.bookings[0] : payment.bookings;
  if (booking?.venue_id !== parsed.data.venue_id) {
    return { error: 'That payment belongs to a different venue.' };
  }

  const { data, error } = await supabase.rpc('verify_upi_payment_manually', {
    p_payment_id: parsed.data.payment_id,
    p_reference: parsed.data.reference,
    p_note: parsed.data.note || null,
  });
  if (error) return { error: mapCashError(error.message) };

  const row = (data || {}) as Record<string, unknown>;
  revalidatePath(`/owner/venues/${parsed.data.venue_id}/payments`);
  revalidatePath(`/owner/venues/${parsed.data.venue_id}/payments/upi-queue`);
  revalidatePath('/owner/dashboard');

  return {
    ok: true,
    duplicate: row.duplicate === true,
    booking_id: typeof row.booking_id === 'string' ? row.booking_id : null,
    balance_paise:
      row.balance_paise === undefined || row.balance_paise === null
        ? null
        : Number(row.balance_paise),
  };
}

const requestHandoverSchema = z.object({
  venue_id: uuid,
  business_date: optionalBusinessDate,
  amount_rupees: amountText,
  to_user: uuid,
  note: noteText.optional().default(''),
});

/** Request an internal cash handover to a different owner/manager. */
export async function requestCashHandover(
  _prev: CashActionResult | null,
  formData: FormData
): Promise<CashActionResult> {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in again to request a handover.' };

  const parsed = requestHandoverSchema.safeParse({
    venue_id: readString(formData, 'venue_id'),
    business_date: readString(formData, 'business_date'),
    amount_rupees: readString(formData, 'amount_rupees'),
    to_user: readString(formData, 'to_user'),
    note: readString(formData, 'note'),
  });
  if (!parsed.success) return { error: 'Choose another owner or manager and enter a valid amount.' };

  const data = parsed.data;
  if (data.to_user === auth.user.id) {
    return { error: 'Choose a different owner or manager. You cannot hand cash to yourself.' };
  }

  const amountPaise = parseRupeesToPaise(data.amount_rupees);
  if (amountPaise === null || amountPaise <= 0) {
    return { error: 'Enter a positive cash amount in rupees with up to 2 decimals.' };
  }

  const { data: result, error } = await supabase.rpc('request_cash_handover', {
    p_venue_id: data.venue_id,
    p_amount_paise: amountPaise,
    p_to_user: data.to_user,
    p_note: data.note || null,
  });
  if (error) return { error: mapCashError(error.message) };

  const handoverId = String((result as Record<string, unknown> | null)?.handover_id ?? '');
  const reference = /^[0-9a-f-]{36}$/i.test(handoverId) ? handoverId : '';

  revalidatePath(`/owner/venues/${data.venue_id}/cash`);
  redirect(
    cashPath(data.venue_id, {
      ...(data.business_date ? { date: data.business_date } : {}),
      ...(reference ? { handover: reference, requester: auth.user.id } : { handover: 'requested' }),
    })
  );
}

const decideHandoverSchema = z.object({
  venue_id: uuid,
  business_date: optionalBusinessDate,
  handover_id: uuid,
  decision: z.enum(['approve', 'reject']),
  note: noteText.optional().default(''),
});

/** Owner/manager decision. The RPC rejects self-decisions and double decisions. */
export async function decideCashHandover(
  _prev: CashActionResult | null,
  formData: FormData
): Promise<CashActionResult> {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in again to decide the handover.' };

  const parsed = decideHandoverSchema.safeParse({
    venue_id: readString(formData, 'venue_id'),
    business_date: readString(formData, 'business_date'),
    handover_id: readString(formData, 'handover_id'),
    decision: readString(formData, 'decision'),
    note: readString(formData, 'note'),
  });
  if (!parsed.success) return { error: 'Enter a valid handover reference and choose approve or reject.' };
  if (!isConfirmed(formData)) {
    return { error: 'Tick the confirmation box to record this handover decision.' };
  }

  const data = parsed.data;
  if (data.decision === 'reject' && data.note.trim().length < 3) {
    return { error: 'Add a short reason when rejecting a cash handover.' };
  }

  const { data: result, error } = await supabase.rpc('decide_cash_handover', {
    p_handover_id: data.handover_id,
    p_approve: data.decision === 'approve',
    p_note: data.note || null,
  });
  if (error) return { error: mapCashError(error.message) };

  const returnedVenue = String((result as Record<string, unknown> | null)?.venue_id ?? '');
  const venueForRedirect = /^[0-9a-f-]{36}$/i.test(returnedVenue) ? returnedVenue : data.venue_id;

  revalidatePath(`/owner/venues/${venueForRedirect}/cash`);
  redirect(
    cashPath(venueForRedirect, {
      ...(data.business_date ? { date: data.business_date } : {}),
      handover_decision: data.decision === 'approve' ? 'approved' : 'rejected',
    })
  );
}

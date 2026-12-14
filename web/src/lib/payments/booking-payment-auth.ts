import 'server-only';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { supabaseAdminClient } from '@/lib/supabase/admin';

const TOKEN_RE = /^[A-Za-z0-9_-]{20,128}$/;

export interface AuthorizedBookingPaymentTarget {
  id: string;
  venueId: string;
  userId: string | null;
  status: string;
  paymentStatus: string;
  totalAmountPaise: number;
  venueName: string;
  paymentPolicy: string | null;
  advancePercent: number | null;
}

export type BookingPaymentAuthResult =
  | { ok: true; booking: AuthorizedBookingPaymentTarget }
  | { ok: false; status: number; error: string; code: string };

/**
 * Authorizes a booking-linked payment initiation request (Dynamic QR, Razorpay
 * Partner Checkout, or UPI Intent) using either:
 * 1) A valid booking opaque `lookupToken` matching `bookingId`, OR
 * 2) An authenticated Supabase session belonging to the booking's player or a
 *    member of the booking's venue.
 */
export async function authorizeBookingForPayment(input: {
  bookingId: string;
  lookupToken?: string | null;
}): Promise<BookingPaymentAuthResult> {
  const admin = supabaseAdminClient();
  const { data: row } = await admin
    .from('bookings')
    .select(
      'id, venue_id, user_id, total_amount_paise, status, payment_status, venues(name, payment_policy, advance_percent)'
    )
    .eq('id', input.bookingId)
    .maybeSingle();

  if (!row) {
    return { ok: false, status: 404, error: 'Booking not found.', code: 'booking_not_found' };
  }

  const rawToken = typeof input.lookupToken === 'string' ? input.lookupToken.trim() : '';
  let authorized = false;

  const supabase = await supabaseServerActionClient();

  if (rawToken && TOKEN_RE.test(rawToken)) {
    try {
      const { data: lookup } = await supabase.rpc('lookup_booking_secure', {
        p_lookup_token: rawToken,
      });
      const matched = (Array.isArray(lookup) ? lookup[0] : lookup) as { id?: string } | null;
      if (matched?.id === input.bookingId) {
        authorized = true;
      }
    } catch {
      authorized = false;
    }
  }

  if (!authorized) {
    const { data: auth } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
    const uid = auth?.user?.id ?? null;
    if (uid) {
      if (row.user_id && row.user_id === uid) {
        authorized = true;
      } else {
        const { data: member } = await supabase
          .from('venue_members')
          .select('role')
          .eq('venue_id', row.venue_id)
          .eq('user_id', uid)
          .maybeSingle();
        if (member) authorized = true;
      }
    }
  }

  if (!authorized) {
    return {
      ok: false,
      status: 403,
      error: 'You are not authorized to initiate payment for this booking.',
      code: 'forbidden',
    };
  }

  if (row.payment_status === 'paid') {
    return { ok: false, status: 409, error: 'Booking is already paid.', code: 'already_paid' };
  }

  if (row.status !== 'held' && row.status !== 'pending_payment') {
    return {
      ok: false,
      status: 409,
      error: 'This booking is no longer awaiting payment.',
      code: 'booking_not_payable',
    };
  }

  const venueMeta = Array.isArray(row.venues) ? row.venues[0] : row.venues;
  return {
    ok: true,
    booking: {
      id: String(row.id),
      venueId: String(row.venue_id),
      userId: row.user_id ? String(row.user_id) : null,
      status: String(row.status),
      paymentStatus: String(row.payment_status),
      totalAmountPaise: Number(row.total_amount_paise),
      venueName: (venueMeta as { name?: string | null } | null)?.name || 'BookTurfly Turf',
      paymentPolicy: (venueMeta as { payment_policy?: string | null } | null)?.payment_policy ?? null,
      advancePercent: (venueMeta as { advance_percent?: number | null } | null)?.advance_percent ?? null,
    },
  };
}

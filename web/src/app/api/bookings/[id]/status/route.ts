import { NextResponse } from 'next/server';
import { clientKey, rateLimitAsync } from '@/lib/ratelimit';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { pollVenueSlotPaymentStatus } from '@/lib/payments/merchant-gateways/router';
import {
  calculatePayableAmountPaise,
  pollRazorpayBookingPayment,
} from '@/lib/payments/razorpay-partner';
import { normalizeVenuePaymentPolicy } from '@/lib/booking/payment-policy';
import { resolveMapsHref } from '@/lib/maps';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const revalidate = 0;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN_RE = /^[A-Za-z0-9_-]{20,128}$/;
const NO_STORE = {
  'Cache-Control': 'no-store',
  Pragma: 'no-cache',
  'X-Content-Type-Options': 'nosniff',
} as const;

interface BookingRecord {
  id: string;
  public_code: string;
  user_id: string | null;
  venue_id: string;
  court_id: string;
  status: string;
  payment_status: string;
  payment_method: string | null;
  amount_paise: number;
  total_amount_paise: number;
  discount_paise: number | null;
  starts_at: string;
  ends_at: string;
  payment_expires_at: string | null;
  courts?: { name?: string | null } | { name?: string | null }[] | null;
  venues?:
    | {
        name?: string | null;
        slug?: string | null;
        timezone?: string | null;
        address?: string | null;
        locality?: string | null;
        city?: string | null;
        google_maps_url?: string | null;
        payment_policy?: string | null;
        advance_percent?: number | null;
      }
    | {
        name?: string | null;
        slug?: string | null;
        timezone?: string | null;
        address?: string | null;
        locality?: string | null;
        city?: string | null;
        google_maps_url?: string | null;
        payment_policy?: string | null;
        advance_percent?: number | null;
      }[]
    | null;
}

/**
 * Live booking status endpoint polled every 5s by `/checkout/[bookingId]` and
 * immediately on `visibilitychange` / `focus` when players return from GPay/PhonePe.
 *
 * Security: Caller MUST own the booking (`auth.user.id === booking.user_id`) OR
 * present the matching opaque `lookup_token`. Never leaks customer PII.
 *
 * Reliability: If the booking is still `held` or `pending_payment` and has an
 * active PhonePe/Paytm transaction, immediately queries the gateway Order Status API
 * so the booking confirms even if the S2S webhook is delayed.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const limited = await rateLimitAsync(clientKey(request, 'booking-id-status'), 120, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many status checks. Try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(limited.retryAfter), ...NO_STORE } }
    );
  }

  const { id } = await context.params;
  if (!id || !UUID_RE.test(id)) {
    return NextResponse.json({ error: 'Booking not found.' }, { status: 404, headers: NO_STORE });
  }

  if (!isServiceRoleConfigured()) {
    return NextResponse.json({ error: 'Server configuration incomplete.' }, { status: 503, headers: NO_STORE });
  }

  const token = (new URL(request.url).searchParams.get('token') || '').trim();
  const supabase = await supabaseServerReadClient();
  const { data: auth } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const authedUserId = auth?.user?.id ?? null;

  let tokenAuthorized = false;
  if (token && TOKEN_RE.test(token)) {
    try {
      const { data: lookupData } = await supabase.rpc('lookup_booking_secure', {
        p_lookup_token: token,
      });
      const lookupRow = (Array.isArray(lookupData) ? lookupData[0] : lookupData) as { id?: string } | null;
      if (lookupRow?.id === id) {
        tokenAuthorized = true;
      }
    } catch {
      tokenAuthorized = false;
    }
  }

  const admin = supabaseAdminClient();
  const { data: bookingRow } = await admin
    .from('bookings')
    .select(
      'id, public_code, user_id, venue_id, court_id, status, payment_status, payment_method, amount_paise, total_amount_paise, discount_paise, starts_at, ends_at, payment_expires_at, courts(name), venues(name, slug, timezone, address, locality, city, google_maps_url, payment_policy, advance_percent)'
    )
    .eq('id', id)
    .maybeSingle();

  const booking = bookingRow as BookingRecord | null;
  if (!booking) {
    return NextResponse.json({ error: 'Booking not found.' }, { status: 404, headers: NO_STORE });
  }

  const ownerAuthorized = Boolean(authedUserId && booking.user_id && authedUserId === booking.user_id);
  if (!ownerAuthorized && !tokenAuthorized) {
    return NextResponse.json({ error: 'Booking not found.' }, { status: 404, headers: NO_STORE });
  }

  let currentStatus = booking.status;
  let currentPaymentStatus = booking.payment_status;
  let currentPaymentMethod = booking.payment_method;
  let liveChecked = false;

  // Live gateway check when still held/pending_payment so returning from GPay/PhonePe
  // confirms immediately even if the S2S webhook hasn't arrived yet.
  if (currentStatus === 'held' || currentStatus === 'pending_payment') {
    try {
      const { data: pgTx } = await admin
        .from('venue_pg_transactions')
        .select('merchant_transaction_id')
        .eq('booking_id', booking.id)
        .in('status', ['created', 'pending'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      const merchantTxnId = (pgTx as { merchant_transaction_id?: string | null } | null)
        ?.merchant_transaction_id;

      if (merchantTxnId) {
        liveChecked = true;
        await pollVenueSlotPaymentStatus(merchantTxnId).catch(() => null);
      } else {
        const rzpCheck = await pollRazorpayBookingPayment(booking.id).catch(() => null);
        if (rzpCheck?.checked) {
          liveChecked = true;
        }
      }

      if (liveChecked) {
        const { data: refreshed } = await admin
          .from('bookings')
          .select('status, payment_status, payment_method')
          .eq('id', booking.id)
          .maybeSingle();

        if (refreshed) {
          currentStatus = String((refreshed as { status?: string }).status || currentStatus);
          currentPaymentStatus = String(
            (refreshed as { payment_status?: string }).payment_status || currentPaymentStatus
          );
          currentPaymentMethod =
            (refreshed as { payment_method?: string | null }).payment_method ?? currentPaymentMethod;
        }
      }
    } catch {
      // Non-fatal; return latest DB status
    }
  }

  const venue = Array.isArray(booking.venues) ? booking.venues[0] : booking.venues;
  const court = Array.isArray(booking.courts) ? booking.courts[0] : booking.courts;
  const totalAmountPaise = Number(booking.total_amount_paise ?? booking.amount_paise ?? 0);
  const payableOnlinePaise =
    totalAmountPaise >= 100
      ? calculatePayableAmountPaise(
          totalAmountPaise,
          normalizeVenuePaymentPolicy(venue?.payment_policy),
          venue?.advance_percent ?? null
        )
      : totalAmountPaise;
  const amountPaidPaise =
    currentPaymentStatus === 'paid' && currentPaymentMethod !== 'pay_at_venue'
      ? payableOnlinePaise
      : 0;
  const mapsUrl = resolveMapsHref({
    google_maps_url: venue?.google_maps_url,
    name: venue?.name,
    address: venue?.address,
    city: venue?.city,
  });

  return NextResponse.json(
    {
      ok: true,
      live_checked: liveChecked,
      booking: {
        id: booking.id,
        code: booking.public_code,
        status: currentStatus,
        payment_status: currentPaymentStatus,
        payment_method: currentPaymentMethod,
        amount_paise: Number.isFinite(totalAmountPaise) ? totalAmountPaise : 0,
        amount_paid_paise: amountPaidPaise,
        balance_paise: Math.max(totalAmountPaise - amountPaidPaise, 0),
        starts_at: booking.starts_at,
        ends_at: booking.ends_at,
        expires_at: booking.payment_expires_at,
        court_name: court?.name || '',
        venue_id: booking.venue_id,
        venue_name: venue?.name || '',
        venue_slug: venue?.slug || null,
        venue_timezone: venue?.timezone || 'Asia/Kolkata',
        address: venue?.address || '',
        locality: venue?.locality || '',
        city: venue?.city || '',
        maps_url: mapsUrl,
      },
    },
    { headers: NO_STORE }
  );
}

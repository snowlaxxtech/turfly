import { NextResponse } from 'next/server';
import { verifyWorkerRequest } from '@/lib/jobs/auth';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import {
  pollVenueSlotPaymentStatus,
  shouldPollPendingHold,
} from '@/lib/payments/merchant-gateways/router';
import { verifyAndSyncSubMerchantPayment } from '@/lib/payments/razorpay-partner';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const revalidate = 0;

/**
 * Automated 30-second fallback polling and hold-release worker for PhonePe & Paytm
 * Dynamic QR / UPI holds.
 *
 * 1. Polls PhonePe/Paytm Order Status API for any in-flight hold older than 2 minutes
 *    (or past `expires_at`) BEFORE releasing it, so delayed webhooks still confirm paid bookings.
 * 2. Automatically releases unpaid expired holds (`bookings.status = 'expired'`) and clears
 *    stale `booking_holds` rows so slots open up immediately for other teams.
 */
async function reconcilePendingGateways(request: Request) {
  const auth = verifyWorkerRequest(request.headers);
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.reason === 'not_configured' ? 'Worker secret not configured.' : 'Unauthorized' },
      { status: auth.reason === 'not_configured' ? 503 : 401 }
    );
  }

  if (!isServiceRoleConfigured()) {
    return NextResponse.json({ error: 'Server database configuration incomplete.' }, { status: 503 });
  }

  const admin = supabaseAdminClient();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const windowStart = new Date(nowMs - 60 * 60_000).toISOString();

  const { data: rows, error } = await admin
    .from('venue_pg_transactions')
    .select('merchant_transaction_id, provider, created_at, expires_at')
    .in('status', ['created', 'pending'])
    .gte('created_at', windowStart)
    .order('created_at', { ascending: true })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: 'Could not query pending transactions.' }, { status: 500 });
  }

  const items =
    (rows as
      | {
          merchant_transaction_id: string;
          provider: string;
          created_at: string;
          expires_at: string | null;
        }[]
      | null) || [];

  let checked = 0;
  let skippedFresh = 0;
  let captured = 0;
  let expiredReleased = 0;
  let failed = 0;

  for (const item of items) {
    const createdAtMs = Date.parse(item.created_at);
    const expiresAtMs = item.expires_at ? Date.parse(item.expires_at) : null;
    if (
      Number.isFinite(createdAtMs) &&
      !shouldPollPendingHold({
        createdAtMs,
        expiresAtMs: expiresAtMs !== null && Number.isFinite(expiresAtMs) ? expiresAtMs : null,
        nowMs,
      })
    ) {
      skippedFresh += 1;
      continue;
    }

    checked += 1;
    const res = await pollVenueSlotPaymentStatus(item.merchant_transaction_id).catch(() => null);
    if (res?.status === 'captured') {
      captured += 1;
    } else if (res?.status === 'expired') {
      expiredReleased += 1;
    } else if (res?.status === 'failed') {
      failed += 1;
      if (res.releasedBooking) expiredReleased += 1;
    }
  }

  // Also reconcile open Razorpay OAuth transactions via Fetch Payment / Order Payments API
  // fallback in case Razorpay webhooks were delayed or temporarily disabled.
  let razorpayChecked = 0;
  let razorpayCaptured = 0;
  try {
    const { data: rzpRows } = await admin
      .from('razorpay_upi_transactions')
      .select('venue_id, booking_id, razorpay_order_id, razorpay_payment_id, amount_paise, created_at, close_by')
      .in('status', ['created', 'authorized'])
      .gte('created_at', windowStart)
      .order('created_at', { ascending: true })
      .limit(30);

    for (const rzp of (rzpRows as Array<{
      venue_id: string;
      booking_id: string | null;
      razorpay_order_id: string | null;
      razorpay_payment_id: string | null;
      amount_paise: number;
      created_at: string;
      close_by: string | null;
    }> | null) || []) {
      const createdAtMs = Date.parse(rzp.created_at);
      const expiresAtMs = rzp.close_by ? Date.parse(rzp.close_by) : null;
      if (
        Number.isFinite(createdAtMs) &&
        !shouldPollPendingHold({
          createdAtMs,
          expiresAtMs: expiresAtMs !== null && Number.isFinite(expiresAtMs) ? expiresAtMs : null,
          nowMs,
        })
      ) {
        continue;
      }
      if (!rzp.razorpay_payment_id && !rzp.razorpay_order_id) continue;
      razorpayChecked += 1;
      const syncRes = await verifyAndSyncSubMerchantPayment({
        venueId: rzp.venue_id,
        bookingId: rzp.booking_id,
        orderId: rzp.razorpay_order_id,
        paymentId: rzp.razorpay_payment_id,
        expectedAmountPaise: rzp.amount_paise,
      }).catch(() => null);
      if (syncRes?.verified) razorpayCaptured += 1;
    }
  } catch {
    // Non-fatal Razorpay fallback sweep
  }

  // Sweep any expired pre-checkout slot holds so calendar availability stays fresh
  let staleHoldsCleared = 0;
  try {
    const { data: deletedHolds } = await admin
      .from('booking_holds')
      .delete()
      .lt('hold_expires_at', nowIso)
      .select('id');
    staleHoldsCleared = Array.isArray(deletedHolds) ? deletedHolds.length : 0;
  } catch {
    // Non-fatal cleanup
  }

  return NextResponse.json({
    ok: true,
    checked,
    skipped_fresh: skippedFresh,
    captured,
    expired_released: expiredReleased,
    failed,
    razorpay_checked: razorpayChecked,
    razorpay_captured: razorpayCaptured,
    stale_holds_cleared: staleHoldsCleared,
  });
}

export async function GET(request: Request) {
  return reconcilePendingGateways(request);
}

export async function POST(request: Request) {
  return reconcilePendingGateways(request);
}

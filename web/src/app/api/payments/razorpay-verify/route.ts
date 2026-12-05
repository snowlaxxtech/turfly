import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import {
  isSafeRazorpayId,
  RazorpayPartnerError,
  verifyAndSyncSubMerchantPayment,
} from '@/lib/payments/razorpay-partner';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const bodySchema = z.object({
  merchantId: z.string().uuid(),
  bookingId: z.string().uuid().optional(),
  razorpayOrderId: z.string().min(4).max(80),
  razorpayPaymentId: z.string().min(4).max(80).optional(),
});

/**
 * Server-authoritative post-Checkout verification endpoint.
 * NEVER trusts client-supplied status: queries Razorpay Fetch Payment API
 * (`GET /v1/payments/{id}`) or Order Payments API using the sub-merchant's
 * OAuth Bearer token and verifies amount, currency, order_id, and live capture.
 */
export async function POST(request: Request) {
  const limited = await rateLimitAsync(clientKey(request, 'rzp-verify'), 40, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many requests.' },
      { status: 429, headers: retryAfterHeaders(limited) }
    );
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid verification payload.' }, { status: 400 });
  }

  const { merchantId, bookingId, razorpayOrderId, razorpayPaymentId } = parsed.data;
  if (!isSafeRazorpayId(razorpayOrderId) || !razorpayOrderId.startsWith('order_')) {
    return NextResponse.json({ error: 'Invalid Razorpay order ID.' }, { status: 400 });
  }
  if (razorpayPaymentId && (!isSafeRazorpayId(razorpayPaymentId) || !razorpayPaymentId.startsWith('pay_'))) {
    return NextResponse.json({ error: 'Invalid Razorpay payment ID.' }, { status: 400 });
  }

  if (!isServiceRoleConfigured()) {
    return NextResponse.json({ error: 'Server payment configuration incomplete.' }, { status: 501 });
  }

  const admin = supabaseAdminClient();
  const { data: tx } = await admin
    .from('razorpay_upi_transactions')
    .select('venue_id, booking_id, amount_paise, status')
    .eq('razorpay_order_id', razorpayOrderId)
    .eq('venue_id', merchantId)
    .maybeSingle();

  if (!tx) {
    return NextResponse.json({ error: 'Order transaction not found.' }, { status: 404 });
  }

  const row = tx as {
    venue_id: string;
    booking_id: string | null;
    amount_paise: number;
    status: string;
  };

  if (row.status === 'captured') {
    return NextResponse.json({
      verified: true,
      status: 'captured',
      order_id: razorpayOrderId,
      payment_id: razorpayPaymentId || null,
    });
  }

  try {
    const result = await verifyAndSyncSubMerchantPayment({
      venueId: row.venue_id,
      bookingId: row.booking_id || bookingId || null,
      orderId: razorpayOrderId,
      paymentId: razorpayPaymentId || null,
      expectedAmountPaise: row.amount_paise,
    });

    return NextResponse.json({
      verified: result.verified,
      status: result.status,
      order_id: result.orderId,
      payment_id: result.paymentId,
      amount_paise: result.amountPaise,
    });
  } catch (err) {
    if (err instanceof RazorpayPartnerError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Could not verify Razorpay payment.' }, { status: 500 });
  }
}

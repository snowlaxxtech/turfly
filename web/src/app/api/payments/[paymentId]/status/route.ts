import { NextResponse } from 'next/server';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import {
  RazorpayPartnerError,
  verifyAndSyncSubMerchantPayment,
} from '@/lib/payments/razorpay-partner';
import { pollVenueSlotPaymentStatus } from '@/lib/payments/merchant-gateways/router';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(
  request: Request,
  context: { params: Promise<{ paymentId: string }> }
) {
  const limited = await rateLimitAsync(clientKey(request, 'payment-status'), 60, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429, headers: retryAfterHeaders(limited) });
  }

  const { paymentId } = await context.params;
  if (!paymentId || paymentId.length > 80 || !/^[A-Za-z0-9_-]+$/.test(paymentId)) {
    return NextResponse.json({ error: 'Invalid payment identifier.' }, { status: 400 });
  }

  if (!isServiceRoleConfigured()) {
    return NextResponse.json({ error: 'Server payment configuration incomplete.' }, { status: 501 });
  }

  // Strategy router: check PhonePe / Paytm direct UPI transactions first
  const directGatewayStatus = await pollVenueSlotPaymentStatus(paymentId);
  if (directGatewayStatus) {
    return NextResponse.json({
      provider: directGatewayStatus.provider,
      payment_id: directGatewayStatus.paymentId,
      order_id: directGatewayStatus.orderId,
      status: directGatewayStatus.status,
      amount_paise: directGatewayStatus.amountPaise,
      currency: directGatewayStatus.currency,
    });
  }

  const admin = supabaseAdminClient();
  const { data: tx } = await admin
    .from('razorpay_upi_transactions')
    .select('venue_id, booking_id, flow, razorpay_payment_id, razorpay_order_id, razorpay_qr_id, amount_paise, currency, status')
    .or(`razorpay_payment_id.eq.${paymentId},razorpay_qr_id.eq.${paymentId},razorpay_order_id.eq.${paymentId}`)
    .maybeSingle();

  if (!tx) {
    return NextResponse.json({ error: 'Payment not found.' }, { status: 404 });
  }

  // If terminal state is already known from webhook, return immediately.
  if (['captured', 'failed', 'closed', 'expired', 'refunded'].includes(tx.status)) {
    return NextResponse.json({
      provider: 'RAZORPAY',
      payment_id: tx.razorpay_payment_id || tx.razorpay_qr_id || tx.razorpay_order_id,
      order_id: tx.razorpay_order_id,
      status: tx.status,
      amount_paise: tx.amount_paise,
      currency: tx.currency,
    });
  }

  // Fallback Fetch Payment / Order Payments API via sub-merchant OAuth Bearer token.
  // Also confirms `bookings` row atomically when Razorpay reports `captured`.
  if (tx.razorpay_payment_id?.startsWith('pay_') || tx.razorpay_order_id?.startsWith('order_')) {
    try {
      const live = await verifyAndSyncSubMerchantPayment({
        venueId: tx.venue_id,
        bookingId: tx.booking_id,
        orderId: tx.razorpay_order_id,
        paymentId: tx.razorpay_payment_id,
        expectedAmountPaise: tx.amount_paise,
      });
      return NextResponse.json({
        provider: 'RAZORPAY',
        payment_id: live.paymentId || tx.razorpay_order_id,
        order_id: live.orderId || tx.razorpay_order_id,
        status: live.status,
        amount_paise: live.amountPaise ?? tx.amount_paise,
        currency: tx.currency,
      });
    } catch (err) {
      if (err instanceof RazorpayPartnerError) {
        return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
      }
    }
  }

  return NextResponse.json({
    provider: 'RAZORPAY',
    payment_id: tx.razorpay_payment_id || tx.razorpay_qr_id || tx.razorpay_order_id,
    order_id: tx.razorpay_order_id,
    status: tx.status,
    amount_paise: tx.amount_paise,
    currency: tx.currency,
  });
}

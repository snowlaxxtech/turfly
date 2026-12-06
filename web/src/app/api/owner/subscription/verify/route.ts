import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';
import { isSafeRazorpayId } from '@/lib/payments/razorpay-partner';
import {
  activateVenueSubscriptionFromRazorpay,
  fetchPlatformRazorpayPayment,
  getPlatformSubscriptionRazorpayConfig,
  PlatformSubscriptionError,
  resolveSubscriptionAmountPaise,
  verifyRazorpayCheckoutSignature,
} from '@/lib/payments/platform-subscription';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const bodySchema = z.object({
  venueId: z.string().uuid(),
  billingCycle: z.enum(['monthly', 'annual']).default('monthly'),
  planCode: z.enum(['starter', 'growth']).default('growth'),
  razorpay_order_id: z.string().min(4).max(80),
  razorpay_payment_id: z.string().min(4).max(80),
  razorpay_signature: z.string().min(16).max(200),
});

/**
 * Server-authoritative verification of a BookTurfly platform subscription
 * payment. Validates the Razorpay HMAC-SHA256 checkout signature AND queries
 * Razorpay's Fetch Payment API before activating the venue's subscription.
 */
export async function POST(request: Request) {
  const limited = await rateLimitAsync(clientKey(request, 'sub-verify'), 25, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many requests.' },
      { status: 429, headers: retryAfterHeaders(limited) }
    );
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid subscription verification payload.' }, { status: 400 });
  }

  const {
    venueId,
    billingCycle,
    planCode,
    razorpay_order_id: orderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: signature,
  } = parsed.data;

  if (!isSafeRazorpayId(orderId) || !orderId.startsWith('order_')) {
    return NextResponse.json({ error: 'Invalid Razorpay order ID.' }, { status: 400 });
  }
  if (!isSafeRazorpayId(paymentId) || !paymentId.startsWith('pay_')) {
    return NextResponse.json({ error: 'Invalid Razorpay payment ID.' }, { status: 400 });
  }

  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data: member } = await supabase
    .from('venue_members')
    .select('role')
    .eq('venue_id', venueId)
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (!member || member.role !== 'owner') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const cfg = getPlatformSubscriptionRazorpayConfig();
  if (!cfg.configured) {
    return NextResponse.json(
      { error: 'Platform subscription Razorpay keys are not configured.' },
      { status: 501 }
    );
  }

  const validSig = verifyRazorpayCheckoutSignature({
    orderId,
    paymentId,
    signature,
    keySecret: cfg.keySecret,
  });
  if (!validSig) {
    return NextResponse.json(
      { error: 'Invalid Razorpay payment signature.', code: 'INVALID_SIGNATURE' },
      { status: 401 }
    );
  }

  if (!isServiceRoleConfigured()) {
    return NextResponse.json({ error: 'Server database configuration incomplete.' }, { status: 501 });
  }

  try {
    const admin = supabaseAdminClient();
    const { data: planRow } = await admin
      .from('subscription_plans')
      .select('monthly_price_paise, annual_price_paise')
      .eq('code', planCode)
      .maybeSingle();

    const expectedAmountPaise = resolveSubscriptionAmountPaise(
      billingCycle,
      planRow as { monthly_price_paise?: number | null; annual_price_paise?: number | null } | null
    );

    const payment = await fetchPlatformRazorpayPayment({ paymentId });
    if (payment.orderId !== orderId) {
      return NextResponse.json(
        { error: 'Payment does not match this Razorpay order.', code: 'ORDER_MISMATCH' },
        { status: 400 }
      );
    }
    if (payment.currency !== 'INR' || payment.amountPaise !== expectedAmountPaise) {
      return NextResponse.json(
        { error: 'Payment amount does not match the plan price.', code: 'AMOUNT_MISMATCH' },
        { status: 400 }
      );
    }
    if (payment.status !== 'captured' && payment.status !== 'authorized') {
      return NextResponse.json(
        { error: `Payment is currently ${payment.status}. Please wait a moment and retry.`, code: 'PAYMENT_NOT_CAPTURED' },
        { status: 409 }
      );
    }

    const result = await activateVenueSubscriptionFromRazorpay({
      venueId,
      billingCycle,
      planCode,
      razorpayOrderId: orderId,
      razorpayPaymentId: paymentId,
      amountPaise: payment.amountPaise,
      actorUserId: auth.user.id,
      source: 'checkout_verify',
    });

    const reviewNotice =
      result.venueStatus === 'approved'
        ? 'Your BookTurfly subscription is active and your venue is live.'
        : result.venueStatus === 'pending_review'
          ? 'Payment confirmed and subscription activated. Your venue is currently under review and will be approved by the BookTurfly team shortly.'
          : 'Payment confirmed and subscription activated. Finish your venue details and submit for review so the BookTurfly team can approve and publish your page.';

    return NextResponse.json({
      ok: true,
      subscription_status: 'active',
      venue_status: result.venueStatus,
      current_period_end: result.periodEnd,
      review_notice: reviewNotice,
    });
  } catch (err) {
    if (err instanceof PlatformSubscriptionError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json(
      { error: 'Could not verify subscription payment.' },
      { status: 500 }
    );
  }
}

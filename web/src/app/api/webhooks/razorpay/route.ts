import { NextResponse } from 'next/server';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { verifyRazorpayHmacSignature } from '@/lib/payments/razorpay-crypto';
import {
  getRazorpayPartnerConfig,
  handleRazorpayAuthorizationRevoked,
  isSafeRazorpayId,
  syncRazorpayRefundState,
} from '@/lib/payments/razorpay-partner';
import {
  activateVenueSubscriptionFromRazorpay,
  getPlatformSubscriptionRazorpayConfig,
} from '@/lib/payments/platform-subscription';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const MAX_WEBHOOK_BYTES = 256 * 1024;

function buildSafeTxOrFilter(paymentId?: unknown, orderId?: unknown): string | null {
  const parts: string[] = [];
  if (isSafeRazorpayId(paymentId)) {
    parts.push(`razorpay_payment_id.eq.${paymentId}`);
  }
  if (isSafeRazorpayId(orderId)) {
    parts.push(`razorpay_order_id.eq.${orderId}`);
  }
  return parts.length > 0 ? parts.join(',') : null;
}

/**
 * Razorpay Technology Partner Application Webhook Receiver.
 *
 * Verifies X-Razorpay-Signature (HMAC-SHA256, timing-safe), deduplicates via
 * X-Razorpay-Event-Id in `razorpay_webhook_events`, and handles all 6 mandatory
 * Razorpay Partner OAuth events:
 *  - payment.authorized
 *  - payment.captured
 *  - payment.failed
 *  - refund.processed
 *  - refund.failed
 *  - account.app.authorization_revoked
 * plus QR (`qr_code.credited`, `qr_code.closed`) and Aggregator KYC lifecycle events.
 */
export async function POST(request: Request) {
  const partnerCfg = getRazorpayPartnerConfig();
  const platformCfg = getPlatformSubscriptionRazorpayConfig();
  const webhookSecrets = Array.from(
    new Set([partnerCfg.webhookSecret, platformCfg.webhookSecret].filter(Boolean))
  );
  if (webhookSecrets.length === 0) {
    return NextResponse.json({ error: 'Razorpay webhook secret is not configured.' }, { status: 501 });
  }

  const declaredLength = request.headers.get('content-length');
  if (declaredLength !== null) {
    const len = Number(declaredLength);
    if (!Number.isInteger(len) || len < 0 || len > MAX_WEBHOOK_BYTES) {
      return NextResponse.json({ error: 'Invalid or oversized webhook payload.' }, { status: 413 });
    }
  }

  const rawBody = await request.text();
  if (!rawBody || Buffer.byteLength(rawBody, 'utf8') > MAX_WEBHOOK_BYTES) {
    return NextResponse.json({ error: 'Invalid webhook body.' }, { status: 400 });
  }

  const signature = request.headers.get('x-razorpay-signature') || '';
  const signatureValid = webhookSecrets.some((secret) =>
    verifyRazorpayHmacSignature(rawBody, signature, secret)
  );
  if (!signatureValid) {
    return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401 });
  }

  let body: Record<string, any>;
  try {
    const parsed = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return NextResponse.json({ error: 'Webhook JSON must be an object.' }, { status: 400 });
    }
    body = parsed;
  } catch {
    return NextResponse.json({ error: 'Malformed JSON.' }, { status: 400 });
  }

  const eventType = typeof body.event === 'string' ? body.event : '';
  const accountId = typeof body.account_id === 'string' ? body.account_id : null;
  const paymentEntity = body.payload?.payment?.entity;
  const refundEntity = body.payload?.refund?.entity;
  const qrEntity = body.payload?.qr_code?.entity;
  const entityId =
    refundEntity?.id ||
    paymentEntity?.id ||
    qrEntity?.id ||
    accountId ||
    String(body.created_at || Date.now());
  const eventId =
    request.headers.get('x-razorpay-event-id') ||
    `${eventType}:${entityId}:${body.created_at || ''}`;

  if (!isServiceRoleConfigured()) {
    return NextResponse.json({ error: 'Server database configuration incomplete.' }, { status: 501 });
  }

  const admin = supabaseAdminClient();

  // Strict idempotency guard: primary key conflict means duplicate webhook delivery.
  const { error: idempError } = await admin.from('razorpay_webhook_events').insert({
    event_id: eventId.slice(0, 180),
    event_type: eventType,
    razorpay_account_id: accountId,
    entity_id: String(entityId).slice(0, 120),
  });

  if (idempError) {
    if (idempError.code === '23505') {
      return NextResponse.json({ ok: true, duplicate: true });
    }
    return NextResponse.json({ error: 'Could not record webhook event.' }, { status: 500 });
  }

  const now = new Date().toISOString();

  if (eventType === 'payment.authorized' && isSafeRazorpayId(paymentEntity?.id)) {
    const filter = buildSafeTxOrFilter(paymentEntity.id, paymentEntity.order_id);
    if (filter) {
      await admin
        .from('razorpay_upi_transactions')
        .update({ status: 'authorized', razorpay_payment_id: paymentEntity.id, updated_at: now })
        .or(filter)
        .in('status', ['created']);
    }
  } else if (eventType === 'payment.captured' && isSafeRazorpayId(paymentEntity?.id)) {
    // Platform subscription payments settled directly to BookTurfly's Razorpay account
    if (
      paymentEntity.notes?.kind === 'platform_subscription' &&
      typeof paymentEntity.notes?.venue_id === 'string' &&
      /^[0-9a-f-]{36}$/i.test(paymentEntity.notes.venue_id)
    ) {
      const cycle =
        paymentEntity.notes.billing_cycle === 'annual' ? 'annual' : 'monthly';
      const planCode =
        paymentEntity.notes.plan_code === 'starter' ? 'starter' : 'growth';
      try {
        await activateVenueSubscriptionFromRazorpay({
          venueId: paymentEntity.notes.venue_id,
          billingCycle: cycle,
          planCode,
          razorpayOrderId: String(paymentEntity.order_id || paymentEntity.id),
          razorpayPaymentId: paymentEntity.id,
          amountPaise: typeof paymentEntity.amount === 'number' ? paymentEntity.amount : 0,
          actorUserId:
            typeof paymentEntity.notes.user_id === 'string'
              ? paymentEntity.notes.user_id
              : null,
          source: 'webhook',
        });
      } catch {
        // Logged inside activateVenueSubscriptionFromRazorpay; return 500 so Razorpay retries
        return NextResponse.json({ error: 'Could not activate subscription.' }, { status: 500 });
      }
      return NextResponse.json({ ok: true, event: eventType, kind: 'platform_subscription' });
    }

    const filter = buildSafeTxOrFilter(paymentEntity.id, paymentEntity.order_id);
    let bookingId: string | null = null;
    if (filter) {
      const { data: tx } = await admin
        .from('razorpay_upi_transactions')
        .update({ status: 'captured', razorpay_payment_id: paymentEntity.id, updated_at: now })
        .or(filter)
        .select('booking_id')
        .maybeSingle();
      bookingId = (tx as { booking_id?: string | null } | null)?.booking_id ?? null;
    }

    // Fallback to notes.booking_id when order/payment was created with booking metadata
    if (!bookingId && typeof paymentEntity.notes?.booking_id === 'string') {
      bookingId = paymentEntity.notes.booking_id;
    }

    if (bookingId) {
      await admin
        .from('bookings')
        .update({
          status: 'confirmed',
          payment_status: 'paid',
          payment_method: 'upi',
          payment_transaction_id: paymentEntity.id,
          payment_expires_at: null,
          updated_at: now,
        })
        .eq('id', bookingId)
        .in('status', ['pending_payment', 'held', 'confirmed']);
    }
  } else if (eventType === 'payment.failed' && isSafeRazorpayId(paymentEntity?.id)) {
    const filter = buildSafeTxOrFilter(paymentEntity.id, paymentEntity.order_id);
    if (filter) {
      await admin
        .from('razorpay_upi_transactions')
        .update({ status: 'failed', razorpay_payment_id: paymentEntity.id, updated_at: now })
        .or(filter)
        .in('status', ['created', 'authorized']);
    }
  } else if (eventType === 'refund.processed' && isSafeRazorpayId(refundEntity?.id)) {
    await syncRazorpayRefundState({
      razorpayAccountId: accountId,
      refundId: refundEntity.id,
      paymentId: typeof refundEntity.payment_id === 'string' ? refundEntity.payment_id : paymentEntity?.id || null,
      amountPaise: typeof refundEntity.amount === 'number' ? refundEntity.amount : null,
      status: 'processed',
      speedProcessed: typeof refundEntity.speed_processed === 'string' ? refundEntity.speed_processed : null,
    });
  } else if (eventType === 'refund.failed' && isSafeRazorpayId(refundEntity?.id)) {
    const reason =
      typeof refundEntity.error_description === 'string'
        ? refundEntity.error_description
        : typeof refundEntity.notes?.failure_reason === 'string'
          ? refundEntity.notes.failure_reason
          : 'Refund failed at Razorpay';
    await syncRazorpayRefundState({
      razorpayAccountId: accountId,
      refundId: refundEntity.id,
      paymentId: typeof refundEntity.payment_id === 'string' ? refundEntity.payment_id : paymentEntity?.id || null,
      amountPaise: typeof refundEntity.amount === 'number' ? refundEntity.amount : null,
      status: 'failed',
      failureReason: reason.slice(0, 200),
    });
  } else if (eventType === 'qr_code.credited' && isSafeRazorpayId(qrEntity?.id)) {
    const { data: tx } = await admin
      .from('razorpay_upi_transactions')
      .update({
        status: 'captured',
        razorpay_payment_id: isSafeRazorpayId(paymentEntity?.id) ? paymentEntity.id : null,
        updated_at: now,
      })
      .eq('razorpay_qr_id', qrEntity.id)
      .select('booking_id')
      .maybeSingle();

    if (tx?.booking_id) {
      await admin
        .from('bookings')
        .update({
          status: 'confirmed',
          payment_status: 'paid',
          payment_method: 'upi',
          ...(isSafeRazorpayId(paymentEntity?.id)
            ? { payment_transaction_id: paymentEntity.id }
            : {}),
          payment_expires_at: null,
          updated_at: now,
        })
        .eq('id', tx.booking_id)
        .in('status', ['pending_payment', 'held', 'confirmed']);
    }
  } else if (eventType === 'qr_code.closed' && isSafeRazorpayId(qrEntity?.id)) {
    await admin
      .from('razorpay_upi_transactions')
      .update({ status: 'closed', updated_at: now })
      .eq('razorpay_qr_id', qrEntity.id)
      .eq('status', 'created');
  } else if (eventType === 'account.app.authorization_revoked' && accountId) {
    await handleRazorpayAuthorizationRevoked({ razorpayAccountId: accountId });
  } else if (
    (eventType === 'account.activated' || eventType === 'product.route.activated') &&
    accountId
  ) {
    await admin
      .from('razorpay_aggregator_accounts')
      .update({ onboarding_status: 'activated', kyc_requirements: [], updated_at: now })
      .eq('razorpay_account_id', accountId);
  } else if (
    (eventType === 'account.needs_clarification' || eventType === 'product.route.needs_clarification') &&
    accountId
  ) {
    await admin
      .from('razorpay_aggregator_accounts')
      .update({ onboarding_status: 'needs_clarification', updated_at: now })
      .eq('razorpay_account_id', accountId);
  } else if (
    (eventType === 'account.under_review' || eventType === 'product.route.under_review') &&
    accountId
  ) {
    await admin
      .from('razorpay_aggregator_accounts')
      .update({ onboarding_status: 'under_review', updated_at: now })
      .eq('razorpay_account_id', accountId);
  } else if (
    (eventType === 'account.suspended' || eventType === 'product.route.suspended') &&
    accountId
  ) {
    await admin
      .from('razorpay_aggregator_accounts')
      .update({ onboarding_status: 'suspended', updated_at: now })
      .eq('razorpay_account_id', accountId);
  }

  return NextResponse.json({ ok: true, event: eventType });
}

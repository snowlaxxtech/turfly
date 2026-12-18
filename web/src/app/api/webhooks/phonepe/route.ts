import { NextResponse } from 'next/server';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { verifyPhonePeV2WebhookAuth } from '@/lib/payments/merchant-gateways/crypto';
import { finalizeGatewayTransaction } from '@/lib/payments/merchant-gateways/router';
import { getPhonePePartnerConfig } from '@/lib/payments/merchant-gateways/types';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const MAX_WEBHOOK_BYTES = 256 * 1024;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Master PhonePe PG v2 Partner Webhook (`/api/webhooks/phonepe`)
 * Used when BookTurfly operates as a PhonePe PG Partner / TSP with a single
 * platform-level webhook URL configured in PhonePe Partner Dashboard.
 */
export async function POST(request: Request) {
  const declaredLength = request.headers.get('content-length');
  if (declaredLength !== null) {
    const len = Number(declaredLength);
    if (!Number.isInteger(len) || len < 0 || len > MAX_WEBHOOK_BYTES) {
      return NextResponse.json({ error: 'Oversized webhook payload.' }, { status: 413 });
    }
  }

  const rawBody = await request.text();
  if (!rawBody || Buffer.byteLength(rawBody, 'utf8') > MAX_WEBHOOK_BYTES) {
    return NextResponse.json({ error: 'Empty or invalid webhook body.' }, { status: 400 });
  }

  if (!isServiceRoleConfigured()) {
    return NextResponse.json({ error: 'Server payment configuration incomplete.' }, { status: 501 });
  }

  const partnerCfg = getPhonePePartnerConfig();
  if (!partnerCfg.webhookUsername || !partnerCfg.webhookPassword) {
    return NextResponse.json(
      { error: 'Platform PhonePe Partner webhook credentials are not configured.' },
      { status: 503 }
    );
  }

  const authHeader = request.headers.get('authorization') || '';
  if (!verifyPhonePeV2WebhookAuth(authHeader, partnerCfg.webhookUsername, partnerCfg.webhookPassword)) {
    return NextResponse.json({ error: 'Invalid PhonePe PG v2 Authorization signature.' }, { status: 401 });
  }

  let parsed: {
    event?: string;
    type?: string;
    payload?: {
      orderId?: string;
      merchantId?: string;
      merchantOrderId?: string;
      originalMerchantOrderId?: string;
      state?: string;
      amount?: number;
      metaInfo?: { udf1?: string };
      paymentDetails?: Array<{ transactionId?: string }>;
    };
  };
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Malformed webhook JSON.' }, { status: 400 });
  }

  const payload = parsed?.payload;
  if (!payload || typeof payload !== 'object') {
    return NextResponse.json({ error: 'Missing PhonePe v2 payload.' }, { status: 400 });
  }

  const merchantTxnId = (
    payload.merchantOrderId ||
    payload.originalMerchantOrderId ||
    ''
  ).trim();
  if (!merchantTxnId) {
    return NextResponse.json({ error: 'Missing merchantOrderId.' }, { status: 400 });
  }

  const admin = supabaseAdminClient();
  const { data: txRow } = await admin
    .from('venue_pg_transactions')
    .select('venue_id, amount_paise')
    .eq('merchant_transaction_id', merchantTxnId)
    .eq('provider', 'PHONEPE')
    .maybeSingle();

  const resolvedVenueId =
    (txRow as { venue_id?: string } | null)?.venue_id ||
    (UUID_RE.test(payload.metaInfo?.udf1 || '') ? payload.metaInfo!.udf1! : '');

  if (!resolvedVenueId) {
    return NextResponse.json({ error: 'Transaction not recognized.' }, { status: 404 });
  }

  if (
    payload.metaInfo?.udf1 &&
    UUID_RE.test(payload.metaInfo.udf1) &&
    payload.metaInfo.udf1 !== resolvedVenueId
  ) {
    return NextResponse.json({ error: 'Cross-tenant metadata mismatch.' }, { status: 403 });
  }

  const eventName = (parsed.event || parsed.type || '').trim().toLowerCase();
  const state = (payload.state || '').toUpperCase();
  const latestAttempt = Array.isArray(payload.paymentDetails) ? payload.paymentDetails[0] : undefined;
  const providerTxnId = latestAttempt?.transactionId || payload.orderId || null;
  const eventId = `partner_v2:${merchantTxnId}:${eventName || state || 'CALLBACK'}:${providerTxnId || ''}`.slice(0, 180);

  const { error: idempError } = await admin.from('venue_pg_webhook_events').insert({
    provider: 'PHONEPE',
    event_id: eventId,
    venue_id: resolvedVenueId,
    merchant_transaction_id: merchantTxnId.slice(0, 120),
    status: (eventName || state || 'UNKNOWN').slice(0, 60),
  });

  if (idempError) {
    if (idempError.code === '23505') {
      return NextResponse.json({ ok: true, duplicate: true });
    }
    return NextResponse.json({ error: 'Could not record webhook event.' }, { status: 500 });
  }

  if (eventName.startsWith('pg.refund.')) {
    return NextResponse.json({ ok: true, refundEvent: eventName });
  }

  const expectedAmount = (txRow as { amount_paise?: number } | null)?.amount_paise;
  if (
    state === 'COMPLETED' &&
    typeof expectedAmount === 'number' &&
    typeof payload.amount === 'number' &&
    payload.amount < expectedAmount
  ) {
    return NextResponse.json({ error: 'Paid amount is less than expected order amount.' }, { status: 400 });
  }

  if (state === 'COMPLETED' && (eventName === 'checkout.order.completed' || !eventName || eventName.includes('completed'))) {
    await finalizeGatewayTransaction({
      merchantTransactionId: merchantTxnId,
      provider: 'PHONEPE',
      status: 'captured',
      providerTransactionId: providerTxnId,
      rawCode: eventName || state,
    });
  } else if (state === 'EXPIRED') {
    await finalizeGatewayTransaction({
      merchantTransactionId: merchantTxnId,
      provider: 'PHONEPE',
      status: 'expired',
      providerTransactionId: providerTxnId,
      rawCode: eventName || state,
      releaseBooking: true,
    });
  } else if (state === 'FAILED' || eventName === 'checkout.order.failed') {
    await finalizeGatewayTransaction({
      merchantTransactionId: merchantTxnId,
      provider: 'PHONEPE',
      status: 'failed',
      providerTransactionId: providerTxnId,
      rawCode: eventName || state,
      releaseBooking: false,
    });
  }

  return NextResponse.json({ ok: true });
}

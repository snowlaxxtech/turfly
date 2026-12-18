import { NextResponse } from 'next/server';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import {
  verifyPhonePeCallbackChecksum,
  verifyPhonePeV2WebhookAuth,
} from '@/lib/payments/merchant-gateways/crypto';
import {
  finalizeGatewayTransaction,
  getVenueDecryptedGateway,
} from '@/lib/payments/merchant-gateways/router';
import { getPhonePePartnerConfig } from '@/lib/payments/merchant-gateways/types';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_WEBHOOK_BYTES = 256 * 1024;

interface PhonePeV2WebhookBody {
  event?: string;
  type?: string;
  payload?: {
    orderId?: string;
    merchantId?: string;
    merchantOrderId?: string;
    originalMerchantOrderId?: string;
    merchantRefundId?: string;
    state?: string;
    amount?: number;
    metaInfo?: {
      udf1?: string;
      udf2?: string;
      udf3?: string;
    };
    paymentDetails?: Array<{
      paymentMode?: string;
      transactionId?: string;
      amount?: number;
      state?: string;
    }>;
  };
  response?: string;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ venueId: string }> }
) {
  const { venueId } = await context.params;
  if (!venueId || !UUID_RE.test(venueId)) {
    return NextResponse.json({ error: 'Invalid venue identifier.' }, { status: 400 });
  }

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

  const creds = await getVenueDecryptedGateway(venueId, { ignoreVenueProvider: true });
  if (!creds || creds.provider !== 'PHONEPE') {
    return NextResponse.json({ error: 'PhonePe is not configured for this venue.' }, { status: 404 });
  }

  let parsed: PhonePeV2WebhookBody;
  try {
    const json = JSON.parse(rawBody);
    if (!json || typeof json !== 'object') {
      return NextResponse.json({ error: 'Malformed webhook JSON.' }, { status: 400 });
    }
    parsed = json as PhonePeV2WebhookBody;
  } catch {
    return NextResponse.json({ error: 'Malformed webhook JSON.' }, { status: 400 });
  }

  // =========================================================================
  // Path A: PhonePe Payment Gateway v2 S2S Webhook (`event` + `payload` JSON)
  // Authenticated via `Authorization: SHA256(username:password)` header
  // =========================================================================
  if (parsed.payload && typeof parsed.payload === 'object' && typeof parsed.response !== 'string') {
    const authHeader = request.headers.get('authorization') || '';
    const partnerCfg = getPhonePePartnerConfig();

    const venueAuthValid = verifyPhonePeV2WebhookAuth(
      authHeader,
      creds.webhookUsername,
      creds.webhookPassword
    );
    const partnerAuthValid = verifyPhonePeV2WebhookAuth(
      authHeader,
      partnerCfg.webhookUsername,
      partnerCfg.webhookPassword
    );

    if (!venueAuthValid && !partnerAuthValid) {
      return NextResponse.json(
        { error: 'Invalid PhonePe PG v2 Authorization signature.' },
        { status: 401 }
      );
    }

    const payload = parsed.payload;
    const udfVenueId = (payload.metaInfo?.udf1 || '').trim();
    if (udfVenueId && udfVenueId !== venueId) {
      return NextResponse.json({ error: 'Venue metadata mismatch.' }, { status: 403 });
    }

    if (
      creds.onboardingMode === 'partner_submerchant' &&
      creds.merchantId &&
      payload.merchantId &&
      payload.merchantId !== creds.merchantId
    ) {
      return NextResponse.json({ error: 'Sub-merchant ID mismatch.' }, { status: 403 });
    }

    const eventName = (parsed.event || parsed.type || '').trim().toLowerCase();
    const merchantTxnId = (
      payload.merchantOrderId ||
      payload.originalMerchantOrderId ||
      ''
    ).trim();
    if (!merchantTxnId) {
      return NextResponse.json({ error: 'Missing merchantOrderId in payload.' }, { status: 400 });
    }

    const admin = supabaseAdminClient();
    // Cross-check that this order belongs to `venueId`
    const { data: txOwnerRow } = await admin
      .from('venue_pg_transactions')
      .select('venue_id, amount_paise')
      .eq('merchant_transaction_id', merchantTxnId)
      .eq('provider', 'PHONEPE')
      .maybeSingle();

    if (txOwnerRow && (txOwnerRow as { venue_id?: string }).venue_id !== venueId) {
      return NextResponse.json({ error: 'Order does not belong to this venue.' }, { status: 403 });
    }

    const state = (payload.state || '').toUpperCase();
    const latestAttempt = Array.isArray(payload.paymentDetails) ? payload.paymentDetails[0] : undefined;
    const providerTxnId = latestAttempt?.transactionId || payload.orderId || null;
    const eventId = `v2:${merchantTxnId}:${eventName || state || 'CALLBACK'}:${providerTxnId || ''}`.slice(0, 180);

    const { error: idempError } = await admin.from('venue_pg_webhook_events').insert({
      provider: 'PHONEPE',
      event_id: eventId,
      venue_id: venueId,
      merchant_transaction_id: merchantTxnId.slice(0, 120),
      status: (eventName || state || 'UNKNOWN').slice(0, 60),
    });

    if (idempError) {
      if (idempError.code === '23505') {
        return NextResponse.json({ ok: true, duplicate: true });
      }
      return NextResponse.json({ error: 'Could not record webhook event.' }, { status: 500 });
    }

    // Ignore refund events on booking capture state
    if (eventName.startsWith('pg.refund.')) {
      return NextResponse.json({ ok: true, refundEvent: eventName });
    }

    const expectedAmount = (txOwnerRow as { amount_paise?: number } | null)?.amount_paise;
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
      // Mark this attempt failed without expiring the active booking hold so the
      // player can retry UPI Intent or switch to QR Code within their hold window.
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

  // =========================================================================
  // Path B: Legacy Base64 + `X-VERIFY` Checksum Callback Fallback
  // =========================================================================
  if (typeof parsed.response !== 'string') {
    return NextResponse.json({ error: 'Unrecognized PhonePe webhook payload.' }, { status: 400 });
  }

  const xVerify = request.headers.get('x-verify') || '';
  if (
    !verifyPhonePeCallbackChecksum(
      parsed.response,
      xVerify,
      creds.secretKey,
      creds.saltIndex
    )
  ) {
    return NextResponse.json({ error: 'Invalid PhonePe X-VERIFY checksum.' }, { status: 401 });
  }

  let decoded: {
    success?: boolean;
    code?: string;
    data?: {
      merchantId?: string;
      merchantTransactionId?: string;
      transactionId?: string;
      providerReferenceId?: string;
      amount?: number;
      state?: string;
    };
  };
  try {
    decoded = JSON.parse(Buffer.from(parsed.response, 'base64').toString('utf8'));
  } catch {
    return NextResponse.json({ error: 'Could not decode PhonePe callback payload.' }, { status: 400 });
  }

  const payloadData = decoded.data;
  if (payloadData?.merchantId && creds.merchantId && payloadData.merchantId !== creds.merchantId) {
    return NextResponse.json({ error: 'Merchant ID mismatch.' }, { status: 403 });
  }

  const merchantTxnId = payloadData?.merchantTransactionId || payloadData?.transactionId || '';
  if (!merchantTxnId) {
    return NextResponse.json({ error: 'Missing transaction identifier.' }, { status: 400 });
  }

  const code = (decoded.code || '').toUpperCase();
  const state = (payloadData?.state || '').toUpperCase();
  const providerTxnId = payloadData?.providerReferenceId || payloadData?.transactionId || null;
  const eventId = `${merchantTxnId}:${code || state || 'CALLBACK'}`.slice(0, 180);

  const admin = supabaseAdminClient();
  const { error: idempError } = await admin.from('venue_pg_webhook_events').insert({
    provider: 'PHONEPE',
    event_id: eventId,
    venue_id: venueId,
    merchant_transaction_id: merchantTxnId.slice(0, 120),
    status: (code || state || 'UNKNOWN').slice(0, 60),
  });

  if (idempError) {
    if (idempError.code === '23505') {
      return NextResponse.json({ ok: true, duplicate: true });
    }
    return NextResponse.json({ error: 'Could not record webhook event.' }, { status: 500 });
  }

  if (code === 'PAYMENT_SUCCESS' || state === 'COMPLETED') {
    await finalizeGatewayTransaction({
      merchantTransactionId: merchantTxnId,
      provider: 'PHONEPE',
      status: 'captured',
      providerTransactionId: providerTxnId,
      rawCode: code || state,
    });
  } else if (code === 'PAYMENT_EXPIRED' || state === 'EXPIRED') {
    await finalizeGatewayTransaction({
      merchantTransactionId: merchantTxnId,
      provider: 'PHONEPE',
      status: 'expired',
      providerTransactionId: providerTxnId,
      rawCode: code || state,
      releaseBooking: true,
    });
  } else if (code === 'PAYMENT_ERROR' || code === 'PAYMENT_DECLINED' || state === 'FAILED') {
    await finalizeGatewayTransaction({
      merchantTransactionId: merchantTxnId,
      provider: 'PHONEPE',
      status: 'failed',
      providerTransactionId: providerTxnId,
      rawCode: code || state,
      releaseBooking: false,
    });
  }

  return NextResponse.json({ ok: true });
}

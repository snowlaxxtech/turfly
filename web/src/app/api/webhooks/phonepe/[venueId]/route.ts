import { NextResponse } from 'next/server';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { verifyPhonePeCallbackChecksum } from '@/lib/payments/merchant-gateways/crypto';
import {
  finalizeGatewayTransaction,
  getVenueDecryptedGateway,
} from '@/lib/payments/merchant-gateways/router';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_WEBHOOK_BYTES = 256 * 1024;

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

  const creds = await getVenueDecryptedGateway(venueId);
  if (!creds || creds.provider !== 'PHONEPE') {
    return NextResponse.json({ error: 'PhonePe is not configured for this venue.' }, { status: 404 });
  }

  let envelope: { response?: string };
  try {
    const parsed = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== 'object' || typeof parsed.response !== 'string') {
      return NextResponse.json({ error: 'Missing PhonePe Base64 response field.' }, { status: 400 });
    }
    envelope = parsed as { response: string };
  } catch {
    return NextResponse.json({ error: 'Malformed webhook JSON.' }, { status: 400 });
  }

  const xVerify = request.headers.get('x-verify') || '';
  if (
    !verifyPhonePeCallbackChecksum(
      envelope.response!,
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
    decoded = JSON.parse(Buffer.from(envelope.response!, 'base64').toString('utf8'));
  } catch {
    return NextResponse.json({ error: 'Could not decode PhonePe callback payload.' }, { status: 400 });
  }

  const payloadData = decoded.data;
  if (payloadData?.merchantId && payloadData.merchantId !== creds.merchantId) {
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
      releaseBooking: true,
    });
  }

  return NextResponse.json({ ok: true });
}

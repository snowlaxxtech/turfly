import { NextResponse } from 'next/server';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import {
  serializePaytmFormParams,
  verifyPaytmSignature,
} from '@/lib/payments/merchant-gateways/crypto';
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
  if (!creds || creds.provider !== 'PAYTM') {
    return NextResponse.json({ error: 'Paytm is not configured for this venue.' }, { status: 404 });
  }

  const contentType = (request.headers.get('content-type') || '').toLowerCase();
  let mid = '';
  let orderId = '';
  let txnId: string | null = null;
  let statusStr = '';
  let respCode: string | null = null;
  let verified = false;

  if (contentType.includes('application/json')) {
    try {
      const parsed = JSON.parse(rawBody) as {
        body?: Record<string, unknown>;
        head?: { signature?: string };
      };
      const bodyObj = parsed.body && typeof parsed.body === 'object' ? parsed.body : null;
      const signature = typeof parsed.head?.signature === 'string' ? parsed.head.signature : '';
      if (!bodyObj || !signature) {
        return NextResponse.json({ error: 'Missing Paytm JSON body or signature.' }, { status: 400 });
      }
      verified = verifyPaytmSignature(JSON.stringify(bodyObj), creds.secretKey, signature);
      mid = String(bodyObj.mid || bodyObj.MID || '');
      orderId = String(bodyObj.orderId || bodyObj.ORDERID || '');
      txnId = bodyObj.txnId || bodyObj.TXNID ? String(bodyObj.txnId || bodyObj.TXNID) : null;
      const resultInfo = bodyObj.resultInfo as { resultStatus?: string; resultCode?: string } | undefined;
      statusStr = String(resultInfo?.resultStatus || bodyObj.status || bodyObj.STATUS || '').toUpperCase();
      respCode = resultInfo?.resultCode ? String(resultInfo.resultCode) : null;
    } catch {
      return NextResponse.json({ error: 'Malformed Paytm webhook JSON.' }, { status: 400 });
    }
  } else {
    // Standard Paytm application/x-www-form-urlencoded callback
    const formParams: Record<string, string> = {};
    const search = new URLSearchParams(rawBody);
    for (const [key, value] of search.entries()) {
      formParams[key] = value;
    }
    const checksum = formParams.CHECKSUMHASH || '';
    if (!checksum) {
      return NextResponse.json({ error: 'Missing Paytm CHECKSUMHASH.' }, { status: 400 });
    }
    const serialized = serializePaytmFormParams(formParams);
    verified = verifyPaytmSignature(serialized, creds.secretKey, checksum);
    mid = formParams.MID || '';
    orderId = formParams.ORDERID || '';
    txnId = formParams.TXNID || null;
    statusStr = (formParams.STATUS || '').toUpperCase();
    respCode = formParams.RESPCODE || null;
  }

  if (!verified) {
    return NextResponse.json({ error: 'Invalid Paytm checksum signature.' }, { status: 401 });
  }

  if (mid && mid !== creds.merchantId) {
    return NextResponse.json({ error: 'Paytm MID mismatch.' }, { status: 403 });
  }

  if (!orderId) {
    return NextResponse.json({ error: 'Missing Paytm ORDERID.' }, { status: 400 });
  }

  const eventId = `${orderId}:${statusStr || 'CALLBACK'}:${txnId || ''}`.slice(0, 180);
  const admin = supabaseAdminClient();
  const { error: idempError } = await admin.from('venue_pg_webhook_events').insert({
    provider: 'PAYTM',
    event_id: eventId,
    venue_id: venueId,
    merchant_transaction_id: orderId.slice(0, 120),
    status: (statusStr || 'UNKNOWN').slice(0, 60),
  });

  if (idempError) {
    if (idempError.code === '23505') {
      return NextResponse.json({ ok: true, duplicate: true });
    }
    return NextResponse.json({ error: 'Could not record webhook event.' }, { status: 500 });
  }

  if (statusStr === 'TXN_SUCCESS') {
    await finalizeGatewayTransaction({
      merchantTransactionId: orderId,
      provider: 'PAYTM',
      status: 'captured',
      providerTransactionId: txnId,
      rawCode: respCode || statusStr,
    });
  } else if (statusStr === 'TXN_FAILURE') {
    await finalizeGatewayTransaction({
      merchantTransactionId: orderId,
      provider: 'PAYTM',
      status: 'failed',
      providerTransactionId: txnId,
      rawCode: respCode || statusStr,
      releaseBooking: true,
    });
  }

  return NextResponse.json({ ok: true });
}

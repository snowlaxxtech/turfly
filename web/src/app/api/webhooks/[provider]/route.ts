import { NextResponse } from 'next/server';
import { supabaseAdminClient } from '@/lib/supabase/admin';
import { paymentProviderByName, PaymentProviderError } from '@/lib/payments/adapter';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_WEBHOOK_BYTES = 256 * 1024;

function jsonError(error: string, status: number, code?: string) {
  return NextResponse.json(code ? { error, code } : { error }, { status });
}

export async function POST(req: Request, ctx: { params: Promise<{ provider: string }> }) {
  const { provider } = await ctx.params;
  const adapter = paymentProviderByName(provider);
  if (!adapter.configured || !adapter.capabilities.webhooks) {
    return jsonError('Provider is not configured', 501, 'NOT_CONFIGURED');
  }

  const declaredLength = req.headers.get('content-length');
  if (declaredLength !== null) {
    const parsedLength = Number(declaredLength);
    if (!Number.isInteger(parsedLength) || parsedLength < 0) {
      return jsonError('Invalid content length', 400, 'INVALID_REQUEST');
    }
    if (parsedLength > MAX_WEBHOOK_BYTES) {
      return jsonError('Webhook body too large', 413, 'INVALID_REQUEST');
    }
  }

  const raw = await req.text();
  if (!raw) return jsonError('Empty webhook body', 400, 'INVALID_REQUEST');
  if (Buffer.byteLength(raw, 'utf8') > MAX_WEBHOOK_BYTES) {
    return jsonError('Webhook body too large', 413, 'INVALID_REQUEST');
  }

  let evt;
  try {
    evt = await adapter.verifyWebhook(raw, new Headers(req.headers));
  } catch (error) {
    if (error instanceof PaymentProviderError) {
      if (error.code === 'UNSUPPORTED_EVENT') {
        return NextResponse.json({ ok: true, ignored: true }, { status: 202 });
      }
      if (error.code === 'INVALID_REQUEST') {
        return jsonError(error.message, 400, error.code);
      }
      return jsonError(error.code === 'STALE_WEBHOOK' ? error.message : 'invalid_signature', 401, error.code);
    }
    return jsonError('invalid_signature', 401, 'INVALID_SIGNATURE');
  }

  if (!evt.eventId || evt.eventId.length > 200 || !evt.providerOrderId || evt.providerOrderId.length > 200) {
    return jsonError('Webhook is missing a valid event or order id', 400, 'INVALID_REQUEST');
  }
  if (evt.currency && evt.currency.toUpperCase() !== 'INR') {
    return jsonError('currency_mismatch', 400, 'CURRENCY_MISMATCH');
  }
  if (evt.amountPaise !== null && evt.amountPaise !== undefined) {
    if (!Number.isSafeInteger(evt.amountPaise) || evt.amountPaise <= 0) {
      return jsonError('invalid_amount', 400, 'AMOUNT_INVALID');
    }
  }
  if (evt.orderStatus === 'captured' && (evt.amountPaise === null || evt.amountPaise === undefined)) {
    return jsonError('amount_missing', 400, 'AMOUNT_MISSING');
  }

  let payload: Record<string, unknown>;
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return jsonError('Webhook body must be a JSON object', 400, 'INVALID_REQUEST');
    }
    payload = parsed as Record<string, unknown>;
  } catch {
    return jsonError('Invalid webhook JSON', 400, 'INVALID_REQUEST');
  }

  let admin;
  try {
    admin = supabaseAdminClient();
  } catch {
    return jsonError('Server payment configuration incomplete', 501, 'NOT_CONFIGURED');
  }

  const { data, error } = await admin.rpc('apply_payment_event', {
    p_provider: adapter.name,
    p_event_id: evt.eventId,
    p_provider_order_id: evt.providerOrderId,
    p_provider_payment_id: evt.providerPaymentId,
    p_outcome: evt.orderStatus,
    p_amount_paise: evt.amountPaise ?? null,
    p_currency: evt.currency ?? 'INR',
    p_payload: payload,
  });

  if (error) {
    const message = (error.message || '').toLowerCase();
    if (message.includes('amount_mismatch')) {
      return jsonError('amount_mismatch', 400, 'AMOUNT_MISMATCH');
    }
    if (message.includes('currency_mismatch')) {
      return jsonError('currency_mismatch', 400, 'CURRENCY_MISMATCH');
    }
    if (message.includes('invalid_outcome')) {
      return jsonError('invalid_outcome', 400, 'INVALID_REQUEST');
    }
    return jsonError('Could not apply the payment event', 500, 'APPLY_FAILED');
  }
  return NextResponse.json({ ok: true, result: data });
}

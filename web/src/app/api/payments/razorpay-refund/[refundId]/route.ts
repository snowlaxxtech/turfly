import { NextResponse } from 'next/server';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import {
  fetchSubMerchantRefund,
  isSafeRazorpayId,
  RazorpayPartnerError,
} from '@/lib/payments/razorpay-partner';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Fallback Fetch Refund API endpoint (`GET /v1/refunds/{id}`).
 * Syncs live refund status (`pending` / `processed` / `failed`) from Razorpay
 * using the venue's OAuth Bearer token in case webhooks are delayed or disabled.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ refundId: string }> }
) {
  const limited = await rateLimitAsync(clientKey(request, 'rzp-refund-status'), 30, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many requests.' },
      { status: 429, headers: retryAfterHeaders(limited) }
    );
  }

  const { refundId } = await context.params;
  if (!isSafeRazorpayId(refundId) || !refundId.startsWith('rfnd_')) {
    return NextResponse.json({ error: 'Invalid Razorpay refund ID.' }, { status: 400 });
  }

  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!isServiceRoleConfigured()) {
    return NextResponse.json({ error: 'Server payment configuration incomplete.' }, { status: 501 });
  }

  const admin = supabaseAdminClient();
  const { data: refundRow } = await admin
    .from('razorpay_refunds')
    .select('venue_id, razorpay_refund_id, razorpay_payment_id, amount_paise, status, speed_processed')
    .eq('razorpay_refund_id', refundId)
    .maybeSingle();

  if (!refundRow) {
    return NextResponse.json({ error: 'Refund not found.' }, { status: 404 });
  }

  const venueId = String((refundRow as { venue_id: string }).venue_id);
  const { data: member } = await supabase
    .from('venue_members')
    .select('role')
    .eq('venue_id', venueId)
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (!member) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const live = await fetchSubMerchantRefund({ venueId, refundId });
    return NextResponse.json({
      ok: true,
      refund_id: live.refundId,
      payment_id: live.paymentId,
      amount_paise: live.amountPaise,
      status: live.status,
      speed_processed: live.speedProcessed,
    });
  } catch (err) {
    if (err instanceof RazorpayPartnerError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Could not fetch refund status.' }, { status: 500 });
  }
}

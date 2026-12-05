import { NextResponse } from 'next/server';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { closeSubMerchantDynamicQr, RazorpayPartnerError } from '@/lib/payments/razorpay-partner';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(
  request: Request,
  context: { params: Promise<{ qrId: string }> }
) {
  const limited = await rateLimitAsync(clientKey(request, 'dynamic-qr-close'), 20, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429, headers: retryAfterHeaders(limited) });
  }

  const { qrId } = await context.params;
  if (!qrId || qrId.length > 80 || !/^[A-Za-z0-9_-]+$/.test(qrId)) {
    return NextResponse.json({ error: 'Invalid QR id.' }, { status: 400 });
  }

  if (!isServiceRoleConfigured()) {
    return NextResponse.json({ error: 'Server payment configuration incomplete.' }, { status: 501 });
  }

  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const admin = supabaseAdminClient();
  const { data: tx } = await admin
    .from('razorpay_upi_transactions')
    .select('venue_id, status')
    .eq('razorpay_qr_id', qrId)
    .maybeSingle();

  if (!tx) {
    return NextResponse.json({ error: 'QR code not found.' }, { status: 404 });
  }

  const { data: member } = await supabase
    .from('venue_members')
    .select('role')
    .eq('venue_id', tx.venue_id)
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (!member) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const result = await closeSubMerchantDynamicQr({ venueId: tx.venue_id, qrId });
    return NextResponse.json({ ok: true, id: result.id, status: result.status });
  } catch (err) {
    if (err instanceof RazorpayPartnerError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Could not close QR code.' }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import {
  createSubMerchantRefund,
  isSafeRazorpayId,
  RazorpayPartnerError,
} from '@/lib/payments/razorpay-partner';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const bodySchema = z.object({
  venueId: z.string().uuid(),
  paymentId: z.string().min(4).max(80),
  bookingId: z.string().uuid().optional(),
  amountPaise: z.number().int().min(100).max(10_000_000).optional(),
  speed: z.enum(['normal', 'optimum']).optional(),
  reason: z.string().trim().max(200).optional(),
});

/**
 * Initiates a full or partial refund directly on the sub-merchant's Razorpay
 * account via OAuth Bearer token (`POST /v1/payments/{id}/refund`).
 * Restricted to venue owner / manager with refund permission.
 */
export async function POST(request: Request) {
  const limited = await rateLimitAsync(clientKey(request, 'rzp-refund'), 15, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many refund requests.' },
      { status: 429, headers: retryAfterHeaders(limited) }
    );
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid refund request payload.' }, { status: 400 });
  }

  const { venueId, paymentId, bookingId, amountPaise, speed, reason } = parsed.data;
  if (!isSafeRazorpayId(paymentId) || !paymentId.startsWith('pay_')) {
    return NextResponse.json({ error: 'Valid Razorpay payment ID is required.' }, { status: 400 });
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

  if (!member || (member.role !== 'owner' && member.role !== 'manager')) {
    return NextResponse.json({ error: 'Only venue owners or managers can initiate refunds.' }, { status: 403 });
  }

  // Verify the payment belongs to this venue (prevents cross-tenant refund abuse)
  if (!isServiceRoleConfigured()) {
    return NextResponse.json({ error: 'Server payment configuration incomplete.' }, { status: 501 });
  }
  const admin = supabaseAdminClient();
  const { data: tx } = await admin
    .from('razorpay_upi_transactions')
    .select('venue_id, booking_id, amount_paise')
    .eq('razorpay_payment_id', paymentId)
    .eq('venue_id', venueId)
    .maybeSingle();

  if (!tx) {
    return NextResponse.json({ error: 'Payment not found for this venue.' }, { status: 404 });
  }

  const row = tx as { venue_id: string; booking_id: string | null; amount_paise: number };
  if (amountPaise !== undefined && amountPaise > row.amount_paise) {
    return NextResponse.json({ error: 'Refund amount exceeds captured payment.' }, { status: 400 });
  }

  try {
    const refund = await createSubMerchantRefund({
      venueId,
      paymentId,
      bookingId: row.booking_id || bookingId || null,
      amountPaise,
      speed,
      notes: reason ? { reason, initiated_by: auth.user.id } : { initiated_by: auth.user.id },
    });
    return NextResponse.json(
      {
        ok: true,
        refund_id: refund.refundId,
        payment_id: refund.paymentId,
        amount_paise: refund.amountPaise,
        status: refund.status,
        speed_processed: refund.speedProcessed,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof RazorpayPartnerError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Could not initiate Razorpay refund.' }, { status: 500 });
  }
}

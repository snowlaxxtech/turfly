import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import {
  calculatePayableAmountPaise,
  createSubMerchantUpiIntent,
  RazorpayPartnerError,
} from '@/lib/payments/razorpay-partner';
import { normalizeVenuePaymentPolicy } from '@/lib/booking/payment-policy';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const bodySchema = z.object({
  merchantId: z.string().uuid(),
  bookingId: z.string().uuid().optional(),
  amount: z.number().int().min(100).max(10_000_000).optional(),
  currency: z.literal('INR').default('INR'),
  receiptId: z.string().trim().min(2).max(40),
  customerEmail: z.string().email().optional().or(z.literal('')),
  customerPhone: z.string().max(20).optional(),
});

export async function POST(request: Request) {
  const limited = await rateLimitAsync(clientKey(request, 'upi-intent'), 30, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429, headers: retryAfterHeaders(limited) });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid UPI Intent request payload.' }, { status: 400 });
  }

  const { merchantId, bookingId, receiptId, customerEmail, customerPhone } = parsed.data;
  let resolvedVenueId = merchantId;
  let amountPaise = parsed.data.amount ?? 0;

  if (bookingId) {
    // Server-authoritative price resolution: never trust client-supplied amount for bookings.
    if (!isServiceRoleConfigured()) {
      return NextResponse.json({ error: 'Server payment configuration incomplete.' }, { status: 501 });
    }
    const admin = supabaseAdminClient();
    const { data: booking } = await admin
      .from('bookings')
      .select('id, venue_id, total_amount_paise, status, venues(payment_policy, advance_percent)')
      .eq('id', bookingId)
      .maybeSingle();

    if (!booking) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
    }
    const venueMeta = Array.isArray(booking.venues) ? booking.venues[0] : booking.venues;
    resolvedVenueId = String(booking.venue_id);
    amountPaise = calculatePayableAmountPaise(
      Number(booking.total_amount_paise),
      normalizeVenuePaymentPolicy(venueMeta?.payment_policy),
      venueMeta?.advance_percent ?? null
    );
  } else {
    // Non-booking counter/POS intent requires authenticated venue membership.
    const supabase = await supabaseServerActionClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { data: member } = await supabase
      .from('venue_members')
      .select('role')
      .eq('venue_id', merchantId)
      .eq('user_id', auth.user.id)
      .maybeSingle();
    if (!member) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    if (!amountPaise || amountPaise < 100) {
      return NextResponse.json({ error: 'Amount (in paise) is required.' }, { status: 400 });
    }
  }

  try {
    const intent = await createSubMerchantUpiIntent({
      venueId: resolvedVenueId,
      amountPaise,
      currency: 'INR',
      receiptId,
      bookingId: bookingId || null,
      customerEmail: customerEmail || null,
      customerPhone: customerPhone || null,
    });
    return NextResponse.json({
      order_id: intent.orderId,
      razorpay_payment_id: intent.paymentId,
      upi_intent_uri: intent.upiIntentUri,
      amount_paise: intent.amountPaise,
      currency: intent.currency,
      status: intent.status,
    }, { status: 201 });
  } catch (err) {
    if (err instanceof RazorpayPartnerError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Could not initiate UPI Intent payment.' }, { status: 500 });
  }
}

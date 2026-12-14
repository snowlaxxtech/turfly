import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured } from '@/lib/supabase/admin';
import {
  calculatePayableAmountPaise,
  createSubMerchantUpiIntent,
  RazorpayPartnerError,
} from '@/lib/payments/razorpay-partner';
import { authorizeBookingForPayment } from '@/lib/payments/booking-payment-auth';
import { normalizeVenuePaymentPolicy } from '@/lib/booking/payment-policy';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const bodySchema = z.object({
  merchantId: z.string().uuid(),
  bookingId: z.string().uuid().optional(),
  lookupToken: z.string().trim().min(20).max(128).optional(),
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

  const { merchantId, bookingId, lookupToken, receiptId, customerEmail, customerPhone } = parsed.data;
  let resolvedVenueId = merchantId;
  let amountPaise = parsed.data.amount ?? 0;

  if (bookingId) {
    // Server-authoritative price resolution: never trust client-supplied amount for bookings.
    if (!isServiceRoleConfigured()) {
      return NextResponse.json({ error: 'Server payment configuration incomplete.' }, { status: 501 });
    }
    const authRes = await authorizeBookingForPayment({ bookingId, lookupToken });
    if (!authRes.ok) {
      return NextResponse.json(
        { error: authRes.error, code: authRes.code },
        { status: authRes.status }
      );
    }
    resolvedVenueId = authRes.booking.venueId;
    amountPaise = calculatePayableAmountPaise(
      authRes.booking.totalAmountPaise,
      normalizeVenuePaymentPolicy(authRes.booking.paymentPolicy),
      authRes.booking.advancePercent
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

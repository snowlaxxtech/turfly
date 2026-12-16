import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured } from '@/lib/supabase/admin';
import {
  calculatePayableAmountPaise,
  createSubMerchantCheckoutOrder,
  RazorpayPartnerError,
} from '@/lib/payments/razorpay-partner';
import { getVenueDecryptedGateway } from '@/lib/payments/merchant-gateways/router';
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
  receiptId: z.string().trim().min(2).max(40),
});

/**
 * Creates a Razorpay Standard Checkout Order on the connected sub-merchant's
 * account via OAuth Bearer `access_token` and returns `order_id` + `public_token`
 * (used as `key` in Razorpay `checkout.js`). Never trusts client price for bookings.
 */
export async function POST(request: Request) {
  const limited = await rateLimitAsync(clientKey(request, 'rzp-checkout'), 30, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many requests.' },
      { status: 429, headers: retryAfterHeaders(limited) }
    );
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid Razorpay Checkout request payload.' }, { status: 400 });
  }

  const { merchantId, bookingId, lookupToken, receiptId } = parsed.data;
  let resolvedVenueId = merchantId;
  let amountPaise = parsed.data.amount ?? 0;
  let venueName = 'BookTurfly Turf';

  if (bookingId) {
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
    venueName = authRes.booking.venueName || venueName;
    amountPaise = calculatePayableAmountPaise(
      authRes.booking.totalAmountPaise,
      normalizeVenuePaymentPolicy(authRes.booking.paymentPolicy),
      authRes.booking.advancePercent
    );
  } else {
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
    // Respect venue's active PhonePe PG / direct gateway selection so mobile checkout
    // routes directly through PhonePe PG instead of Razorpay when PhonePe is active.
    const activeDirect = await getVenueDecryptedGateway(resolvedVenueId);
    if (activeDirect) {
      return NextResponse.json(
        {
          use_direct_gateway: true,
          provider: activeDirect.provider,
        },
        { status: 200 }
      );
    }

    const order = await createSubMerchantCheckoutOrder({
      venueId: resolvedVenueId,
      amountPaise,
      receiptId,
      bookingId: bookingId || null,
    });
    return NextResponse.json(
      {
        order_id: order.orderId,
        public_token: order.publicToken,
        amount_paise: order.amountPaise,
        currency: order.currency,
        venue_name: venueName,
        receipt_id: order.receiptId,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof RazorpayPartnerError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Could not initialize Razorpay checkout.' }, { status: 500 });
  }
}

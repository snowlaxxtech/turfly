import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import {
  calculatePayableAmountPaise,
  createSubMerchantCheckoutOrder,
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

  const { merchantId, bookingId, receiptId } = parsed.data;
  let resolvedVenueId = merchantId;
  let amountPaise = parsed.data.amount ?? 0;
  let venueName = 'BookTurfly Turf';

  if (bookingId) {
    if (!isServiceRoleConfigured()) {
      return NextResponse.json({ error: 'Server payment configuration incomplete.' }, { status: 501 });
    }
    const admin = supabaseAdminClient();
    const { data: booking } = await admin
      .from('bookings')
      .select('id, venue_id, total_amount_paise, status, payment_status, venues(name, payment_policy, advance_percent)')
      .eq('id', bookingId)
      .maybeSingle();

    if (!booking) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
    }
    if (booking.payment_status === 'paid') {
      return NextResponse.json({ error: 'Booking is already paid.' }, { status: 409 });
    }
    const venueMeta = Array.isArray(booking.venues) ? booking.venues[0] : booking.venues;
    resolvedVenueId = String(booking.venue_id);
    venueName = (venueMeta as { name?: string | null } | null)?.name || venueName;
    amountPaise = calculatePayableAmountPaise(
      Number(booking.total_amount_paise),
      normalizeVenuePaymentPolicy((venueMeta as { payment_policy?: string | null } | null)?.payment_policy),
      (venueMeta as { advance_percent?: number | null } | null)?.advance_percent ?? null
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

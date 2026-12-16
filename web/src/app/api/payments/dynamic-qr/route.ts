import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured } from '@/lib/supabase/admin';
import {
  calculatePayableAmountPaise,
  MIN_QR_CLOSE_BY_MINUTES,
  MAX_QR_CLOSE_BY_MINUTES,
  RazorpayPartnerError,
} from '@/lib/payments/razorpay-partner';
import { createVenueSlotPayment } from '@/lib/payments/merchant-gateways/router';
import { MerchantGatewayError } from '@/lib/payments/merchant-gateways/types';
import { normalizeVenuePaymentPolicy } from '@/lib/booking/payment-policy';
import { authorizeBookingForPayment } from '@/lib/payments/booking-payment-auth';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const bodySchema = z.object({
  merchantId: z.string().uuid(),
  bookingId: z.string().uuid().optional(),
  lookupToken: z.string().trim().min(20).max(128).optional(),
  amount: z.number().int().min(100).max(10_000_000).optional(),
  description: z.string().trim().min(2).max(200).default('BookTurfly slot booking'),
  closeByMinutes: z.number().int().min(MIN_QR_CLOSE_BY_MINUTES).max(MAX_QR_CLOSE_BY_MINUTES).optional(),
  internalOrderId: z.string().trim().min(2).max(64).optional(),
  preferredMode: z.enum(['qr', 'intent']).optional(),
  deviceOS: z.enum(['ANDROID', 'IOS']).optional(),
});

export async function POST(request: Request) {
  const limited = await rateLimitAsync(clientKey(request, 'dynamic-qr'), 30, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429, headers: retryAfterHeaders(limited) });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid Dynamic QR request payload.' }, { status: 400 });
  }

  const { merchantId, bookingId, lookupToken, description, closeByMinutes, preferredMode, deviceOS } =
    parsed.data;
  const internalOrderId = parsed.data.internalOrderId || bookingId || `qr_${Date.now().toString(36)}`;
  let resolvedVenueId = merchantId;
  let amountPaise = parsed.data.amount ?? 0;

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
    const qr = await createVenueSlotPayment({
      venueId: resolvedVenueId,
      amountPaise,
      description,
      closeByMinutes,
      internalOrderId,
      bookingId: bookingId || null,
      lookupToken: lookupToken || null,
      preferredMode,
      deviceOS,
    });
    return NextResponse.json({
      id: qr.id,
      provider: qr.provider,
      provider_order_id: qr.providerOrderId || null,
      qr_string: qr.qrString,
      upi_intent_url: qr.upiIntentUrl,
      checkout_url: qr.checkoutUrl || null,
      image_url: qr.imageUrl,
      status: qr.status,
      close_by: qr.closeBy,
      amount_paise: qr.amountPaise,
    }, { status: 201 });
  } catch (err) {
    if (err instanceof MerchantGatewayError) {
      return NextResponse.json(
        {
          error: err.message,
          code: err.code,
          ...(err.meta ?? {}),
        },
        { status: err.status }
      );
    }
    if (err instanceof RazorpayPartnerError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Could not generate dynamic UPI QR code.' }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { paymentProvider, type EnabledPaymentMethod } from '@/lib/payments/adapter';
import { supabaseAdminClient } from '@/lib/supabase/admin';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';
import {
  logServerFailure,
  publicErrorResponse,
  sanitizePublicErrorCode,
  zodIssues,
} from '@/lib/security/public-error';

const schema = z.object({
  hold_id: z.string().uuid(),
  customer_name: z.string().trim().min(2).max(120),
  customer_phone: z.string().regex(/^\+91[6-9]\d{9}$/),
  customer_email: z.string().email().optional().or(z.literal('')),
  team_size: z.number().int().min(1).max(30).default(10),
  special_requests: z.string().max(300).optional(),
  coupon_code: z.string().max(24).optional(),
  payment_method: z.enum(['pay_at_venue', 'upi', 'card', 'netbanking', 'wallet']),
});

export async function POST(req: Request) {
  const limited = await rateLimitAsync(clientKey(req, 'v1-bookings'), 10, 60_000);
  if (!limited.ok) {
    return publicErrorResponse(req, {
      code: 'rate_limited',
      status: 429,
      headers: retryAfterHeaders(limited),
    });
  }

  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return publicErrorResponse(req, {
      code: 'invalid_body',
      status: 400,
      issues: zodIssues(parsed.error),
    });
  }

  const allowed = paymentProvider().enabledMethods();
  if (!allowed.includes(parsed.data.payment_method as EnabledPaymentMethod)) {
    return publicErrorResponse(req, { code: 'conflict', status: 409 });
  }

  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return publicErrorResponse(req, { code: 'unauthorized', status: 401 });
  }
  const { data, error } = await supabase.rpc('confirm_booking_from_hold', {
    p_hold_id: parsed.data.hold_id,
    p_customer_name: parsed.data.customer_name,
    p_customer_phone: parsed.data.customer_phone,
    p_customer_email: parsed.data.customer_email || null,
    p_team_size: parsed.data.team_size,
    p_special_requests: parsed.data.special_requests || null,
    p_payment_method: parsed.data.payment_method,
    p_booking_source: 'api_v1',
    p_user_id: auth.user?.id ?? null,
    p_coupon_code: parsed.data.coupon_code || null,
  });
  if (error) {
    const code = sanitizePublicErrorCode(error.message);
    if (code === 'request_failed') logServerFailure(req, 'v1_booking_failed', { code: error.code });
    return publicErrorResponse(req, { code, status: code === 'request_failed' ? 500 : 409 });
  }

  const booking = (Array.isArray(data) ? data[0] : data) as any;

  if (parsed.data.payment_method !== 'pay_at_venue') {
    const provider = paymentProvider();
    try {
      const order = await provider.createOrder({
        bookingId: booking.booking_id,
        amountPaise: booking.amount_paise,
        currency: 'INR',
        userId: auth.user?.id ?? null,
        customerEmail: parsed.data.customer_email || null,
      });
      const admin = supabaseAdminClient();
      const recorded = await admin.rpc('create_payment_order', {
        p_booking_id: booking.booking_id,
        p_provider: provider.name,
        p_provider_order_id: order.providerOrderId,
        p_amount_paise: booking.amount_paise,
        p_idempotency_key: null,
      });
      if (recorded.error) throw new Error(recorded.error.message);
      return NextResponse.json({
        data: { booking, payment: { provider: provider.name, provider_order_id: order.providerOrderId, checkout_url: order.checkoutUrl, config: provider.checkoutConfig?.() ?? null } },
        error: null,
      }, { status: 201 });
    } catch {
      // Best-effort release so failed payment initialization does not hold inventory.
      try {
        const admin = supabaseAdminClient();
        await admin
          .from('bookings')
          .update({ status: 'expired', payment_status: 'failed' })
          .eq('id', booking.booking_id)
          .eq('status', 'pending_payment');
      } catch {
        // Expiry cron will clean up if service role is unavailable.
      }
      logServerFailure(req, 'v1_payment_init_failed');
      return publicErrorResponse(req, { code: 'service_unavailable', status: 502 });
    }
  }

  return NextResponse.json({ data: { booking }, error: null }, { status: 201 });
}

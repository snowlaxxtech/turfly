import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { paymentProvider, type PaymentAdapter } from '@/lib/payments/adapter';
import { rateLimitAsync, clientKey } from '@/lib/ratelimit';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { createDynamicUpiQr, UpiQrError } from '@/lib/payments/upi-qr';
import { getVenueUpiMerchant } from '@/lib/payments/venue-merchant';
import { calculatePayableAmountPaise } from '@/lib/payments/razorpay-partner';
import { isDirectMerchantProviderEnabled } from '@/lib/payments/merchant-gateways/types';
import { validateVerificationConfig } from '@/lib/verification/config';
import { verifyOtpProof } from '@/lib/booking/otp-proof';
import { readAttributionCookie } from '@/lib/analytics/attribution';
import { classifyBookingChannel } from '@/lib/analytics/booking-channels';
import {
  allowedPaymentMethods,
  isAllowedPaymentMethod,
  normalizeVenuePaymentPolicy,
  type AllowedPaymentMethods,
  type VenuePaymentPolicy,
} from '@/lib/booking/payment-policy';
import {
  IDEMPOTENCY_IN_PROGRESS,
  ONLINE_UNAVAILABLE,
  OTP_INVALID,
  OTP_REQUIRED,
  PAYMENT_INIT_FAILED,
  PAYMENT_METHOD_UNAVAILABLE,
  bookingErrorResponse,
  publicBookingError,
  type PublicBookingError,
} from '@/lib/booking/errors';
import {
  bookingPayloadFingerprint,
  claimBookingRequest,
  completeBookingRequest,
  failBookingRequest,
  normalizeBookingIdempotencyKey,
  type BookingIdempotencyClaim,
} from '@/lib/booking/idempotency';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const bodySchema = z.object({
  slug: z.string().min(1).max(80),
  court_id: z.string().uuid(),
  sport_slug: z.string().min(1).max(40),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  duration_minutes: z.number().int().min(15).max(300),
  customer_name: z.string().trim().min(2).max(120),
  customer_phone: z.string().regex(/^\+91[6-9]\d{9}$/),
  customer_email: z.string().email().optional().or(z.literal('')),
  team_size: z.number().int().min(1).max(30),
  special_requests: z.string().max(300).optional(),
  coupon_code: z.string().max(24).optional(),
  hold_id: z.string().uuid().optional(),
  payment_method: z.enum(['pay_at_venue', 'upi', 'card', 'netbanking', 'wallet']),
  otp_proof: z.string().max(1024).optional(),
  attribution: z
    .object({
      utm_source: z.string().max(80).nullable().optional(),
      utm_medium: z.string().max(80).nullable().optional(),
      utm_campaign: z.string().max(80).nullable().optional(),
      referrer_host: z.string().max(120).nullable().optional(),
    })
    .optional(),
});

type BookingBody = z.infer<typeof bodySchema>;

interface ActionResult {
  status: number;
  body: Record<string, unknown>;
}

function failure(error: PublicBookingError): ActionResult {
  return { status: error.status, body: bookingErrorResponse(error) };
}

async function venuePolicy(
  slug: string
): Promise<{
  venueId: string | null;
  policy: VenuePaymentPolicy;
  advancePercent: number | null;
  paymentProvider: string | null;
}> {
  if (!isServiceRoleConfigured()) {
    return { venueId: null, policy: 'pay_at_venue', advancePercent: null, paymentProvider: null };
  }
  try {
    const admin = supabaseAdminClient();
    const { data } = await admin
      .from('venues')
      .select('id, payment_policy, advance_percent, payment_provider')
      .eq('slug', slug)
      .maybeSingle();
    const row = data as {
      id?: string;
      payment_policy?: string | null;
      advance_percent?: number | null;
      payment_provider?: string | null;
    } | null;
    return {
      venueId: row?.id ?? null,
      policy: normalizeVenuePaymentPolicy(row?.payment_policy),
      advancePercent: row?.advance_percent ?? null,
      paymentProvider: row?.payment_provider ?? null,
    };
  } catch {
    return { venueId: null, policy: 'pay_at_venue', advancePercent: null, paymentProvider: null };
  }
}

async function handleBooking(
  body: BookingBody,
  cookieHeader: string | null
): Promise<ActionResult> {
  const supabase = await supabaseServerActionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      status: 401,
      body: {
        error: 'Please sign in with Google or email to book a slot.',
        code: 'auth_required',
      },
    };
  }

  const provider = paymentProvider();
  const policyDetails = await venuePolicy(body.slug);
  const ownerUpiMerchant = policyDetails.venueId
    ? await getVenueUpiMerchant(policyDetails.venueId)
    : null;
  let razorpayPartnerConnected = false;
  let directPgConnected = false;
  if (policyDetails.venueId && isServiceRoleConfigured()) {
    try {
      const admin = supabaseAdminClient();
      const [rzpRes, pgRes] = await Promise.all([
        admin
          .from('sub_merchant_razorpay_accounts')
          .select('status')
          .eq('venue_id', policyDetails.venueId)
          .eq('status', 'active')
          .maybeSingle(),
        admin
          .from('venue_pg_credentials')
          .select('provider, is_verified')
          .eq('venue_id', policyDetails.venueId)
          .eq('is_verified', true)
          .maybeSingle(),
      ]);
      razorpayPartnerConnected = Boolean(rzpRes.data);
      const pgProvider = (pgRes.data as { provider?: string } | null)?.provider;
      directPgConnected =
        (pgProvider === 'PHONEPE' || pgProvider === 'PAYTM') &&
        isDirectMerchantProviderEnabled(pgProvider);
    } catch {
      razorpayPartnerConnected = false;
      directPgConnected = false;
    }
  }
  const hasVenueMerchant =
    Boolean(ownerUpiMerchant) || razorpayPartnerConnected || directPgConnected;
  const providerMethods = Array.from(
    new Set([
      ...provider.enabledMethods(),
      ...(hasVenueMerchant ? (['upi'] as const) : []),
    ])
  );
  const allowed: AllowedPaymentMethods = allowedPaymentMethods({
    policy: policyDetails.policy,
    providerConfigured: provider.configured || hasVenueMerchant,
    providerMethods,
    advanceSupported: hasVenueMerchant,
  });
  const prefersDirectPg =
    directPgConnected &&
    (policyDetails.paymentProvider === 'PHONEPE' ||
      policyDetails.paymentProvider === 'PAYTM' ||
      !razorpayPartnerConnected);
  const usingDirectMerchantPg =
    body.payment_method === 'upi' && prefersDirectPg && allowed.online_enabled;
  const usingRazorpayPartner =
    !usingDirectMerchantPg &&
    body.payment_method === 'upi' &&
    razorpayPartnerConnected &&
    allowed.online_enabled;
  const usingOwnerUpi =
    !usingRazorpayPartner &&
    !usingDirectMerchantPg &&
    body.payment_method === 'upi' &&
    Boolean(ownerUpiMerchant) &&
    allowed.online_enabled;

  if (!isAllowedPaymentMethod(body.payment_method, allowed)) {
    return failure(
      body.payment_method === 'pay_at_venue' ? PAYMENT_METHOD_UNAVAILABLE : ONLINE_UNAVAILABLE
    );
  }

  const verification = validateVerificationConfig(process.env);
  if (verification.configured && body.payment_method !== 'pay_at_venue' && allowed.online_enabled) {
    if (!body.otp_proof) return failure(OTP_REQUIRED);
    if (!verifyOtpProof(body.otp_proof, body.customer_phone)) return failure(OTP_INVALID);
  }

  // Reuse a valid active hold owned by this exact user when passed from Step 3,
  // avoiding a self-collision against their own 5-minute hold.
  let hold: { hold_id: string; amount_paise: number } | null = null;
  if (body.hold_id && isServiceRoleConfigured()) {
    try {
      const admin = supabaseAdminClient();
      const { data: existingHold } = await admin
        .from('booking_holds')
        .select('id, venue_id, court_id, sport_slug, starts_at, ends_at, created_by, hold_expires_at, amount_paise')
        .eq('id', body.hold_id)
        .maybeSingle();
      if (existingHold) {
        const h = existingHold as {
          id: string;
          venue_id: string;
          court_id: string;
          sport_slug: string;
          starts_at: string;
          ends_at: string;
          created_by: string | null;
          hold_expires_at: string;
          amount_paise: number | null;
        };
        const durationMin = Math.round((Date.parse(h.ends_at) - Date.parse(h.starts_at)) / 60_000);
        const expiresMs = Date.parse(h.hold_expires_at);
        const matchesRequest =
          (!policyDetails.venueId || h.venue_id === policyDetails.venueId) &&
          h.court_id === body.court_id &&
          h.sport_slug === body.sport_slug &&
          durationMin === body.duration_minutes &&
          (!h.created_by || h.created_by === user.id) &&
          Number.isFinite(expiresMs) &&
          expiresMs > Date.now();
        if (matchesRequest) {
          hold = { hold_id: h.id, amount_paise: Number(h.amount_paise || 0) };
        }
      }
    } catch {
      hold = null;
    }
  }

  if (!hold) {
    const holdRes = await supabase.rpc('create_booking_hold', {
      p_slug: body.slug,
      p_court_id: body.court_id,
      p_sport_slug: body.sport_slug,
      p_date: body.date,
      p_start_time: body.start_time,
      p_duration_minutes: body.duration_minutes,
    });
    if (holdRes.error) {
      return failure(publicBookingError(holdRes.error.message));
    }
    hold = (Array.isArray(holdRes.data) ? holdRes.data[0] : holdRes.data) as {
      hold_id: string;
      amount_paise: number;
    } | null;
  }
  if (!hold?.hold_id) {
    return failure(publicBookingError('hold_not_found'));
  }

  const confirmMethod =
    usingOwnerUpi && policyDetails.policy === 'advance_online' ? 'pay_at_venue' : body.payment_method;
  const confirmRes = await supabase.rpc('confirm_booking_from_hold', {
    p_hold_id: hold.hold_id,
    p_customer_name: body.customer_name,
    p_customer_phone: body.customer_phone,
    p_customer_email: body.customer_email || null,
    p_team_size: body.team_size,
    p_special_requests: body.special_requests || null,
    p_payment_method: confirmMethod,
    p_booking_source: 'venue_site',
    p_user_id: user?.id ?? null,
    p_coupon_code: body.coupon_code || null,
  });

  if (confirmRes.error) {
    try {
      await supabase.from('booking_holds').delete().eq('id', hold.hold_id);
    } catch {
      /* best effort */
    }
    try {
      const admin = supabaseAdminClient();
      await admin.from('booking_holds').delete().eq('id', hold.hold_id);
    } catch {
      /* best effort */
    }
    return failure(publicBookingError(confirmRes.error.message));
  }
  const confirm = (Array.isArray(confirmRes.data) ? confirmRes.data[0] : confirmRes.data) as {
    booking_id: string;
    public_code: string;
    amount_paise: number;
    status: string;
    payment_status: string;
    lookup_token?: string;
    discount_paise?: number;
    payment_expires_at?: string | null;
  } | null;
  if (!confirm?.booking_id || !confirm.public_code) {
    return {
      status: 500,
      body: { error: 'Could not create the booking. Try again.', code: 'booking_failed' },
    };
  }

  // Persist sanitized non-PII traffic channel attribution (Google Maps, Instagram,
  // WhatsApp, ChatGPT, Google Search, QR Standee, etc.) best-effort so booking never fails.
  if (isServiceRoleConfigured()) {
    try {
      const cookieAttr = readAttributionCookie(cookieHeader);
      const resolvedAttr = classifyBookingChannel({
        utm_source: body.attribution?.utm_source ?? cookieAttr?.utm_source ?? null,
        utm_medium: body.attribution?.utm_medium ?? cookieAttr?.utm_medium ?? null,
        utm_campaign: body.attribution?.utm_campaign ?? cookieAttr?.utm_campaign ?? null,
        referrer_host: body.attribution?.referrer_host ?? cookieAttr?.referrer_host ?? null,
        booking_source: 'venue_site',
      });
      const admin = supabaseAdminClient();
      await admin
        .from('bookings')
        .update({
          traffic_channel: resolvedAttr.traffic_channel,
          utm_source: resolvedAttr.utm_source,
          utm_medium: resolvedAttr.utm_medium,
          utm_campaign: resolvedAttr.utm_campaign,
          referrer_host: resolvedAttr.referrer_host,
        })
        .eq('id', confirm.booking_id);
    } catch {
      // Gracefully ignore if migration 20260401000000 has not been applied yet.
    }
  }

  const expiresAt = confirm.payment_expires_at || null;
  const baseBooking = {
    id: confirm.booking_id,
    public_code: confirm.public_code,
    amount_paise: confirm.amount_paise,
    status: confirm.status,
    payment_status: confirm.payment_status,
    discount_paise: confirm.discount_paise || 0,
    expires_at: expiresAt,
  };

  if ((usingRazorpayPartner || usingDirectMerchantPg) && policyDetails.venueId) {
    const payableAmountPaise = calculatePayableAmountPaise(
      confirm.amount_paise,
      policyDetails.policy,
      policyDetails.advancePercent
    );
    const balancePaise = Math.max(0, confirm.amount_paise - payableAmountPaise);
    return {
      status: 200,
      body: {
        ok: true,
        booking: {
          ...baseBooking,
          advance_paise: payableAmountPaise < confirm.amount_paise ? payableAmountPaise : null,
          balance_paise: balancePaise,
        },
        expires_at: expiresAt,
        lookup_token: confirm.lookup_token,
        guest_token: confirm.lookup_token,
        payment: {
          provider: usingRazorpayPartner ? 'razorpay_partner_upi' : 'direct_merchant_upi',
          provider_order_id: confirm.public_code,
          checkout_url: null,
          amount_paise: payableAmountPaise,
          config: {
            venue_id: policyDetails.venueId,
            booking_id: confirm.booking_id,
            receipt_id: confirm.public_code,
            customer_email: body.customer_email || null,
            customer_phone: body.customer_phone || null,
          },
        },
      },
    };
  }

  if (usingOwnerUpi) {
    return createOwnerUpiPayment(
      confirm,
      expiresAt,
      baseBooking,
      user?.id ?? null,
      policyDetails.policy === 'advance_online'
    );
  }

  if (body.payment_method !== 'pay_at_venue') {
    return createOnlinePayment(body, provider, confirm, expiresAt, baseBooking, user?.id ?? null);
  }

  return {
    status: 200,
    body: {
      ok: true,
      booking: baseBooking,
      expires_at: expiresAt,
      lookup_token: confirm.lookup_token,
      guest_token: confirm.lookup_token,
    },
  };
}

async function createOwnerUpiPayment(
  confirm: {
    booking_id: string;
    public_code: string;
    amount_paise: number;
    status: string;
    payment_status: string;
    lookup_token?: string;
  },
  expiresAt: string | null,
  baseBooking: Record<string, unknown>,
  userId: string | null,
  advance: boolean
): Promise<ActionResult> {
  try {
    const qr = await createDynamicUpiQr({
      bookingId: confirm.booking_id,
      lookupToken: confirm.lookup_token,
      userId,
      advance,
    });
    return {
      status: 200,
      body: {
        ok: true,
        booking: {
          ...baseBooking,
          total_amount_paise: qr.totalAmountPaise ?? confirm.amount_paise,
          balance_paise: qr.balancePaise ?? null,
          advance_paise: advance ? qr.amountPaise : null,
        },
        expires_at: qr.expiresAt || expiresAt,
        lookup_token: confirm.lookup_token,
        guest_token: confirm.lookup_token,
        payment: {
          provider: 'upi_qr',
          provider_order_id: qr.reference,
          checkout_url: qr.upiUri,
          upi_uri: qr.upiUri,
          amount_paise: qr.amountPaise,
        },
      },
    };
  } catch (error) {
    if (advance) {
      try {
        const admin = supabaseAdminClient();
        await admin
          .from('bookings')
          .update({ status: 'cancelled_by_venue', payment_status: 'failed' })
          .eq('id', confirm.booking_id)
          .eq('status', 'confirmed');
      } catch {
        /* best effort release */
      }
    }
    if (error instanceof UpiQrError) {
      return {
        status: error.status,
        body: { error: error.message, code: error.code },
      };
    }
    return failure(PAYMENT_INIT_FAILED);
  }
}

async function createOnlinePayment(
  body: BookingBody,
  provider: PaymentAdapter,
  confirm: {
    booking_id: string;
    public_code: string;
    amount_paise: number;
    status: string;
    payment_status: string;
    lookup_token?: string;
  },
  expiresAt: string | null,
  baseBooking: Record<string, unknown>,
  userId: string | null
): Promise<ActionResult> {
  if (!provider.configured) return failure(ONLINE_UNAVAILABLE);
  try {
    const order = await provider.createOrder({
      bookingId: confirm.booking_id,
      amountPaise: confirm.amount_paise,
      currency: 'INR',
      userId,
      customerEmail: body.customer_email || null,
      customerPhone: body.customer_phone,
    });
    const admin = supabaseAdminClient();
    const recorded = await admin.rpc('create_payment_order', {
      p_booking_id: confirm.booking_id,
      p_provider: provider.name,
      p_provider_order_id: order.providerOrderId,
      p_amount_paise: confirm.amount_paise,
      p_idempotency_key: null,
    });
    if (recorded.error) throw new Error('payment_order_record_failed');
    return {
      status: 200,
      body: {
        ok: true,
        booking: baseBooking,
        expires_at: expiresAt,
        lookup_token: confirm.lookup_token,
        guest_token: confirm.lookup_token,
        payment: {
          provider: provider.name,
          provider_order_id: order.providerOrderId,
          checkout_url: order.checkoutUrl,
          upi_uri: order.upiUri || null,
          amount_paise: confirm.amount_paise,
          config: provider.checkoutConfig?.() ?? null,
        },
      },
    };
  } catch {
    try {
      const admin = supabaseAdminClient();
      await admin
        .from('bookings')
        .update({ status: 'expired', payment_status: 'failed' })
        .eq('id', confirm.booking_id)
        .eq('status', 'pending_payment');
    } catch {
      /* best effort release */
    }
    return failure(PAYMENT_INIT_FAILED);
  }
}

export async function POST(req: Request) {
  const limited = await rateLimitAsync(clientKey(req, 'bookings'), 10, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many booking attempts. Try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(limited.retryAfter), 'Cache-Control': 'no-store' } }
    );
  }

  let body: BookingBody;
  try {
    body = bodySchema.parse(await req.json());
  } catch {
    return NextResponse.json(
      { error: 'Invalid booking data', code: 'invalid_booking_data' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const rawIdempotencyKey = req.headers.get('idempotency-key');
  const idempotencyKey = normalizeBookingIdempotencyKey(rawIdempotencyKey);
  if (rawIdempotencyKey && !idempotencyKey) {
    return NextResponse.json(
      { error: 'Invalid idempotency key.', code: 'invalid_idempotency_key' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } }
    );
  }
  let claim: BookingIdempotencyClaim | null = null;
  if (idempotencyKey) {
    claim = await claimBookingRequest(
      body.slug,
      idempotencyKey,
      bookingPayloadFingerprint(body)
    );
    if (claim.status === 'replay') {
      return NextResponse.json(claim.response.body, {
        status: claim.response.status,
        headers: { 'Cache-Control': 'no-store', 'Idempotency-Replayed': 'true' },
      });
    }
    if (claim.status === 'in_flight') {
      return NextResponse.json(bookingErrorResponse(IDEMPOTENCY_IN_PROGRESS), {
        status: IDEMPOTENCY_IN_PROGRESS.status,
        headers: { 'Cache-Control': 'no-store' },
      });
    }
  }

  try {
    const result = await handleBooking(body, req.headers.get('cookie'));
    if (claim) {
      if (result.status >= 500) await failBookingRequest(claim);
      else completeBookingRequest(claim, result.status, result.body);
    }
    return NextResponse.json(result.body, {
      status: result.status,
      headers: {
        'Cache-Control': 'no-store',
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      },
    });
  } catch {
    if (claim) await failBookingRequest(claim);
    return NextResponse.json(
      { error: 'Could not complete the booking. Try again.', code: 'booking_failed' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}

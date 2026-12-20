import { NextResponse } from 'next/server';
import { clientKey, rateLimitAsync } from '@/lib/ratelimit';
import { supabaseAdminClient, isServiceRoleConfigured } from '@/lib/supabase/admin';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { paymentProvider } from '@/lib/payments/adapter';
import { getVenueUpiMerchant } from '@/lib/payments/venue-merchant';
import { isDirectMerchantProviderEnabled } from '@/lib/payments/merchant-gateways/types';
import { validateVerificationConfig } from '@/lib/verification/config';
import {
  allowedPaymentMethods,
  normalizeVenuePaymentPolicy,
} from '@/lib/booking/payment-policy';
import { isGoogleReviewUrl } from '@/lib/booking/links';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const SLUG_PATTERN = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const NO_STORE = { 'Cache-Control': 'no-store' } as const;

interface VenueRow {
  id: string;
  slug: string;
  name: string;
  address: string | null;
  locality: string | null;
  city: string | null;
  google_maps_url: string | null;
  starting_price_paise: number | null;
  timezone: string | null;
  payment_policy?: string | null;
  advance_percent?: number | null;
  payment_provider?: string | null;
}

export async function GET(req: Request) {
  const limited = await rateLimitAsync(clientKey(req, 'booking-options'), 90, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many requests. Try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(limited.retryAfter), ...NO_STORE } }
    );
  }

  const url = new URL(req.url);
  const slug = (url.searchParams.get('slug') || '').trim();
  if (!SLUG_PATTERN.test(slug)) {
    return NextResponse.json({ error: 'Invalid venue.' }, { status: 400, headers: NO_STORE });
  }

  let venue: VenueRow | null = null;

  try {
    const supabase = await supabaseServerReadClient();
    const { data, error } = await supabase
      .from('public_venues')
      .select(
        'id, slug, name, address, locality, city, google_maps_url, starting_price_paise, timezone'
      )
      .eq('slug', slug)
      .maybeSingle();
    if (error) {
      return NextResponse.json(
        { error: 'Booking is unavailable right now.' },
        { status: 503, headers: NO_STORE }
      );
    }
    venue = (data as VenueRow | null) || null;
    if (venue && isServiceRoleConfigured()) {
      try {
        const admin = supabaseAdminClient();
        const { data: policyRow } = await admin
          .from('venues')
          .select('payment_policy, advance_percent, payment_provider')
          .eq('id', venue.id)
          .maybeSingle();
        const policy = policyRow as {
          payment_policy?: string | null;
          advance_percent?: number | null;
          payment_provider?: string | null;
        } | null;
        venue.payment_policy = policy?.payment_policy ?? null;
        venue.advance_percent = policy?.advance_percent ?? null;
        venue.payment_provider = policy?.payment_provider ?? null;
      } catch {
        venue.payment_policy = null;
        venue.advance_percent = null;
      }
    }
  } catch {
    return NextResponse.json(
      { error: 'Booking is unavailable right now.' },
      { status: 503, headers: NO_STORE }
    );
  }

  if (!venue) {
    return NextResponse.json({ error: 'Venue not found.' }, { status: 404, headers: NO_STORE });
  }

  const provider = paymentProvider();
  const merchant = await getVenueUpiMerchant(venue.id);
  let razorpayConnected = false;
  let directPgConnected = false;
  if (isServiceRoleConfigured()) {
    try {
      const admin = supabaseAdminClient();
      const [rzpRes, pgRes] = await Promise.all([
        admin
          .from('sub_merchant_razorpay_accounts')
          .select('status')
          .eq('venue_id', venue.id)
          .eq('status', 'active')
          .maybeSingle(),
        admin
          .from('venue_pg_credentials')
          .select('provider, is_verified')
          .eq('venue_id', venue.id)
          .eq('is_verified', true)
          .maybeSingle(),
      ]);
      razorpayConnected = Boolean(rzpRes.data);
      const pgProvider = (pgRes.data as { provider?: string } | null)?.provider;
      directPgConnected =
        (pgProvider === 'PHONEPE' || pgProvider === 'PAYTM') &&
        isDirectMerchantProviderEnabled(pgProvider);
    } catch {
      razorpayConnected = false;
      directPgConnected = false;
    }
  }
  const hasVenueMerchant = Boolean(merchant) || razorpayConnected || directPgConnected;
  const rawPolicy = normalizeVenuePaymentPolicy(venue.payment_policy);
  const policy = rawPolicy === 'pay_at_venue' && Boolean(merchant) ? 'advance_online' : rawPolicy;
  const providerMethods = Array.from(
    new Set([
      ...provider.enabledMethods(),
      ...(hasVenueMerchant ? (['upi'] as const) : []),
    ])
  );
  const allowed = allowedPaymentMethods({
    policy,
    providerConfigured: provider.configured || hasVenueMerchant,
    providerMethods,
    advanceSupported: hasVenueMerchant,
  });
  const verification = validateVerificationConfig(process.env);
  const otpAvailable = verification.configured;

  let reviewUrl: string | null = null;
  if (isServiceRoleConfigured()) {
    try {
      const admin = supabaseAdminClient();
      const { data } = await admin
        .from('review_settings')
        .select('enabled, google_review_url')
        .eq('venue_id', venue.id)
        .maybeSingle();
      const row = data as { enabled?: boolean; google_review_url?: string | null } | null;
      if (row?.enabled && isGoogleReviewUrl(row.google_review_url)) {
        reviewUrl = row.google_review_url || null;
      }
    } catch {
      reviewUrl = null;
    }
  }

  return NextResponse.json(
    {
      ok: true,
      venue: {
        slug: venue.slug,
        name: venue.name,
        address: venue.address || '',
        locality: venue.locality || '',
        city: venue.city || '',
        maps_url: venue.google_maps_url || null,
        starting_price_paise: Number(venue.starting_price_paise || 0),
        timezone: venue.timezone || 'Asia/Kolkata',
      },
      methods: allowed.methods,
      online_enabled: allowed.online_enabled,
      online_method: allowed.online_method,
      pay_at_venue_enabled: allowed.pay_at_venue_enabled,
      payment_policy: policy,
      advance_percent: venue.advance_percent ?? null,
      advance_collection_supported: allowed.advance_collection_supported,
      advance_gap: allowed.advance_gap,
      active_payment_provider:
        directPgConnected && (venue.payment_provider === 'PHONEPE' || !razorpayConnected)
          ? 'PHONEPE'
          : razorpayConnected
            ? 'RAZORPAY'
            : null,
      otp_available: otpAvailable,
      otp_required_for_online: otpAvailable && allowed.online_enabled,
      review_url: reviewUrl,
    },
    { headers: { 'Cache-Control': 'private, max-age=15, stale-while-revalidate=30' } }
  );
}

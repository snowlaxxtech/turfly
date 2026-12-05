import { NextResponse } from 'next/server';
import { clientKey, rateLimitAsync } from '@/lib/ratelimit';
import { supabaseAdminClient, isServiceRoleConfigured } from '@/lib/supabase/admin';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { isGoogleReviewUrl } from '@/lib/booking/links';
import { resolveMapsHref } from '@/lib/maps';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{20,128}$/;
const NO_STORE = {
  'Cache-Control': 'no-store',
  Pragma: 'no-cache',
  'X-Content-Type-Options': 'nosniff',
} as const;

interface LookupBooking {
  id?: string;
  public_code?: string;
  status?: string;
  payment_status?: string;
  payment_method?: string | null;
  amount_paise?: number;
  total_amount_paise?: number;
  discount_paise?: number;
  starts_at?: string;
  ends_at?: string;
  payment_expires_at?: string | null;
  venue_id?: string;
  venue_name?: string;
  venue_address?: string;
  venue_city?: string;
  venue_locality?: string;
  google_maps_url?: string | null;
  court_id?: string;
}

export async function GET(req: Request) {
  const limited = await rateLimitAsync(clientKey(req, 'booking-status'), 90, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many status checks. Try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(limited.retryAfter), ...NO_STORE } }
    );
  }

  const token = (new URL(req.url).searchParams.get('token') || '').trim();
  if (!TOKEN_PATTERN.test(token)) {
    return NextResponse.json({ error: 'Booking not found.' }, { status: 404, headers: NO_STORE });
  }

  try {
    const supabase = await supabaseServerReadClient();
    const { data, error } = await supabase.rpc('lookup_booking_secure', {
      p_lookup_token: token,
    });
    if (error) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404, headers: NO_STORE });
    }
    const booking = (Array.isArray(data) ? data[0] : data) as LookupBooking | null;
    if (!booking?.id || !booking.public_code) {
      return NextResponse.json({ error: 'Booking not found.' }, { status: 404, headers: NO_STORE });
    }

    const [courtRes, venueRes] = await Promise.all([
      booking.court_id
        ? supabase.from('courts').select('name').eq('id', booking.court_id).maybeSingle()
        : Promise.resolve({ data: null }),
      booking.venue_id
        ? supabase
            .from('venues')
            .select('slug, timezone, logo_url, logo_light_url')
            .eq('id', booking.venue_id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
    const courtName = (courtRes.data as { name?: string } | null)?.name || '';
    const venue = venueRes.data as {
      slug?: string;
      timezone?: string;
      logo_url?: string | null;
      logo_light_url?: string | null;
    } | null;
    const mapsUrl = resolveMapsHref({
      google_maps_url: booking.google_maps_url,
      name: booking.venue_name,
      address: booking.venue_address,
      city: booking.venue_city,
    });

    let reviewUrl: string | null = null;
    let amountPaidPaise = 0;
    let awaitingVerification = false;
    if (isServiceRoleConfigured()) {
      try {
        const admin = supabaseAdminClient();
        const [{ data: review }, { data: paymentRows }] = await Promise.all([
          admin
            .from('review_settings')
            .select('enabled, google_review_url')
            .eq('venue_id', booking.venue_id)
            .maybeSingle(),
          admin
            .from('payments')
            .select('amount_paise, status, verification_status')
            .eq('booking_id', booking.id),
        ]);
        const row = review as { enabled?: boolean; google_review_url?: string | null } | null;
        if (row?.enabled && isGoogleReviewUrl(row.google_review_url)) {
          reviewUrl = row.google_review_url || null;
        }
        const payments = Array.isArray(paymentRows)
          ? (paymentRows as { amount_paise?: number; status?: string; verification_status?: string }[])
          : [];
        amountPaidPaise = payments
          .filter((payment) => payment.status === 'captured')
          .reduce((sum, payment) => sum + Number(payment.amount_paise || 0), 0);
        awaitingVerification = payments.some(
          (payment) => payment.status === 'created' && payment.verification_status === 'pending'
        );
      } catch {
        reviewUrl = null;
      }
    }

    const amountPaise = Number(booking.total_amount_paise ?? booking.amount_paise ?? 0);
    return NextResponse.json(
      {
        ok: true,
        booking: {
          code: booking.public_code,
          status: booking.status || 'confirmed',
          payment_status: booking.payment_status || 'pending',
          payment_method: booking.payment_method || null,
          amount_paise: Number.isFinite(amountPaise) ? amountPaise : 0,
          amount_paid_paise: amountPaidPaise,
          balance_paise: Math.max(amountPaise - amountPaidPaise, 0),
          awaiting_verification: awaitingVerification,
          discount_paise: Number(booking.discount_paise || 0),
          starts_at: booking.starts_at || null,
          ends_at: booking.ends_at || null,
          expires_at: booking.payment_expires_at || null,
          court_name: courtName,
          venue_name: booking.venue_name || '',
          venue_slug: venue?.slug || null,
          venue_timezone: venue?.timezone || 'Asia/Kolkata',
          address: booking.venue_address || '',
          locality: booking.venue_locality || '',
          city: booking.venue_city || '',
          logo_url: venue?.logo_light_url || venue?.logo_url || null,
          maps_url: mapsUrl,
          review_url: reviewUrl,
        },
      },
      { headers: NO_STORE }
    );
  } catch {
    return NextResponse.json(
      { error: 'Could not load this booking. Try again.' },
      { status: 502, headers: NO_STORE }
    );
  }
}

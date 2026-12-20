import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Lock } from 'lucide-react';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import {
  createVenueSlotPayment,
  getVenueDecryptedGateway,
  pollVenueSlotPaymentStatus,
} from '@/lib/payments/merchant-gateways/router';
import {
  calculatePayableAmountPaise,
  createSubMerchantCheckoutOrder,
  pollRazorpayBookingPayment,
} from '@/lib/payments/razorpay-partner';
import { createDynamicUpiQr } from '@/lib/payments/upi-qr';
import { getVenueUpiMerchant } from '@/lib/payments/venue-merchant';
import type { InitialCheckoutPayment } from '@/components/booking/RazorpayUpiCheckout';
import { normalizeVenuePaymentPolicy } from '@/lib/booking/payment-policy';
import { getRequestHostContext } from '@/lib/host';
import { resolveMapsHref } from '@/lib/maps';
import {
  PersistentCheckoutClient,
  type PersistentCheckoutBooking,
} from '@/components/booking/PersistentCheckoutClient';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Checkout | BookTurfly',
  robots: { index: false, follow: false },
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN_RE = /^[A-Za-z0-9_-]{20,128}$/;

interface CheckoutBookingRow {
  id: string;
  public_code: string;
  user_id: string | null;
  venue_id: string;
  court_id: string;
  status: string;
  payment_status: string;
  payment_method: string | null;
  amount_paise: number;
  total_amount_paise: number;
  starts_at: string;
  ends_at: string;
  payment_expires_at: string | null;
  courts?: { name?: string | null } | { name?: string | null }[] | null;
  venues?:
    | {
        name?: string | null;
        slug?: string | null;
        timezone?: string | null;
        address?: string | null;
        city?: string | null;
        google_maps_url?: string | null;
        payment_policy?: string | null;
        advance_percent?: number | null;
        payment_provider?: string | null;
      }
    | {
        name?: string | null;
        slug?: string | null;
        timezone?: string | null;
        address?: string | null;
        city?: string | null;
        google_maps_url?: string | null;
        payment_policy?: string | null;
        advance_percent?: number | null;
        payment_provider?: string | null;
      }[]
    | null;
}

export default async function PersistentCheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ bookingId: string }>;
  searchParams: Promise<{
    token?: string;
    mode?: string;
    phonepe_order?: string;
    autostart?: string;
  }>;
}) {
  const { bookingId } = await params;
  const sp = await searchParams;
  const rawToken = typeof sp.token === 'string' ? sp.token.trim() : '';
  const initialMode = sp.mode === 'qr' ? 'qr' : sp.mode === 'app' || sp.mode === 'intent' ? 'intent' : undefined;
  const phonePeReturnOrder =
    typeof sp.phonepe_order === 'string' && /^BT_[A-Za-z0-9_]{4,72}$/.test(sp.phonepe_order.trim())
      ? sp.phonepe_order.trim()
      : null;
  const autoStart = sp.autostart === '1' && !phonePeReturnOrder;
  const validTokenFormat = TOKEN_RE.test(rawToken);

  if (!bookingId || !UUID_RE.test(bookingId)) {
    notFound();
  }

  if (!isServiceRoleConfigured()) {
    return (
      <main className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="font-display text-xl font-bold text-foreground">Checkout unavailable</h1>
        <p className="mt-2 text-xs text-muted-foreground">
          Server payment configuration is incomplete. Please contact the venue.
        </p>
      </main>
    );
  }

  const supabase = await supabaseServerReadClient();
  const { data: auth } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const authedUserId = auth?.user?.id ?? null;

  let tokenAuthorized = false;
  if (validTokenFormat) {
    try {
      const { data: lookup } = await supabase.rpc('lookup_booking_secure', {
        p_lookup_token: rawToken,
      });
      const row = (Array.isArray(lookup) ? lookup[0] : lookup) as { id?: string } | null;
      if (row?.id === bookingId) tokenAuthorized = true;
    } catch {
      tokenAuthorized = false;
    }
  }

  const admin = supabaseAdminClient();
  const { data } = await admin
    .from('bookings')
    .select(
      'id, public_code, user_id, venue_id, court_id, status, payment_status, payment_method, amount_paise, total_amount_paise, starts_at, ends_at, payment_expires_at, courts(name), venues(name, slug, timezone, address, city, google_maps_url, payment_policy, advance_percent, payment_provider)'
    )
    .eq('id', bookingId)
    .maybeSingle();

  const row = data as CheckoutBookingRow | null;
  if (!row) {
    notFound();
  }

  const ownerAuthorized = Boolean(authedUserId && row.user_id && authedUserId === row.user_id);

  if (!ownerAuthorized && !tokenAuthorized) {
    if (!authedUserId) {
      const nextUrl = `/checkout/${encodeURIComponent(bookingId)}`;
      return (
        <main className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-4 py-12 text-center">
          <div className="w-full rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
            <Lock className="mx-auto size-8 text-primary" aria-hidden />
            <h1 className="mt-3 font-display text-xl font-bold text-foreground">
              Sign in to view your checkout
            </h1>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              Sign in with the account you used to reserve this slot so we can load your live
              payment status and booking pass.
            </p>
            <Link
              href={`/login?next=${encodeURIComponent(nextUrl)}`}
              className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground"
            >
              Sign in to continue
            </Link>
          </div>
        </main>
      );
    }
    notFound();
  }

  // If the Android tab was killed and reloaded after GPay/PhonePe payment, verify live status
  // against PhonePe/Paytm on SSR before rendering so the green ticket appears immediately.
  let status = row.status;
  let paymentStatus = row.payment_status;
  let paymentMethod = row.payment_method;

  if (status === 'held' || status === 'pending_payment') {
    try {
      let merchantTxnId = phonePeReturnOrder;
      if (!merchantTxnId) {
        const { data: pgTx } = await admin
          .from('venue_pg_transactions')
          .select('merchant_transaction_id')
          .eq('booking_id', row.id)
          .in('status', ['created', 'pending'])
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        merchantTxnId =
          (pgTx as { merchant_transaction_id?: string | null } | null)?.merchant_transaction_id ??
          null;
      }

      let polled = false;
      if (merchantTxnId) {
        await pollVenueSlotPaymentStatus(merchantTxnId).catch(() => null);
        polled = true;
      } else {
        const rzpCheck = await pollRazorpayBookingPayment(row.id).catch(() => null);
        polled = Boolean(rzpCheck?.checked);
      }

      if (polled) {
        const { data: refreshed } = await admin
          .from('bookings')
          .select('status, payment_status, payment_method')
          .eq('id', row.id)
          .maybeSingle();
        if (refreshed) {
          status = String((refreshed as { status?: string }).status || status);
          paymentStatus = String(
            (refreshed as { payment_status?: string }).payment_status || paymentStatus
          );
          paymentMethod =
            (refreshed as { payment_method?: string | null }).payment_method ?? paymentMethod;
        }
      }
    } catch {
      // Non-fatal fallback to DB snapshot
    }
  }

  const [context, activeDirectGateway, upiMerchant] = await Promise.all([
    getRequestHostContext(),
    getVenueDecryptedGateway(row.venue_id).catch(() => null),
    getVenueUpiMerchant(row.venue_id).catch(() => null),
  ]);
  const venue = Array.isArray(row.venues) ? row.venues[0] : row.venues;
  const court = Array.isArray(row.courts) ? row.courts[0] : row.courts;
  const activeProvider: 'PHONEPE' | 'PAYTM' | 'RAZORPAY' | 'UPI_QR' = activeDirectGateway
    ? activeDirectGateway.provider
    : 'RAZORPAY';
  const venueHomeHref = context.isMainHost ? (venue?.slug ? `/t/${venue.slug}` : '/') : '/';
  const totalAmountPaise = Number(row.total_amount_paise ?? row.amount_paise ?? 0);
  const payableAmountPaise = calculatePayableAmountPaise(
    totalAmountPaise,
    normalizeVenuePaymentPolicy(venue?.payment_policy),
    venue?.advance_percent ?? null
  );

  // Pre-create / reuse payment payload on the server for active online holds so QR images,
  // Razorpay Checkout orders, and PhonePe PayPage URLs render immediately without client wait.
  let initialPayment: InitialCheckoutPayment | null = null;
  if (
    (status === 'held' || status === 'pending_payment') &&
    paymentMethod !== 'pay_at_venue' &&
    payableAmountPaise >= 100
  ) {
    try {
      if (activeProvider === 'PHONEPE' || activeProvider === 'PAYTM') {
        const pg = await createVenueSlotPayment({
          venueId: row.venue_id,
          bookingId: row.id,
          lookupToken: tokenAuthorized ? rawToken : null,
          amountPaise: payableAmountPaise,
          description: `${venue?.name || 'BookTurfly'} booking ${row.public_code}`,
          internalOrderId: row.public_code,
          closeByMinutes: 5,
          preferredMode: initialMode || 'qr',
        });
        initialPayment = {
          id: pg.id,
          provider: pg.provider,
          qrString: pg.qrString,
          imageUrl: pg.imageUrl,
          upiIntentUrl: pg.upiIntentUrl,
          checkoutUrl: pg.checkoutUrl ?? null,
          closeBy: pg.closeBy,
        };
      } else if (initialMode === 'intent') {
        const order = await createSubMerchantCheckoutOrder({
          venueId: row.venue_id,
          amountPaise: payableAmountPaise,
          receiptId: row.public_code,
          bookingId: row.id,
        });
        initialPayment = {
          id: order.orderId,
          provider: 'RAZORPAY',
          razorpayOrder: {
            order_id: order.orderId,
            public_token: order.publicToken,
            amount_paise: order.amountPaise,
            currency: order.currency,
            venue_name: venue?.name || 'BookTurfly Turf',
          },
        };
      } else {
        try {
          const qr = await createVenueSlotPayment({
            venueId: row.venue_id,
            bookingId: row.id,
            lookupToken: tokenAuthorized ? rawToken : null,
            amountPaise: payableAmountPaise,
            description: `${venue?.name || 'BookTurfly'} booking ${row.public_code}`,
            internalOrderId: row.public_code,
            closeByMinutes: 5,
            preferredMode: 'qr',
          });
          initialPayment = {
            id: qr.id,
            provider: qr.provider,
            qrString: qr.qrString,
            imageUrl: qr.imageUrl,
            upiIntentUrl: qr.upiIntentUrl,
            checkoutUrl: qr.checkoutUrl ?? null,
            closeBy: qr.closeBy,
          };
        } catch {
          const order = await createSubMerchantCheckoutOrder({
            venueId: row.venue_id,
            amountPaise: payableAmountPaise,
            receiptId: row.public_code,
            bookingId: row.id,
          });
          initialPayment = {
            id: order.orderId,
            provider: 'RAZORPAY',
            razorpayOrder: {
              order_id: order.orderId,
              public_token: order.publicToken,
              amount_paise: order.amountPaise,
              currency: order.currency,
              venue_name: venue?.name || 'BookTurfly Turf',
            },
          };
        }
      }
    } catch {
      if (upiMerchant) {
        try {
          const qr = await createDynamicUpiQr({
            bookingId: row.id,
            lookupToken: tokenAuthorized ? rawToken : null,
            userId: authedUserId,
          });
          initialPayment = {
            id: qr.paymentId,
            provider: 'UPI_QR',
            qrString: qr.upiUri,
            upiIntentUrl: qr.upiUri,
            payeeVpa: upiMerchant.vpa,
            payeeName: upiMerchant.payeeName,
            closeBy: qr.expiresAt ? Math.floor(Date.parse(qr.expiresAt) / 1000) : null,
          };
        } catch {
          initialPayment = null;
        }
      } else {
        initialPayment = null;
      }
    }
  }

  const initialBooking: PersistentCheckoutBooking = {
    id: row.id,
    code: row.public_code,
    status,
    paymentStatus,
    paymentMethod,
    amountPaise: totalAmountPaise,
    payableAmountPaise: payableAmountPaise > 0 ? payableAmountPaise : totalAmountPaise,
    balancePaise: Math.max(0, totalAmountPaise - payableAmountPaise),
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    expiresAt: row.payment_expires_at,
    venueId: row.venue_id,
    venueName: venue?.name || 'Turf venue',
    venueSlug: venue?.slug || null,
    venueHomeHref,
    venueTimezone: venue?.timezone || 'Asia/Kolkata',
    courtName: court?.name || '',
    address: venue?.address || '',
    city: venue?.city || '',
    mapsUrl: resolveMapsHref({
      google_maps_url: venue?.google_maps_url,
      name: venue?.name,
      address: venue?.address,
      city: venue?.city,
    }),
    lookupToken: tokenAuthorized ? rawToken : null,
  };

  const resolvedProvider: 'PHONEPE' | 'PAYTM' | 'RAZORPAY' | 'UPI_QR' =
    initialPayment?.provider || (upiMerchant ? 'UPI_QR' : activeProvider);

  return (
    <main className="min-h-screen bg-background px-4 py-8 sm:py-12">
      <PersistentCheckoutClient
        initialBooking={initialBooking}
        initialMode={initialMode}
        activeProvider={resolvedProvider}
        initialPayment={initialPayment}
        autoStart={autoStart}
      />
    </main>
  );
}

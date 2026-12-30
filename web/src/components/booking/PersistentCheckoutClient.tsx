'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  MapPin,
  RefreshCw,
  Ticket,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { CheckmarkDraw } from '@/components/ui/CheckmarkDraw';
import { NumberOdometer } from '@/components/ui/NumberOdometer';
import {
  RazorpayUpiCheckout,
  type InitialCheckoutPayment,
} from '@/components/booking/RazorpayUpiCheckout';
import { formatPaiseToRupees } from '@/lib/booking/pricing';

export interface PersistentCheckoutBooking {
  id: string;
  code: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string | null;
  amountPaise: number;
  payableAmountPaise: number;
  balancePaise: number;
  startsAt: string;
  endsAt: string;
  expiresAt: string | null;
  venueId: string;
  venueName: string;
  venueSlug: string | null;
  venueHomeHref?: string;
  venueTimezone: string;
  courtName: string;
  address: string;
  city: string;
  mapsUrl: string | null;
  lookupToken: string | null;
}

function formatSlotWindow(startsAt: string, endsAt: string, timeZone: string) {
  try {
    const start = new Date(startsAt);
    const end = new Date(endsAt);
    const dateStr = new Intl.DateTimeFormat('en-IN', {
      timeZone,
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    }).format(start);
    const timeFmt = new Intl.DateTimeFormat('en-IN', {
      timeZone,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    return {
      dateStr,
      timeStr: `${timeFmt.format(start)} to ${timeFmt.format(end)}`,
    };
  } catch {
    return { dateStr: startsAt.slice(0, 10), timeStr: '' };
  }
}

export function PersistentCheckoutClient({
  initialBooking,
  initialMode,
  activeProvider,
  initialPayment = null,
  autoStart = false,
}: {
  initialBooking: PersistentCheckoutBooking;
  initialMode?: 'qr' | 'intent';
  activeProvider?: 'PHONEPE' | 'PAYTM' | 'RAZORPAY' | 'UPI_QR';
  initialPayment?: InitialCheckoutPayment | null;
  autoStart?: boolean;
}) {
  const [booking, setBooking] = React.useState<PersistentCheckoutBooking>(initialBooking);
  const [checking, setChecking] = React.useState(false);
  const [remainingSec, setRemainingSec] = React.useState<number>(() => {
    if (!initialBooking.expiresAt) return 0;
    const ms = Date.parse(initialBooking.expiresAt) - Date.now();
    return Number.isFinite(ms) ? Math.max(0, Math.floor(ms / 1000)) : 0;
  });

  const isPending = booking.status === 'held' || booking.status === 'pending_payment';
  const isConfirmed =
    booking.status === 'confirmed' ||
    booking.status === 'checked_in' ||
    booking.status === 'completed';

  const checkStatus = React.useCallback(async () => {
    setChecking(true);
    try {
      const qs = booking.lookupToken ? `?token=${encodeURIComponent(booking.lookupToken)}` : '';
      const res = await fetch(`/api/bookings/${encodeURIComponent(booking.id)}/status${qs}`, {
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      const next = data?.booking;
      if (!next) return;
      setBooking((prev) => ({
        ...prev,
        status: String(next.status || prev.status),
        paymentStatus: String(next.payment_status || prev.paymentStatus),
        paymentMethod: next.payment_method ?? prev.paymentMethod,
        expiresAt: next.expires_at ?? prev.expiresAt,
      }));
    } catch {
      // Transient network hiccup while switching apps; next poll retries cleanly.
    } finally {
      setChecking(false);
    }
  }, [booking.id, booking.lookupToken]);

  // Live countdown ticker while hold is active
  React.useEffect(() => {
    if (!isPending || !booking.expiresAt) return;
    const deadlineMs = Date.parse(booking.expiresAt);
    if (!Number.isFinite(deadlineMs)) return;
    const tick = () => {
      const left = Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000));
      setRemainingSec(left);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [isPending, booking.expiresAt]);

  // Poll GET /api/bookings/[id]/status every 5s AND immediately on mobile app-switch return
  React.useEffect(() => {
    if (!isPending) return;
    const pollInterval = window.setInterval(() => {
      void checkStatus();
    }, 5000);

    const onReturnFromApp = () => {
      if (document.visibilityState === 'visible') {
        void checkStatus();
      }
    };
    const onFocusOrShow = () => {
      void checkStatus();
    };

    document.addEventListener('visibilitychange', onReturnFromApp);
    window.addEventListener('focus', onFocusOrShow);
    window.addEventListener('pageshow', onFocusOrShow);

    return () => {
      window.clearInterval(pollInterval);
      document.removeEventListener('visibilitychange', onReturnFromApp);
      window.removeEventListener('focus', onFocusOrShow);
      window.removeEventListener('pageshow', onFocusOrShow);
    };
  }, [isPending, checkStatus]);

  const { dateStr, timeStr } = formatSlotWindow(
    booking.startsAt,
    booking.endsAt,
    booking.venueTimezone
  );
  const mm = String(Math.floor(remainingSec / 60)).padStart(2, '0');
  const ss = String(remainingSec % 60).padStart(2, '0');
  const venueHref = booking.venueHomeHref || (booking.venueSlug ? `/t/${booking.venueSlug}` : '/');

  if (isConfirmed) {
    const isPayAtVenue =
      booking.paymentStatus === 'pay_at_venue' || booking.paymentMethod === 'pay_at_venue';
    return (
      <div className="mx-auto max-w-xl space-y-5">
        <div className="rounded-3xl border border-primary/35 bg-card p-6 shadow-sm sm:p-8">
          <div className="flex flex-col items-center text-center">
            <div className="flex size-14 items-center justify-center rounded-full bg-primary/12 text-primary">
              <CheckmarkDraw size={32} tone="primary" />
            </div>
            <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.16em] text-primary">
              Booking confirmed
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-foreground sm:text-3xl">
              You are booked at {booking.venueName}
            </h1>
            <p className="mt-2 rounded-full border border-border bg-background px-4 py-1.5 font-mono text-sm font-bold tracking-wider text-foreground">
              {booking.code}
            </p>
          </div>

          <dl className="mt-6 grid gap-3 rounded-2xl border border-border bg-background/70 p-4 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Slot
              </dt>
              <dd className="mt-1 flex items-center gap-1.5 font-semibold text-foreground">
                <CalendarDays className="size-3.5 text-primary" aria-hidden />
                {dateStr} {timeStr ? `· ${timeStr}` : ''}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Court
              </dt>
              <dd className="mt-1 font-semibold text-foreground">
                {booking.courtName || 'Assigned court'}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Payment
              </dt>
              <dd className="mt-1 font-semibold text-foreground tabular-nums">
                {isPayAtVenue ? (
                  <>
                    Pay at venue (<NumberOdometer value={formatPaiseToRupees(booking.amountPaise)} />)
                  </>
                ) : booking.balancePaise > 0 ? (
                  <>
                    Paid <NumberOdometer value={formatPaiseToRupees(booking.payableAmountPaise)} /> advance ·{' '}
                    <NumberOdometer value={formatPaiseToRupees(booking.balancePaise)} /> at venue
                  </>
                ) : (
                  <>
                    Paid <NumberOdometer value={formatPaiseToRupees(booking.amountPaise)} />
                  </>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Location
              </dt>
              <dd className="mt-1 flex items-center gap-1 font-semibold text-foreground">
                <MapPin className="size-3.5 shrink-0 text-primary" aria-hidden />
                <span className="truncate">{booking.address || booking.city || booking.venueName}</span>
              </dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            {booking.lookupToken ? (
              <Link
                href={`/b/${encodeURIComponent(booking.lookupToken)}`}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground shadow-sm transition-opacity hover:opacity-95"
              >
                <Ticket className="size-4" aria-hidden /> Open full booking pass
              </Link>
            ) : null}
            {booking.mapsUrl ? (
              <a
                href={booking.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 text-xs font-bold text-foreground hover:bg-muted"
              >
                <MapPin className="size-4" aria-hidden /> Directions
              </a>
            ) : null}
          </div>
          <div className="mt-3 text-center">
            <Link
              href="/account"
              className="inline-flex min-h-10 items-center text-xs font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              View all my bookings
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!isPending) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-border bg-card p-6 text-center shadow-sm sm:p-8">
        <XCircle className="mx-auto size-10 text-destructive" aria-hidden />
        <h1 className="mt-3 font-display text-xl font-bold text-foreground">
          Slot hold expired
        </h1>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">
          Booking <span className="font-mono font-bold text-foreground">{booking.code}</span> is no
          longer held ({booking.status.replace(/_/g, ' ')}). If money left your UPI app, share this
          code with {booking.venueName} or refresh once below.
        </p>
        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Link
            href={venueHref}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-xs font-bold text-primary-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden /> Pick a new slot
          </Link>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => void checkStatus()}
            loading={checking}
          >
            <RefreshCw className="size-3.5" aria-hidden /> Re-check payment status
          </Button>
        </div>
      </div>
    );
  }

  const isAdvance = booking.payableAmountPaise > 0 && booking.payableAmountPaise < booking.amountPaise;

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Link
          href={`${venueHref === '/' ? '' : venueHref}/#slots`.replace('//', '/')}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-2 text-xs font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden /> Back to {booking.venueName}
        </Link>
      </div>
      <div className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
              Slot held for you
            </p>
            <h1 className="mt-1 font-display text-xl font-bold text-foreground sm:text-2xl">
              Complete UPI payment
            </h1>
            <p className="mt-1 text-xs text-muted-foreground">
              {booking.venueName} · {booking.courtName || 'Court'} · {dateStr}
              {timeStr ? ` (${timeStr})` : ''}
            </p>
          </div>
          {booking.expiresAt ? (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1.5 text-xs font-bold tabular-nums text-primary">
              <Clock className="size-3.5" aria-hidden />
              {remainingSec > 0 ? `${mm}:${ss}` : 'Checking...'}
            </div>
          ) : null}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background/70 px-3.5 py-2.5 text-xs">
          <span className="text-muted-foreground">
            Booking code <strong className="font-mono text-foreground">{booking.code}</strong>
          </span>
          <span className="font-bold tabular-nums text-foreground">
            {isAdvance
              ? `Pay ${formatPaiseToRupees(booking.payableAmountPaise)} now (${formatPaiseToRupees(booking.balancePaise)} at venue)`
              : `Total ${formatPaiseToRupees(booking.payableAmountPaise)}`}
          </span>
        </div>

        <div className="mt-5">
          <RazorpayUpiCheckout
            merchantId={booking.venueId}
            bookingId={booking.id}
            lookupToken={booking.lookupToken}
            receiptId={booking.code}
            amountPaise={booking.payableAmountPaise}
            description={`${booking.venueName} booking ${booking.code}`}
            initialMode={initialMode}
            activeProvider={activeProvider}
            initialPayment={initialPayment}
            autoStart={autoStart}
            onPaid={() => void checkStatus()}
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="text-[11px] leading-5 text-muted-foreground">
            Safe to switch to GPay, PhonePe, or Paytm. This page saves your booking URL and checks
            confirmation automatically when you return.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11 shrink-0"
            onClick={() => void checkStatus()}
            loading={checking}
          >
            <RefreshCw className="size-3.5" aria-hidden /> I have paid, check now
          </Button>
        </div>
      </div>
    </div>
  );
}

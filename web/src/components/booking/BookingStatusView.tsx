'use client';

import * as React from 'react';
import { ArrowRight, Loader2, Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ConfirmedPanel, ClosedPanel, PendingPanel } from './BookingOutcome';
import { dateKeyFromIso, timeValueFromIso } from './dates';
import type { BookingStatusPayload, ConfirmedBooking, PendingBooking } from './types';

type State =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'loaded'; booking: BookingStatusPayload };

function confirmedFrom(payload: BookingStatusPayload): ConfirmedBooking {
  const timezone = payload.venue_timezone || 'Asia/Kolkata';
  return {
    code: payload.code,
    amountPaise: payload.amount_paise,
    balancePaise: payload.balance_paise ?? null,
    status: payload.status,
    paymentStatus: payload.payment_status,
    paymentMethod: payload.payment_method,
    dateStr: payload.starts_at ? dateKeyFromIso(payload.starts_at, timezone) : '',
    startTime: payload.starts_at ? timeValueFromIso(payload.starts_at, timezone) : '',
    endTime: payload.ends_at ? timeValueFromIso(payload.ends_at, timezone) : '',
    courtName: payload.court_name,
    venueName: payload.venue_name,
    address: payload.address,
    locality: payload.locality,
    city: payload.city,
    logoUrl: payload.logo_url,
    mapsUrl: payload.maps_url,
    reviewUrl: payload.review_url,
    endsAtMs: payload.ends_at ? Date.parse(payload.ends_at) : null,
    lookupToken: undefined,
  };
}

function pendingFrom(payload: BookingStatusPayload, token: string): PendingBooking {
  const timezone = payload.venue_timezone || 'Asia/Kolkata';
  return {
    code: payload.code,
    amountPaise: payload.amount_paise,
    expiresAt: payload.expires_at,
    dateStr: payload.starts_at ? dateKeyFromIso(payload.starts_at, timezone) : '',
    startTime: payload.starts_at ? timeValueFromIso(payload.starts_at, timezone) : '',
    endTime: payload.ends_at ? timeValueFromIso(payload.ends_at, timezone) : '',
    courtName: payload.court_name,
    venueName: payload.venue_name,
    lookupToken: token,
    payment: null,
  };
}

export function BookingStatusView({
  initialToken,
  mainHost = true,
}: {
  initialToken?: string;
  mainHost?: boolean;
}) {
  const [token, setToken] = React.useState(initialToken || '');
  const [input, setInput] = React.useState(initialToken || '');
  const [state, setState] = React.useState<State>({ status: 'idle' });
  const [checking, setChecking] = React.useState(false);

  const load = React.useCallback(async (value: string, silent = false) => {
    if (!value) return;
    if (!silent) setState({ status: 'loading' });
    if (!silent) setChecking(true);
    try {
      const res = await fetch(`/api/bookings/status?token=${encodeURIComponent(value)}`, {
        headers: { accept: 'application/json' },
        cache: 'no-store',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.booking) {
        setState({ status: 'error', message: data.error || 'Booking not found.' });
        return;
      }
      setState({ status: 'loaded', booking: data.booking as BookingStatusPayload });
    } catch {
      setState({ status: 'error', message: 'Could not load this booking. Check your connection.' });
    } finally {
      setChecking(false);
    }
  }, []);

  React.useEffect(() => {
    if (!token) return;
    void load(token);
  }, [load, token]);

  React.useEffect(() => {
    if (state.status !== 'loaded') return;
    const booking = state.booking;
    const terminal =
      booking.status === 'expired' ||
      booking.status === 'cancelled_by_customer' ||
      booking.status === 'cancelled_by_venue' ||
      booking.status === 'confirmed' ||
      booking.status === 'checked_in' ||
      booking.status === 'completed';
    const active =
      !terminal &&
      (booking.status === 'pending_payment' ||
        booking.status === 'held' ||
        booking.payment_status === 'pending');
    if (!active) return;

    let timer = 0;
    const tick = () => {
      if (document.visibilityState === 'visible') void load(token, true);
      timer = window.setTimeout(tick, 5000);
    };
    timer = window.setTimeout(tick, 5000);
    return () => window.clearTimeout(timer);
  }, [load, state, token]);

  if (!token) {
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const next = input.trim();
          if (next) setToken(next);
        }}
        className="space-y-4 rounded-lg border border-border bg-card p-5"
      >
        <div>
          <label htmlFor="status-token" className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            Secure booking link
          </label>
          <input
            id="status-token"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Paste the token from your confirmation"
            className="h-11 w-full rounded-md border border-input bg-background px-3 font-mono text-xs text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
          />
          <p className="mt-1.5 text-[10px] text-muted-foreground">
            A public booking code alone never exposes personal details.
          </p>
        </div>
        <Button type="submit" className="w-full" disabled={!input.trim()}>
          <Search aria-hidden /> Check status
        </Button>
        <a href="/booking/lookup" className="flex items-center justify-center gap-1.5 text-xs font-semibold text-primary">
          Find your booking instead <ArrowRight className="size-3.5" aria-hidden />
        </a>
      </form>
    );
  }

  if (state.status === 'loading') {
    return (
      <div className="flex items-center justify-center gap-2 rounded-lg border border-border bg-card p-8 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Loading your booking
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div className="rounded-lg border border-destructive/25 bg-destructive/10 p-5 text-center">
        <p className="text-sm font-semibold text-destructive">{state.message}</p>
        <button
          type="button"
          onClick={() => void load(token)}
          className="mt-3 inline-flex h-11 items-center justify-center rounded-md border border-destructive/30 bg-background px-4 text-xs font-semibold text-destructive"
        >
          Try again
        </button>
      </div>
    );
  }

  if (state.status !== 'loaded') {
    return null;
  }

  const booking = state.booking;
  const chooseAnother = () => {
    if (!mainHost) {
      window.location.assign('/#book');
      return;
    }
    window.location.assign(booking.venue_slug ? `/t/${booking.venue_slug}/book` : '/');
  };

  if (booking.status === 'confirmed' || booking.status === 'checked_in' || booking.status === 'completed') {
    return (
      <ConfirmedPanel
        booking={{
          ...confirmedFrom(booking),
          lookupToken: token,
        }}
        slug={booking.venue_slug || ''}
        onAnother={chooseAnother}
      />
    );
  }

  if (booking.status === 'expired') {
    return <ClosedPanel status="expired" onChooseAnother={chooseAnother} />;
  }
  if (
    booking.status === 'cancelled_by_customer' ||
    booking.status === 'cancelled_by_venue' ||
    booking.status === 'no_show'
  ) {
    return <ClosedPanel status="cancelled" onChooseAnother={chooseAnother} />;
  }
  if (booking.payment_status === 'failed') {
    return <ClosedPanel status="failed" onChooseAnother={chooseAnother} />;
  }
  if (booking.expires_at && Date.parse(booking.expires_at) <= Date.now()) {
    return <ClosedPanel status="expired" onChooseAnother={chooseAnother} />;
  }

  return (
    <PendingPanel
      pending={pendingFrom(booking, token)}
      onCheck={() => void load(token)}
      onExpire={() => void load(token, true)}
      onChooseAnother={chooseAnother}
      checking={checking}
    />
  );
}

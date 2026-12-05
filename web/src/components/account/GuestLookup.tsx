'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useActionState } from 'react';
import { guestBookingLookup } from '@/app/auth/auth-actions';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { GuestCancelButton } from '@/components/account/AccountForms';
import { buildBookingShareUrl } from '@/components/growth/share';
import type { BookingPassData } from '@/components/booking/BookingPass';
import { icsHrefFromIso } from '@/lib/calendar/ics';
import { resolveMapsHref } from '@/lib/maps';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import { CalendarDays, Download, KeyRound, MapPin, Search, Share2, Ticket } from 'lucide-react';

function istDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function istTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

function istLabel(value: string | null | undefined): string {
  return (value || '').replace(/_/g, ' ').trim();
}

function money(paise: number | null | undefined): string {
  return formatPaiseToRupees(Number(paise) || 0);
}

export default function GuestLookup({ initialToken }: { initialToken?: string }) {
  const searchParams = useSearchParams();
  const [state, action, pending] = useActionState(
    async (_: unknown, fd: FormData) => guestBookingLookup(null, fd),
    null as any
  );
  const [origin, setOrigin] = React.useState('');
  const autoLoaded = React.useRef(false);
  const tokenFromQuery = (searchParams.get('token') || initialToken || '').trim();

  React.useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  React.useEffect(() => {
    if (!tokenFromQuery || autoLoaded.current) return;
    autoLoaded.current = true;
    const fd = new FormData();
    fd.set('token', tokenFromQuery);
    action(fd);
  }, [action, tokenFromQuery]);

  const pass = (state as { pass?: BookingPassData | null; token?: string } | null)?.pass || null;
  const token = (state as { token?: string } | null)?.token || '';
  const venueUrl = pass?.venue?.slug ? `${origin}/t/${pass.venue.slug}` : '';
  const dateText = pass ? istDate(pass.starts_at) : '';
  const timeText = pass ? `${istTime(pass.starts_at)} to ${istTime(pass.ends_at)}` : '';
  const addressLine = pass
    ? [pass.venue.address, pass.venue.locality, pass.venue.city].filter(Boolean).join(', ')
    : '';
  const mapsHref = pass
    ? resolveMapsHref({
        google_maps_url: pass.venue.maps_url,
        name: pass.venue.name,
        address: pass.venue.address,
        city: pass.venue.city,
      })
    : null;
  const shareUrl = pass
    ? buildBookingShareUrl({
        venueName: pass.venue.name,
        venueUrl,
        bookingReference: pass.code,
        whenLabel: `${dateText}, ${timeText}`,
      })
    : '';
  const calendarHref = pass
    ? icsHrefFromIso({
        code: pass.code,
        startsAt: pass.starts_at,
        endsAt: pass.ends_at,
        courtName: pass.court_name,
        venueName: pass.venue.name,
        location: addressLine,
        url: venueUrl || null,
      })
    : '';
  const canCancel =
    Boolean(pass) &&
    Boolean(token) &&
    ['confirmed', 'pending_payment'].includes(String(pass?.status)) &&
    new Date(pass?.starts_at || 0).getTime() > Date.now();

  return (
    <div className="space-y-4">
      <form action={action as any} className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
        <div className="space-y-1.5">
          <Label htmlFor="token">Secure booking link</Label>
          <div className="relative">
            <KeyRound className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="token"
              name="token"
              defaultValue={tokenFromQuery}
              placeholder="Paste the token from your confirmation"
              className="pl-10 font-mono text-xs"
            />
          </div>
          <p className="text-[10px] text-muted-foreground">The pass link is private - do not post it publicly.</p>
        </div>
        {state?.error && <p className="text-xs font-semibold text-destructive">{state.error}</p>}
        <Button type="submit" loading={pending} className="w-full">
          {!pending && (
            <>
              <Search /> Look up booking
            </>
          )}
        </Button>
      </form>

      {pass && (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
            <span className="inline-flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
              <Ticket className="size-3" /> Booking receipt
            </span>
            <Badge variant={String(pass.status).startsWith('cancelled') ? 'danger' : 'default'}>
              {istLabel(pass.status)}
            </Badge>
          </div>

          <div className="space-y-4 p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                {pass.venue.logo_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={pass.venue.logo_url}
                    alt={`${pass.venue.name} logo`}
                    width={44}
                    height={44}
                    className="mb-2 size-11 rounded-lg border border-border bg-white object-contain p-1"
                  />
                )}
                <p className="font-mono text-lg font-black tracking-[0.2em] text-primary">{pass.code}</p>
                <p className="mt-1 truncate text-sm font-bold text-foreground">{pass.venue.name}</p>
                {addressLine && <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">{addressLine}</p>}
              </div>
            </div>

            <div className="space-y-2 border-t border-border pt-3 text-xs">
              <p className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                <CalendarDays className="size-3.5 text-primary" aria-hidden />
                {dateText}
              </p>
              <p className="pl-5 tabular-nums text-foreground">{timeText} IST</p>
              <p className="pl-5 text-[11px] text-muted-foreground">
                {pass.court_name || 'Court'}
                {pass.sport ? `, ${istLabel(pass.sport)}` : ''}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 border-t border-border pt-3 text-center">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Total</p>
                <p className="mt-0.5 text-xs font-bold tabular-nums text-foreground">{money(pass.total_paise)}</p>
              </div>
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Paid</p>
                <p className="mt-0.5 text-xs font-bold tabular-nums text-foreground">{money(pass.collected_paise)}</p>
              </div>
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Balance</p>
                <p className="mt-0.5 text-xs font-bold tabular-nums text-foreground">{money(pass.balance_paise)}</p>
              </div>
            </div>

            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Payment: {istLabel(pass.payment_status)}
              {pass.payment_method ? `, ${istLabel(pass.payment_method)}` : ''}
            </p>

            <div className="grid grid-cols-2 gap-2">
              <a
                href={shareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-2 text-[11px] font-semibold text-foreground transition-colors hover:border-primary/40"
              >
                <Share2 className="size-3.5" aria-hidden /> WhatsApp
              </a>
              <a
                href={calendarHref}
                download="turfly-booking.ics"
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-2 text-[11px] font-semibold text-foreground transition-colors hover:border-primary/40"
              >
                <CalendarDays className="size-3.5" aria-hidden /> Calendar
              </a>
              {mapsHref && (
                <a
                  href={mapsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-2 text-[11px] font-semibold text-foreground transition-colors hover:border-primary/40"
                >
                  <MapPin className="size-3.5" aria-hidden /> Directions
                </a>
              )}
              {token && (
                <Link
                  href={`/b/${encodeURIComponent(token)}`}
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-2 text-[11px] font-semibold text-primary transition-colors hover:border-primary/40"
                >
                  <Download className="size-3.5" aria-hidden /> Full pass
                </Link>
              )}
            </div>

            {canCancel && (
              <div className="border-t border-border pt-3">
                <GuestCancelButton token={token} />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

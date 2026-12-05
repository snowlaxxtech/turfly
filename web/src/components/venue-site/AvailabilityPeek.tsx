'use client';

import * as React from 'react';
import { ArrowRight, CalendarClock, Loader2 } from 'lucide-react';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import { cn } from '@/lib/utils';
import { formatClockTime, resolveZonedToday } from './section-props';

export interface AvailabilityPeekSlot {
  slot_id: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  price_paise: number;
  status: 'available' | 'held' | 'booked' | 'blocked' | 'past';
}

type PeekState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; slots: AvailabilityPeekSlot[] }
  | { status: 'error' };

export type AvailabilityPeekVariant = 'glass' | 'panel' | 'inline' | 'pills' | 'minimal' | 'scoreboard';

export interface AvailabilityPeekProps {
  slug: string;
  courtId: string | null;
  courtName?: string | null;
  timeZone?: string;
  preview?: boolean;
  bookHref?: string;
  maxSlots?: number;
  variant?: AvailabilityPeekVariant;
  heading?: string;
  className?: string;
}

function chipClass(variant: AvailabilityPeekVariant): string {
  switch (variant) {
    case 'glass':
      return 'border-white/20 bg-white/10 text-white hover:bg-white/15';
    case 'pills':
      return 'rounded-full border-[var(--site-accent)] bg-[var(--site-accent)] text-[var(--site-accent-foreground)] hover:opacity-90';
    case 'minimal':
      return 'rounded-none border-x-0 border-b border-t-0 border-border bg-transparent text-foreground hover:text-primary';
    case 'scoreboard':
      return 'rounded-none border-[var(--site-border)] bg-transparent font-serif tabular-nums text-foreground hover:border-[var(--site-accent)] hover:text-[var(--site-accent)]';
    default:
      return 'border-border bg-card text-foreground hover:border-primary/45 hover:text-primary';
  }
}

export function AvailabilityPeek({
  slug,
  courtId,
  courtName,
  timeZone = 'Asia/Kolkata',
  preview = false,
  bookHref = '#book',
  maxSlots = 3,
  variant = 'panel',
  heading = 'Next available today',
  className,
}: AvailabilityPeekProps) {
  const [date, setDate] = React.useState<string | null>(null);
  const [state, setState] = React.useState<PeekState>({ status: 'idle' });

  React.useEffect(() => {
    setDate(resolveZonedToday(timeZone).key);
  }, [timeZone]);

  React.useEffect(() => {
    if (!date || !courtId || preview) return;
    const controller = new AbortController();
    setState({ status: 'loading' });

    fetch(
      `/api/slots?slug=${encodeURIComponent(slug)}&court_id=${encodeURIComponent(courtId)}&date=${encodeURIComponent(date)}`,
      { signal: controller.signal, headers: { accept: 'application/json' } },
    )
      .then(async (response) => {
        if (!response.ok) throw new Error('availability_unavailable');
        const payload = (await response.json()) as { slots?: AvailabilityPeekSlot[] };
        return Array.isArray(payload.slots) ? payload.slots : [];
      })
      .then((slots) => setState({ status: 'ready', slots }))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setState({ status: 'error' });
      });

    return () => controller.abort();
  }, [courtId, date, preview, slug]);

  const openSlots =
    state.status === 'ready' ? state.slots.filter((slot) => slot.status === 'available').slice(0, maxSlots) : [];
  const label = courtName ? `${heading} on ${courtName}` : heading;

  if (preview) {
    return (
      <p className={cn('text-[11px] font-semibold text-muted-foreground', className)}>
        Booking is disabled in this preview.
      </p>
    );
  }

  if (!courtId) {
    return (
      <p className={cn('flex items-center gap-2 text-[11px] font-semibold text-muted-foreground', className)}>
        <CalendarClock className="size-3.5" aria-hidden />
        Live times open when a court is listed.
      </p>
    );
  }

  return (
    <div className={cn('min-w-0', className)} aria-live="polite">
      <p
        className={cn(
          'flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em]',
          variant === 'glass' ? 'text-white/65' : 'text-muted-foreground',
        )}
      >
        <CalendarClock className="size-3.5" aria-hidden />
        {label}
      </p>

      {state.status === 'loading' || state.status === 'idle' ? (
        <div className="mt-2 flex flex-wrap gap-1.5" aria-hidden>
          {Array.from({ length: maxSlots }).map((_, index) => (
            <span
              key={index}
              className={cn(
                'inline-flex h-11 min-w-[88px] animate-pulse items-center justify-center rounded-[var(--site-radius-sm)] border px-3',
                variant === 'glass' ? 'border-white/15 bg-white/5' : 'border-border bg-muted',
              )}
            >
              <Loader2 className="size-3.5 animate-spin opacity-40" />
            </span>
          ))}
        </div>
      ) : state.status === 'error' ? (
        <div className="mt-2">
          <p className={cn('text-[11px] font-semibold', variant === 'glass' ? 'text-white/70' : 'text-muted-foreground')}>
            Live times are temporarily unavailable. The calendar still shows every open slot.
          </p>
          <a href={bookHref} className={cn('mt-1 inline-flex min-h-11 items-center text-[11px] font-bold underline-offset-4 hover:underline', variant === 'glass' ? 'text-white' : 'text-primary')}>
            Open the calendar
          </a>
        </div>
      ) : openSlots.length === 0 ? (
        <div className="mt-2">
          <p className={cn('text-[11px] font-semibold', variant === 'glass' ? 'text-white/70' : 'text-muted-foreground')}>
            No open slots left today. Choose another date in the calendar.
          </p>
          <a href={bookHref} className={cn('mt-1 inline-flex min-h-11 items-center text-[11px] font-bold underline-offset-4 hover:underline', variant === 'glass' ? 'text-white' : 'text-primary')}>
            Choose another date
          </a>
        </div>
      ) : (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {openSlots.map((slot) => {
            const time = formatClockTime(slot.start_time) ?? slot.start_time.slice(0, 5);
            return (
              <a
                key={slot.slot_id}
                href={bookHref}
                className={cn(
                  'group inline-flex min-h-11 items-center gap-2 border px-3 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                  variant === 'glass' ? 'rounded-[var(--site-radius-sm)]' : 'rounded-[var(--site-radius-sm)]',
                  chipClass(variant),
                )}
              >
                <span className="tabular-nums">{time}</span>
                <span className="text-[10px] font-semibold opacity-70">{formatPaiseToRupees(slot.price_paise)}</span>
                <ArrowRight className="size-3 opacity-60 transition-transform group-hover:translate-x-0.5" aria-hidden />
                <span className="sr-only">Book this time</span>
              </a>
            );
          })}
          <a
            href={bookHref}
            className={cn(
              'inline-flex min-h-11 items-center gap-1 px-2 text-[11px] font-bold underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              variant === 'glass' ? 'text-white' : 'text-primary',
            )}
          >
            All times
          </a>
        </div>
      )}
    </div>
  );
}


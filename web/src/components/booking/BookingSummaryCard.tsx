'use client';

import * as React from 'react';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

export interface SummaryProps {
  venueName?: string;
  dateText: string;
  timeText: string;
  courtName: string;
  sportName?: string;
  durationMinutes: number;
  totalPaise: number;
  primaryLabel: string;
  onPrimary: () => void;
  primaryDisabled?: boolean;
  loading?: boolean;
  helperText?: string;
  priceNote?: string;
  standalone?: boolean;
  showAction?: boolean;
}

function useAnimatedPaise(value: number): number {
  const [display, setDisplay] = React.useState(value);
  const previous = React.useRef(value);

  React.useEffect(() => {
    const from = previous.current;
    previous.current = value;
    if (from === value) return;
    if (typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(value);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / 420);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (value - from) * eased));
      if (progress < 1) frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [value]);

  return display;
}

function SummaryBody({
  venueName,
  dateText,
  timeText,
  courtName,
  sportName,
  durationMinutes,
  totalPaise,
  priceNote,
}: Omit<SummaryProps, 'primaryLabel' | 'onPrimary' | 'primaryDisabled' | 'loading' | 'standalone'>) {
  const hasSelection = Boolean(timeText);
  const shownTotal = useAnimatedPaise(totalPaise);
  return (
    <div className="space-y-3">
      {venueName && <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{venueName}</p>}
      {hasSelection ? (
        <>
          <div>
            <p className="text-sm font-semibold text-foreground">{dateText}</p>
            <p className="mt-0.5 text-sm font-semibold tabular-nums text-foreground">{timeText}</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium text-muted-foreground">
            <span>{courtName}</span>
            {sportName && <span>{sportName}</span>}
            {durationMinutes > 0 && <span>{durationMinutes} min</span>}
          </div>
          <div className="border-t border-border pt-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Total</span>
              <span className="font-display text-2xl font-semibold tabular-nums text-foreground">
                {formatPaiseToRupees(shownTotal)}
              </span>
            </div>
            {priceNote && <p className="mt-1 text-[10px] leading-4 text-muted-foreground">{priceNote}</p>}
          </div>
        </>
      ) : (
        <p className="text-sm leading-6 text-muted-foreground">Pick a date and time to see the price.</p>
      )}
    </div>
  );
}

export function BookingSummaryCard(props: SummaryProps) {
  const disabled = Boolean(props.primaryDisabled);
  const hasSelection = Boolean(props.timeText);
  return (
    <aside className="hidden lg:sticky lg:top-24 lg:block lg:self-start">
      <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-foreground">Your booking</h3>
          <span
            className={cn(
              'rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider',
              hasSelection
                ? 'bg-primary/15 text-primary'
                : 'bg-muted text-muted-foreground'
            )}
          >
            {hasSelection ? 'Slot selected' : 'Step 1 of 3'}
          </span>
        </div>
        <SummaryBody {...props} />
        {props.showAction !== false && (
          <Button
            type="button"
            variant="premium"
            size="lg"
            className="mt-4 min-h-12 w-full"
            onClick={props.onPrimary}
            disabled={disabled}
            loading={props.loading}
          >
            {!props.loading && (
              <>
                {props.primaryLabel} <ArrowRight aria-hidden />
              </>
            )}
          </Button>
        )}
        {!hasSelection && (
          <p className="mt-2.5 text-[11px] leading-4 text-muted-foreground">
            Click any green available slot on the left to unlock instant checkout.
          </p>
        )}
        {props.helperText && (
          <p className="mt-2 text-[10px] leading-4 text-muted-foreground">{props.helperText}</p>
        )}
        <div className="mt-4 space-y-1.5 border-t border-border pt-3 text-[11px] text-muted-foreground">
          <p className="font-semibold text-foreground">How booking works:</p>
          <p>1. Tap one or more green time slots</p>
          <p>2. Enter your name &amp; WhatsApp number</p>
          <p>3. Confirm via UPI or Pay at Venue</p>
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-[10px] font-medium text-muted-foreground">
          <ShieldCheck className="size-3.5 shrink-0 text-primary" aria-hidden /> Live slot lock · 0% extra fee.
        </p>
      </div>
    </aside>
  );
}

export function MobileBookingBar(props: SummaryProps) {
  const shownTotal = useAnimatedPaise(props.totalPaise);
  const hasSelection = Boolean(props.timeText);
  if (!props.standalone && !hasSelection) return null;
  const disabled = Boolean(props.primaryDisabled);
  const slotCount = props.durationMinutes > 0 ? Math.max(1, Math.round(props.durationMinutes / 60)) : 1;
  const safeArea = { paddingBottom: '0.25rem' };
  return (
    <>
      <div
        aria-hidden
        className="bt-progressive-blur-bottom fixed inset-x-0 bottom-0 z-40 h-24 lg:hidden"
      />
      <div
        role="region"
        aria-label="Selected slot and primary action"
        className="bt-liquid-glass bt-island-morph fixed inset-x-3 bottom-[max(0.55rem,env(safe-area-inset-bottom))] z-50 mx-auto max-w-lg rounded-[26px] border border-primary/25 px-4 py-3 lg:hidden"
      >
        <div style={safeArea}>
          <div className="flex items-end justify-between gap-2.5">
            <div className="min-w-0">
              <p className="truncate text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                {hasSelection
                  ? `${slotCount} ${slotCount === 1 ? 'Slot' : 'Slots'} · ${props.dateText}${props.courtName ? ` · ${props.courtName}` : ''}`
                  : 'Choose a time'}
              </p>
              <p className={cn('mt-0.5 truncate text-sm font-semibold tabular-nums', hasSelection ? 'text-foreground' : 'text-muted-foreground')}>
                {props.timeText || 'Slots are checked live'}
              </p>
            </div>
            <p className="shrink-0 font-display text-lg font-semibold tabular-nums text-foreground min-[375px]:text-xl">
              {hasSelection ? formatPaiseToRupees(shownTotal) : ''}
            </p>
          </div>
          <Button
            type="button"
            variant="premium"
            size="lg"
            className="mt-2.5 min-h-12 w-full rounded-full"
            onClick={props.onPrimary}
            disabled={disabled}
            loading={props.loading}
          >
            {!props.loading && (
              <>
                {props.primaryLabel} <ArrowRight className="size-4" aria-hidden />
              </>
            )}
          </Button>
        </div>
      </div>
    </>
  );
}

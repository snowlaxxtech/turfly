'use client';

import * as React from 'react';
import { Ban, CalendarX2, Check, Clock, Moon, Sparkles, Sun, Sunset } from 'lucide-react';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import { cn } from '@/lib/utils';
import { slotRange, timeLabel } from './dates';
import type { Slot } from './types';

type PeriodKey = 'all' | 'morning' | 'afternoon' | 'evening' | 'late';

const PERIODS = [
  { key: 'morning' as const, label: 'Morning', icon: Sun, from: 300, to: 720 },
  { key: 'afternoon' as const, label: 'Afternoon', icon: Sunset, from: 720, to: 1020 },
  { key: 'evening' as const, label: 'Evening', icon: Moon, from: 1020, to: 1320 },
  { key: 'late' as const, label: 'Late Night', icon: Sparkles, from: 1320, to: 1440 },
];

const SLOT_STATUS_LABEL: Record<Slot['status'], string> = {
  available: 'Available',
  held: 'On hold',
  booked: 'Booked',
  blocked: 'Blocked',
  past: 'Past',
};

function SlotStatusIcon({ status }: { status: Slot['status'] }) {
  if (status === 'booked') return <CalendarX2 className="size-3.5 shrink-0 opacity-75" aria-hidden />;
  if (status === 'held') return <Clock className="size-3.5 shrink-0" aria-hidden />;
  if (status === 'blocked') return <Ban className="size-3.5 shrink-0" aria-hidden />;
  return null;
}

export function SlotGrid({
  slots,
  selectedIds,
  onTap,
}: {
  slots: Slot[];
  selectedIds: Set<string>;
  onTap: (slot: Slot) => void;
}) {
  const [activePeriod, setActivePeriod] = React.useState<PeriodKey>('all');
  const [showPast, setShowPast] = React.useState(false);

  const pastCount = React.useMemo(
    () => slots.filter((slot) => slot.status === 'past').length,
    [slots]
  );

  // Hide already-passed slots by default so open upcoming slots appear immediately
  // without scrolling past dead Morning/Afternoon rows.
  const displaySlots = React.useMemo(
    () => (showPast ? slots : slots.filter((slot) => slot.status !== 'past')),
    [showPast, slots]
  );

  const groups = React.useMemo(() => {
    const map: Record<'morning' | 'afternoon' | 'evening' | 'late', Slot[]> = {
      morning: [],
      afternoon: [],
      evening: [],
      late: [],
    };
    displaySlots.forEach((slot) => {
      const mins = Number(slot.start_time.slice(0, 2)) * 60 + Number(slot.start_time.slice(3, 5));
      // 00:00..04:59 cross-midnight box cricket slots belong under Late Night
      if (mins < 300) {
        map.late.push(slot);
        return;
      }
      const group = PERIODS.find((period) => mins >= period.from && mins < period.to) || PERIODS[0];
      map[group.key].push(slot);
    });
    return map;
  }, [displaySlots]);

  const availablePeriods = React.useMemo(
    () => PERIODS.filter((period) => (groups[period.key]?.length ?? 0) > 0),
    [groups]
  );

  // Reset to 'all' if the filtered period has zero slots on a newly chosen date
  const effectivePeriod: PeriodKey =
    activePeriod !== 'all' && (groups[activePeriod]?.length ?? 0) === 0 ? 'all' : activePeriod;

  const visiblePeriods =
    effectivePeriod === 'all'
      ? availablePeriods
      : availablePeriods.filter((period) => period.key === effectivePeriod);

  return (
    <div className="space-y-4">
      {availablePeriods.length > 1 && (
        <div
          role="tablist"
          aria-label="Filter slots by time of day"
          className="no-scrollbar -mx-1 flex snap-x gap-1.5 overflow-x-auto px-1 pb-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={effectivePeriod === 'all'}
            onClick={() => setActivePeriod('all')}
            className={cn(
              'inline-flex min-h-11 shrink-0 snap-start items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              effectivePeriod === 'all'
                ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                : 'border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground'
            )}
          >
            All slots
            <span
              className={cn(
                'rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums',
                effectivePeriod === 'all' ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-muted-foreground'
              )}
            >
              {slots.filter((s) => s.status === 'available').length}
            </span>
          </button>

          {availablePeriods.map((period) => {
            const periodSlots = groups[period.key] || [];
            const openCount = periodSlots.filter((s) => s.status === 'available').length;
            const isSelected = effectivePeriod === period.key;
            const Icon = period.icon;
            return (
              <button
                key={period.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActivePeriod(period.key)}
                className={cn(
                  'inline-flex min-h-11 shrink-0 snap-start items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isSelected
                    ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                    : 'border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground'
                )}
              >
                <Icon className="size-3.5 shrink-0" aria-hidden />
                {period.label}
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums',
                    isSelected ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-muted-foreground'
                  )}
                >
                  {openCount}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {visiblePeriods.map((period) => {
        const list = groups[period.key] || [];
        if (list.length === 0) return null;
        const durationLabel = list[0]?.duration_minutes ? `${list[0].duration_minutes} min` : null;
        const openInPeriod = list.filter((s) => s.status === 'available').length;
        return (
          <div key={period.key}>
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h3
                id={`booking-period-${period.key}`}
                className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground"
              >
                <period.icon className="size-3.5 text-primary" aria-hidden /> {period.label}
              </h3>
              <span className="text-[11px] font-medium tabular-nums text-muted-foreground">
                {openInPeriod} open{durationLabel ? ` · ${durationLabel}` : ''}
              </span>
            </div>

            <div
              role="group"
              aria-labelledby={`booking-period-${period.key}`}
              className="grid grid-cols-2 gap-2 min-[375px]:gap-2.5 sm:grid-cols-3 xl:grid-cols-4"
            >
              {list.map((slot) => {
                const active = selectedIds.has(slot.slot_id);
                const unavailable = slot.status !== 'available';
                const statusText = unavailable ? SLOT_STATUS_LABEL[slot.status] : '';

                const cardClasses = active
                  ? 'border-2 border-primary bg-primary/10 text-foreground shadow-sm ring-1 ring-primary/20'
                  : slot.status === 'available'
                    ? 'border border-emerald-500/30 bg-background text-foreground hover:border-primary hover:bg-primary/[0.04] active:scale-[0.98]'
                    : slot.status === 'held'
                      ? 'cursor-not-allowed border border-amber-500/45 bg-amber-500/12 text-amber-800 dark:border-amber-400/40 dark:bg-amber-500/15 dark:text-amber-300'
                      : slot.status === 'blocked'
                        ? 'cursor-not-allowed border border-rose-500/35 bg-rose-500/10 text-rose-700 dark:border-rose-400/35 dark:bg-rose-500/15 dark:text-rose-300'
                        : slot.status === 'booked'
                          ? 'cursor-not-allowed border border-slate-300/80 bg-slate-200/70 text-slate-600 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-400'
                          : 'cursor-not-allowed border border-border/50 bg-muted/35 text-muted-foreground/75 opacity-60';

                return (
                  <button
                    key={slot.slot_id}
                    id={`slot-${slot.slot_id}`}
                    type="button"
                    disabled={unavailable}
                    data-slot-status={slot.status}
                    onClick={() => onTap(slot)}
                    aria-pressed={active}
                    aria-label={`${slotRange(slot)}, ${formatPaiseToRupees(slot.price_paise)}, ${
                      active ? 'selected' : unavailable ? statusText : 'available'
                    }${slot.is_peak_hour ? ', peak rate' : ''}`}
                    className={cn(
                      'relative flex min-h-[78px] flex-col justify-between rounded-2xl px-2.5 py-2.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card min-[375px]:px-3',
                      cardClasses
                    )}
                  >
                    <span className="flex w-full items-center justify-between gap-1.5">
                      <span className="whitespace-nowrap font-mono text-[13px] font-bold tracking-tight tabular-nums">
                        {timeLabel(slot.start_time)}
                      </span>
                      {active ? (
                        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-xs">
                          <Check className="size-3 stroke-[3]" aria-hidden />
                        </span>
                      ) : unavailable ? (
                        <SlotStatusIcon status={slot.status} />
                      ) : (
                        <span
                          className="size-2 shrink-0 rounded-full bg-emerald-500"
                          aria-hidden
                        />
                      )}
                    </span>

                    <div className="mt-1.5 flex items-baseline justify-between gap-1">
                      <span
                        className={cn(
                          'truncate tabular-nums',
                          unavailable
                            ? 'text-[11px] font-bold uppercase tracking-wider'
                            : 'text-sm font-bold text-foreground'
                        )}
                      >
                        {unavailable ? statusText : formatPaiseToRupees(slot.price_paise)}
                      </span>

                      {!unavailable && slot.is_peak_hour && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                          <Sparkles className="size-2.5" aria-hidden /> Peak
                        </span>
                      )}
                    </div>

                    {!unavailable && (slot.original_price_paise || slot.promotion_discount_paise) && (
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[10px] font-medium">
                        {slot.original_price_paise && (
                          <s className="tabular-nums text-muted-foreground/75">
                            {formatPaiseToRupees(slot.original_price_paise)}
                          </s>
                        )}
                        {slot.promotion_discount_paise && (
                          <span className="font-semibold text-primary">
                            {formatPaiseToRupees(slot.promotion_discount_paise)} off
                          </span>
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      {pastCount > 0 && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowPast((prev) => !prev)}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
          >
            <Clock className="size-3.5" aria-hidden />
            {showPast ? `Hide ${pastCount} past slots` : `Show ${pastCount} earlier (past) slots`}
          </button>
        </div>
      )}
    </div>
  );
}

export function SlotLegend({ slots }: { slots: Slot[] }) {
  const hasHeld = slots.some((slot) => slot.status === 'held');
  const hasBooked = slots.some((slot) => slot.status === 'booked');
  const hasBlocked = slots.some((slot) => slot.status === 'blocked');
  const hasPeak = slots.some((slot) => slot.status === 'available' && slot.is_peak_hour);

  return (
    <div
      aria-label="Slot status legend"
      className="flex flex-wrap items-center gap-x-3.5 gap-y-2 rounded-xl border border-border/70 bg-muted/30 px-3 py-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground"
    >
      <span className="inline-flex items-center gap-1.5">
        <span className="size-2.5 rounded-full bg-emerald-500" aria-hidden /> Available
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="size-2.5 rounded-sm border-2 border-primary bg-primary/20" aria-hidden /> Selected
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span
          className={cn(
            'size-2.5 rounded-sm border border-slate-400/70 bg-slate-300/75 dark:border-slate-600 dark:bg-slate-700',
            !hasBooked && 'opacity-70'
          )}
          aria-hidden
        />{' '}
        Booked
      </span>
      {(hasHeld || true) && (
        <span className="inline-flex items-center gap-1.5">
          <span
            className={cn(
              'size-2.5 rounded-sm border border-amber-500/60 bg-amber-500/20',
              !hasHeld && 'opacity-70'
            )}
            aria-hidden
          />{' '}
          On hold
        </span>
      )}
      {(hasBlocked || true) && (
        <span className="inline-flex items-center gap-1.5">
          <span
            className={cn(
              'size-2.5 rounded-sm border border-rose-500/50 bg-rose-500/15',
              !hasBlocked && 'opacity-70'
            )}
            aria-hidden
          />{' '}
          Blocked
        </span>
      )}
      {hasPeak && (
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-amber-500" aria-hidden /> Peak rate
        </span>
      )}
    </div>
  );
}

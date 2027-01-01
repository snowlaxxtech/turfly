'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { MomentumStrip } from '@/components/ui/MomentumStrip';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import { cn } from '@/lib/utils';
import { dateLabel, dayStatusLabel, summarizeDay } from './dates';
import type { DayAvailability } from './types';

export function DateRail({
  days,
  date,
  availability,
  weekOffset,
  maxWeekOffset,
  onPrev,
  onNext,
  onSelect,
}: {
  days: { key: string; date: Date }[];
  date: string;
  availability: Record<string, DayAvailability>;
  weekOffset: number;
  maxWeekOffset: number;
  onPrev: () => void;
  onNext: () => void;
  onSelect: (date: string) => void;
}) {
  const first = days[0]?.key;
  const last = days[days.length - 1]?.key;

  const quickPicks = React.useMemo(() => {
    const now = new Date();
    const toKey = (offsetDays: number) => {
      const d = new Date(now.getTime() + offsetDays * 86_400_000);
      return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    };
    const todayKey = toKey(0);
    const tomorrowKey = toKey(1);
    // Find upcoming Saturday (day 6)
    const todayDow = new Date(`${todayKey}T12:00:00Z`).getUTCDay();
    const daysToSat = (6 - todayDow + 7) % 7;
    const weekendKey = toKey(daysToSat === 0 ? 0 : daysToSat);
    return [
      { label: 'Today', key: todayKey },
      { label: 'Tomorrow', key: tomorrowKey },
      ...(weekendKey !== todayKey && weekendKey !== tomorrowKey
        ? [{ label: 'Saturday', key: weekendKey }]
        : []),
    ];
  }, []);

  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">Choose a date</legend>
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p id="booking-date-label" className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Date
          </p>
          <p className="truncate text-[11px] font-medium text-muted-foreground">
            {first ? dateLabel(first, { day: 'numeric', month: 'short' }) : ''} to{' '}
            {last ? dateLabel(last, { day: 'numeric', month: 'short' }) : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {quickPicks.map((pick) => {
            const isPicked = date === pick.key;
            return (
              <button
                key={pick.key}
                type="button"
                onClick={() => onSelect(pick.key)}
                className={cn(
                  'bt-toggle-squash min-h-11 rounded-full border px-3 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-9 sm:text-[11px]',
                  isPicked
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground'
                )}
              >
                {pick.label}
              </button>
            );
          })}
        </div>
        <div className="flex shrink-0 gap-1.5">
          <button
            type="button"
            aria-label="Previous week"
            disabled={weekOffset === 0}
            onClick={onPrev}
            className="grid size-11 place-items-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Next week"
            disabled={weekOffset >= maxWeekOffset}
            onClick={onNext}
            className="grid size-11 place-items-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
      </div>
      <MomentumStrip className="-mx-1 sm:overflow-visible">
        <div
          key={weekOffset}
          role="group"
          aria-labelledby="booking-date-label"
          className="flex snap-x snap-mandatory gap-1.5 px-1 pb-1 min-[375px]:gap-2 sm:grid sm:grid-cols-7"
        >
        {days.map((day) => {
          const active = day.key === date;
          const summary = summarizeDay(availability[day.key]);
          const daySlots = availability[day.key]?.slots || [];
          const label = dateLabel(day.key, { weekday: 'long', day: 'numeric', month: 'long' });
          const statusLabel =
            summary.status === 'open'
              ? `${summary.open} ${summary.open === 1 ? 'slot' : 'slots'} open${
                  summary.from === null ? '' : ` from ${formatPaiseToRupees(summary.from)}`
                }`
              : summary.status === 'loading'
                ? 'availability loading'
                : summary.status === 'error'
                  ? 'availability unavailable'
                  : summary.status === 'past'
                    ? 'no slots left'
                    : summary.status === 'full'
                      ? 'fully booked'
                      : summary.status === 'unavailable'
                        ? 'no open slots'
                        : 'closed';

          return (
            <button
              key={day.key}
              type="button"
              onClick={() => onSelect(day.key)}
              aria-pressed={active}
              aria-label={`${label}, ${statusLabel}`}
              className={cn(
                'flex min-h-[86px] min-w-[70px] flex-1 snap-start flex-col items-center justify-center rounded-md border px-1 py-2 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card min-[375px]:min-w-[78px] min-[375px]:px-1.5 sm:min-w-0',
                active
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground'
              )}
            >
              <span className="text-[9px] font-bold uppercase tracking-wide opacity-70">
                {dateLabel(day.key, { weekday: 'short' })}
              </span>
              <span className="mt-0.5 font-display text-lg font-semibold leading-none tabular-nums">
                {dateLabel(day.key, { day: 'numeric' })}
              </span>
              <span
                className={cn(
                  'mt-1 text-[9px] font-semibold uppercase tracking-[0.06em]',
                  active ? 'text-primary-foreground/75' : 'text-muted-foreground/75'
                )}
              >
                {dayStatusLabel(summary)}
              </span>
              {summary.status === 'open' && summary.from !== null && (
                <span
                  className={cn(
                    'mt-0.5 text-[10px] font-semibold tabular-nums',
                    active ? 'text-primary-foreground/85' : 'text-foreground'
                  )}
                >
                  {formatPaiseToRupees(summary.from)}
                </span>
              )}
              {summary.status === 'open' && daySlots.length > 0 && (
                <span className="mt-1 flex h-2 w-full max-w-[54px] items-end gap-[2px]" aria-hidden>
                  {daySlots.slice(0, 14).map((slot) => (
                    <span
                      key={slot.slot_id}
                      className={cn(
                        'min-w-0 flex-1 rounded-[1px]',
                        slot.status !== 'available'
                          ? active
                            ? 'bg-primary-foreground/20'
                            : 'bg-muted-foreground/20'
                          : active
                            ? slot.is_peak_hour
                              ? 'bg-primary-foreground/90'
                              : 'bg-primary-foreground/55'
                            : slot.is_peak_hour
                              ? 'bg-amber-400/80'
                              : 'bg-primary/35'
                      )}
                      style={{ height: slot.status === 'available' ? '100%' : '42%' }}
                    />
                  ))}
                </span>
              )}
            </button>
          );
        })}
        </div>
      </MomentumStrip>
    </fieldset>
  );
}

'use client';

import * as React from 'react';
import { Ban, Check, PhoneCall, Plus, UserCheck, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type WeeklyCellKind = 'online' | 'walk_in' | 'phone' | 'open' | 'blocked';

export interface WeeklyGridCellData {
  dayIndex: number; // 0 = Mon .. 6 = Sun
  dateIso?: string;
  hour: number; // 5..25 (24 = 12 AM, 25 = 1 AM)
  kind: WeeklyCellKind;
  label?: string;
  bookingCode?: string;
  pricePaise?: number;
}

export interface WeeklySlotGridProps {
  title?: string;
  bandLabel?: string;
  days?: Array<{ short: string; dateIso?: string }>;
  hours?: number[];
  cells?: WeeklyGridCellData[];
  interactiveDemo?: boolean;
  onCellAction?: (payload: {
    dayIndex: number;
    dateIso?: string;
    hour: number;
    currentKind: WeeklyCellKind;
    action: 'walk_in' | 'phone' | 'blocked' | 'open';
  }) => void;
  className?: string;
}

const DEFAULT_DAYS = [
  { short: 'Mon' },
  { short: 'Tue' },
  { short: 'Wed' },
  { short: 'Thu' },
  { short: 'Fri' },
  { short: 'Sat' },
  { short: 'Sun' },
];

const BANDS = [
  { id: 'evening', label: 'Evening', hours: [17, 18, 19, 20, 21, 22] },
  { id: 'morning', label: 'Morning', hours: [6, 7, 8, 9, 10, 11] },
  { id: 'afternoon', label: 'Afternoon', hours: [12, 13, 14, 15, 16] },
  { id: 'late', label: 'Late Night', hours: [22, 23, 24, 25] },
] as const;

function formatHourShort(hour: number): string {
  const normalized = ((hour % 24) + 24) % 24;
  if (normalized === 0) return '12 AM';
  if (normalized === 12) return '12 PM';
  return normalized > 12 ? `${normalized - 12} PM` : `${normalized} AM`;
}

// Seed data matching the owner weekly schedule rhythm for showcase previews
const SHOWCASE_SEED: Record<string, WeeklyCellKind> = {
  '1-17': 'walk_in',
  '3-17': 'online',
  '5-17': 'online',
  '6-17': 'online',
  '0-18': 'walk_in',
  '1-18': 'online',
  '3-18': 'phone',
  '4-18': 'online',
  '5-18': 'walk_in',
  '6-18': 'phone',
  '0-19': 'online',
  '1-19': 'phone',
  '2-19': 'walk_in',
  '3-19': 'online',
  '4-19': 'walk_in',
  '5-19': 'phone',
  '6-19': 'online',
  '0-20': 'phone',
  '1-20': 'online',
  '2-20': 'online',
  '3-20': 'walk_in',
  '4-20': 'online',
  '5-20': 'online',
  '6-20': 'walk_in',
  '2-21': 'walk_in',
  '3-21': 'blocked',
  '4-21': 'phone',
  '6-21': 'online',
  '3-22': 'blocked',
  '5-22': 'walk_in',
  '5-7': 'online',
  '6-7': 'online',
  '5-8': 'online',
  '6-8': 'walk_in',
  '4-23': 'online',
  '5-23': 'online',
  '5-24': 'walk_in',
};

function cellVisual(kind: WeeklyCellKind): { letter: string; className: string; aria: string } {
  switch (kind) {
    case 'online':
      return {
        letter: 'O',
        className: 'border-[#c9f16c] bg-[#c9f16c] text-[#0b160d] font-extrabold shadow-xs',
        aria: 'Online booking',
      };
    case 'walk_in':
      return {
        letter: 'W',
        className: 'border-[#5a7d28] bg-[#1b2914] text-[#c9f16c] font-bold',
        aria: 'Walk-in booking',
      };
    case 'phone':
      return {
        letter: 'P',
        className: 'border-slate-600/60 bg-[#20272c] text-[#93c5fd] font-bold',
        aria: 'Phone booking',
      };
    case 'blocked':
      return {
        letter: '',
        className:
          'border-white/10 bg-[repeating-linear-gradient(-45deg,rgba(255,255,255,0.03),rgba(255,255,255,0.03)_5px,rgba(255,255,255,0.09)_5px,rgba(255,255,255,0.09)_10px)] text-white/40',
        aria: 'Blocked for maintenance',
      };
    default:
      return {
        letter: '',
        className: 'border-white/[0.08] bg-white/[0.04] text-white/40 hover:border-[#c9f16c]/50 hover:bg-white/[0.08]',
        aria: 'Open slot',
      };
  }
}

export function WeeklySlotGrid({
  title = 'This week · Ground 1',
  bandLabel,
  days = DEFAULT_DAYS,
  hours,
  cells,
  interactiveDemo = false,
  onCellAction,
  className,
}: WeeklySlotGridProps) {
  const [bandId, setBandId] = React.useState<(typeof BANDS)[number]['id']>('evening');
  const [demoOverrides, setDemoOverrides] = React.useState<Record<string, WeeklyCellKind>>({});
  const [activeTarget, setActiveTarget] = React.useState<{
    dayIndex: number;
    dateIso?: string;
    hour: number;
    kind: WeeklyCellKind;
  } | null>(null);

  const activeBand = BANDS.find((b) => b.id === bandId) ?? BANDS[0];
  const visibleHours = hours && hours.length > 0 ? hours : [...activeBand.hours];

  const cellMap = React.useMemo(() => {
    const map = new Map<string, WeeklyGridCellData>();
    if (cells) {
      for (const item of cells) {
        map.set(`${item.dayIndex}-${item.hour}`, item);
      }
    }
    return map;
  }, [cells]);

  const resolveKind = (dayIndex: number, hour: number): WeeklyCellKind => {
    const key = `${dayIndex}-${hour}`;
    if (interactiveDemo && demoOverrides[key]) return demoOverrides[key];
    const real = cellMap.get(key);
    if (real) return real.kind;
    if (interactiveDemo) return SHOWCASE_SEED[key] || 'open';
    return 'open';
  };

  const applyAction = (action: 'walk_in' | 'phone' | 'blocked' | 'open') => {
    if (!activeTarget) return;
    const key = `${activeTarget.dayIndex}-${activeTarget.hour}`;
    if (interactiveDemo) {
      setDemoOverrides((prev) => ({ ...prev, [key]: action }));
    }
    onCellAction?.({
      dayIndex: activeTarget.dayIndex,
      dateIso: activeTarget.dateIso,
      hour: activeTarget.hour,
      currentKind: activeTarget.kind,
      action,
    });
    setActiveTarget(null);
  };

  return (
    <div
      className={cn(
        'overflow-hidden rounded-2xl border border-white/10 bg-[#0d120e] text-[#f3f6f1] shadow-xl',
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3.5 sm:px-5">
        <p className="font-display text-sm font-bold tracking-tight text-white sm:text-base">{title}</p>
        {bandLabel ? (
          <span className="rounded-full border border-white/15 bg-white/[0.05] px-3 py-1 text-[11px] font-semibold text-white/75">
            {bandLabel}
          </span>
        ) : (
          <div className="flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] p-0.5">
            {BANDS.map((band) => (
              <button
                key={band.id}
                type="button"
                onClick={() => {
                  setBandId(band.id);
                  setActiveTarget(null);
                }}
                className={cn(
                  'min-h-8 rounded-full px-2.5 text-[10px] font-semibold transition-colors',
                  bandId === band.id
                    ? 'bg-white/15 text-white'
                    : 'text-white/55 hover:text-white/85'
                )}
              >
                {band.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="overflow-x-auto px-3 py-4 sm:px-5">
        <div className="min-w-[330px]">
          <div className="grid grid-cols-[48px_repeat(7,minmax(0,1fr))] items-center gap-1.5 pb-2 text-center">
            <div className="pe-1 text-end text-[10px] font-bold uppercase tracking-wider text-white/40">
              Time
            </div>
            {days.map((day) => (
              <span key={day.short} className="text-[11px] font-semibold text-white/60">
                {day.short}
              </span>
            ))}
          </div>

          <div className="space-y-1.5">
            {visibleHours.map((hour) => (
              <div
                key={hour}
                className="grid grid-cols-[48px_repeat(7,minmax(0,1fr))] items-center gap-1.5"
              >
                <span className="pe-1 text-end text-[11px] font-medium tabular-nums text-white/50">
                  {formatHourShort(hour)}
                </span>
                {days.map((day, dayIndex) => {
                  const kind = resolveKind(dayIndex, hour);
                  const visual = cellVisual(kind);
                  const isSelected =
                    activeTarget?.dayIndex === dayIndex && activeTarget?.hour === hour;
                  return (
                    <button
                      key={`${day.short}-${hour}`}
                      type="button"
                      onClick={() =>
                        setActiveTarget(
                          isSelected
                            ? null
                            : { dayIndex, dateIso: day.dateIso, hour, kind }
                        )
                      }
                      aria-label={`${day.short} ${formatHourShort(hour)}: ${visual.aria}`}
                      aria-pressed={isSelected}
                      className={cn(
                        'grid h-10 w-full place-items-center rounded-lg border text-xs transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9f16c]',
                        visual.className,
                        isSelected && 'ring-2 ring-white ring-offset-1 ring-offset-[#0d120e]'
                      )}
                    >
                      {visual.letter}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {activeTarget ? (
          <div className="mt-3 rounded-xl border border-white/15 bg-[#141c16] p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-white">
                  {days[activeTarget.dayIndex]?.short} · {formatHourShort(activeTarget.hour)}
                  {cellMap.get(`${activeTarget.dayIndex}-${activeTarget.hour}`)?.label
                    ? ` · ${cellMap.get(`${activeTarget.dayIndex}-${activeTarget.hour}`)?.label}`
                    : ''}
                </p>
                {cellMap.get(`${activeTarget.dayIndex}-${activeTarget.hour}`)?.bookingCode ? (
                  <p className="mt-0.5 font-mono text-[10px] text-[#c9f16c]">
                    Booking {cellMap.get(`${activeTarget.dayIndex}-${activeTarget.hour}`)?.bookingCode}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => setActiveTarget(null)}
                aria-label="Close slot actions"
                className="grid size-8 place-items-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <button
                type="button"
                onClick={() => applyAction('walk_in')}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[#5a7d28] bg-[#1b2914] px-2.5 text-[11px] font-bold text-[#c9f16c] hover:bg-[#24371b]"
              >
                <UserCheck className="size-3.5" aria-hidden /> Walk-in (W)
              </button>
              <button
                type="button"
                onClick={() => applyAction('phone')}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-slate-500/50 bg-[#20272c] px-2.5 text-[11px] font-bold text-[#93c5fd] hover:bg-[#283138]"
              >
                <PhoneCall className="size-3.5" aria-hidden /> Phone (P)
              </button>
              <button
                type="button"
                onClick={() => applyAction('blocked')}
                className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 text-[11px] font-bold text-white/80 hover:bg-white/10"
              >
                <Ban className="size-3.5" aria-hidden /> Block slot
              </button>
              {activeTarget.kind !== 'open' && interactiveDemo ? (
                <button
                  type="button"
                  onClick={() => applyAction('open')}
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-2.5 text-[11px] font-bold text-emerald-300"
                >
                  <Check className="size-3.5" aria-hidden /> Release
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => applyAction('walk_in')}
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-[#c9f16c] px-2.5 text-[11px] font-extrabold text-[#0b160d]"
                >
                  <Plus className="size-3.5" aria-hidden /> Quick hold
                </button>
              )}
            </div>
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/10 pt-3 text-[11px] font-medium text-white/65">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px] bg-[#c9f16c]" aria-hidden /> Online
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px] border border-[#5a7d28] bg-[#1b2914]" aria-hidden /> Walk-in
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px] bg-[#20272c] ring-1 ring-slate-500/50" aria-hidden /> Phone
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px] border border-dashed border-white/30 bg-white/[0.04]" aria-hidden /> Open
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-[3px] border border-white/15 bg-[repeating-linear-gradient(-45deg,rgba(255,255,255,0.08),rgba(255,255,255,0.08)_2px,transparent_2px,transparent_4px)]"
              aria-hidden
            />{' '}
            Blocked
          </span>
        </div>
      </div>
    </div>
  );
}

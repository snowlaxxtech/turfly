'use client';

import * as React from 'react';
import { Check, Loader2, Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface PriceBandRow {
  id: string;
  label: string;
  startTime: string;
  endTime: string;
  defaultPeak?: boolean;
}

export interface DayGroupCol {
  id: 'mon_thu' | 'fri' | 'sat' | 'sun';
  label: string;
  weekdays: number[]; // Postgres 0=Sun..6=Sat
}

export const DEFAULT_DAY_GROUPS: readonly DayGroupCol[] = [
  { id: 'mon_thu', label: 'MON-THU', weekdays: [1, 2, 3, 4] },
  { id: 'fri', label: 'FRI', weekdays: [5] },
  { id: 'sat', label: 'SAT', weekdays: [6] },
  { id: 'sun', label: 'SUN', weekdays: [0] },
] as const;

export const DEFAULT_PRICE_BANDS: readonly PriceBandRow[] = [
  { id: 'morning', label: '6-10 AM', startTime: '06:00', endTime: '10:00' },
  { id: 'midday', label: '10 AM-4 PM', startTime: '10:00', endTime: '16:00' },
  { id: 'sunset', label: '4-7 PM', startTime: '16:00', endTime: '19:00' },
  { id: 'prime', label: '7-11 PM', startTime: '19:00', endTime: '23:00', defaultPeak: true },
  { id: 'late', label: '11 PM-12 AM', startTime: '23:00', endTime: '23:59' },
] as const;

export type PriceMatrixMap = Record<string, number>;

export const DEFAULT_PRICE_MATRIX: PriceMatrixMap = {
  'morning:mon_thu': 800,
  'morning:fri': 800,
  'morning:sat': 1000,
  'morning:sun': 1000,
  'midday:mon_thu': 600,
  'midday:fri': 700,
  'midday:sat': 900,
  'midday:sun': 900,
  'sunset:mon_thu': 1000,
  'sunset:fri': 1200,
  'sunset:sat': 1300,
  'sunset:sun': 1300,
  'prime:mon_thu': 1200,
  'prime:fri': 1400,
  'prime:sat': 1500,
  'prime:sun': 1400,
  'late:mon_thu': 1000,
  'late:fri': 1200,
  'late:sat': 1300,
  'late:sun': 1200,
};

export interface TimeBlockPriceGridProps {
  title?: string;
  includeLateNight?: boolean;
  initialPrices?: Partial<PriceMatrixMap>;
  onSaveCell?: (payload: {
    band: PriceBandRow;
    dayGroup: DayGroupCol;
    priceRupees: number;
  }) => Promise<{ ok: boolean; error?: string }> | void;
  className?: string;
}

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

export function TimeBlockPriceGrid({
  title = 'Price grid · Ground 1',
  includeLateNight = false,
  initialPrices,
  onSaveCell,
  className,
}: TimeBlockPriceGridProps) {
  const [showLate, setShowLate] = React.useState(includeLateNight);
  const [prices, setPrices] = React.useState<PriceMatrixMap>(() => ({
    ...DEFAULT_PRICE_MATRIX,
    ...(initialPrices as PriceMatrixMap | undefined),
  }));
  const [selectedKey, setSelectedKey] = React.useState<string>('prime:sat');
  const [draftValue, setDraftValue] = React.useState<string>(() =>
    String((initialPrices?.['prime:sat'] ?? DEFAULT_PRICE_MATRIX['prime:sat']) || 1500)
  );
  const [saving, setSaving] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const selectedKeyRef = React.useRef(selectedKey);
  selectedKeyRef.current = selectedKey;

  React.useEffect(() => {
    const merged: PriceMatrixMap = {
      ...DEFAULT_PRICE_MATRIX,
      ...(initialPrices as PriceMatrixMap | undefined),
    };
    setPrices(merged);
    setDraftValue(String(merged[selectedKeyRef.current] ?? 1000));
  }, [initialPrices]);

  const visibleBands = React.useMemo(
    () => (showLate ? DEFAULT_PRICE_BANDS : DEFAULT_PRICE_BANDS.slice(0, 4)),
    [showLate]
  );

  const [selectedBandId, selectedDayId] = selectedKey.split(':');
  const selectedBand = DEFAULT_PRICE_BANDS.find((b) => b.id === selectedBandId) ?? DEFAULT_PRICE_BANDS[3];
  const selectedDay = DEFAULT_DAY_GROUPS.find((d) => d.id === selectedDayId) ?? DEFAULT_DAY_GROUPS[2];

  const selectCell = (bandId: string, dayId: DayGroupCol['id']) => {
    const key = `${bandId}:${dayId}`;
    setSelectedKey(key);
    setDraftValue(String(prices[key] ?? 1000));
    setStatusMessage(null);
  };

  const commitValue = async (nextNumeric: number) => {
    const clamped = Math.max(100, Math.min(25000, Math.round(nextNumeric)));
    setPrices((prev) => ({ ...prev, [selectedKey]: clamped }));
    setDraftValue(String(clamped));
    if (!onSaveCell) {
      setStatusMessage(`Updated ${selectedDay.label} (${selectedBand.label}) to ₹${inr.format(clamped)}/hr.`);
      return;
    }
    setSaving(true);
    setStatusMessage(null);
    try {
      const res = await onSaveCell({
        band: selectedBand,
        dayGroup: selectedDay,
        priceRupees: clamped,
      });
      if (res && !res.ok) {
        setStatusMessage(res.error || 'Could not save this price band.');
      } else {
        setStatusMessage(`Saved ₹${inr.format(clamped)}/hr for ${selectedDay.label} · ${selectedBand.label}.`);
      }
    } catch {
      setStatusMessage('Network error while saving price band.');
    } finally {
      setSaving(false);
    }
  };

  const currentDraftNumber = Number(draftValue.replace(/[^0-9]/g, '')) || 0;

  return (
    <div
      className={cn(
        'overflow-hidden rounded-2xl border border-white/10 bg-[#0d120e] text-[#f3f6f1] shadow-xl',
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3.5 sm:px-5">
        <p className="font-display text-sm font-bold tracking-tight text-white sm:text-base">{title}</p>
        <span className="rounded-full border border-[#5a7d28] bg-[#1a2613] px-3 py-1 text-[11px] font-bold text-[#c9f16c]">
          Editing {selectedDay.label} · {selectedBand.label}
        </span>
      </div>

      <div className="overflow-x-auto px-3 py-4 sm:px-5">
        <div className="min-w-[330px]">
          <div className="grid grid-cols-[78px_repeat(4,minmax(0,1fr))] items-center gap-2 pb-2 text-center">
            <div className="text-left text-[10px] font-bold uppercase tracking-[0.12em] text-white/40">
              Time
            </div>
            {DEFAULT_DAY_GROUPS.map((day) => (
              <span
                key={day.id}
                className="text-[10px] font-bold uppercase tracking-[0.12em] text-white/55"
              >
                {day.label}
              </span>
            ))}
          </div>

          <div className="space-y-2">
            {visibleBands.map((band) => (
              <div
                key={band.id}
                className="grid grid-cols-[78px_repeat(4,minmax(0,1fr))] items-center gap-2"
              >
                <span className="text-[11px] font-medium tabular-nums text-white/60">
                  {band.label}
                </span>
                {DEFAULT_DAY_GROUPS.map((day) => {
                  const key = `${band.id}:${day.id}`;
                  const value = prices[key] ?? 1000;
                  const active = selectedKey === key;
                  const isPrimeTier = value >= 1300;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => selectCell(band.id, day.id)}
                      aria-pressed={active}
                      className={cn(
                        'flex min-h-12 w-full items-center justify-center rounded-xl border px-1.5 text-xs font-extrabold tabular-nums transition-all active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c9f16c] sm:text-sm',
                        active
                          ? 'border-2 border-[#c9f16c] bg-[#1f2e17] text-[#d9f99d] shadow-md'
                          : isPrimeTier
                            ? 'border-[#3a4f23] bg-[#172113] text-[#c9f16c] hover:border-[#6f9734]'
                            : 'border-white/[0.09] bg-white/[0.04] text-white hover:border-white/25'
                      )}
                    >
                      ₹{inr.format(value)}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Inline Thumb-Zone Quick Editor */}
        <div className="mt-4 rounded-xl border border-white/12 bg-[#141b16] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Decrease rate by 100 rupees"
                onClick={() => void commitValue(Math.max(100, currentDraftNumber - 100))}
                disabled={saving}
                className="grid size-11 place-items-center rounded-xl border border-white/15 bg-white/[0.05] text-white hover:bg-white/10 disabled:opacity-40"
              >
                <Minus className="size-4" aria-hidden />
              </button>
              <div className="relative">
                <span className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-sm font-bold text-white/60">
                  ₹
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={100}
                  max={25000}
                  step={50}
                  value={draftValue}
                  onChange={(event) => setDraftValue(event.target.value)}
                  aria-label={`Hourly rate for ${selectedDay.label} ${selectedBand.label}`}
                  className="h-11 w-28 rounded-xl border border-white/20 bg-[#0d120e] ps-7 pe-2.5 text-base font-extrabold tabular-nums text-white outline-none focus:border-[#c9f16c] sm:text-sm"
                />
              </div>
              <button
                type="button"
                aria-label="Increase rate by 100 rupees"
                onClick={() => void commitValue(currentDraftNumber + 100)}
                disabled={saving}
                className="grid size-11 place-items-center rounded-xl border border-white/15 bg-white/[0.05] text-white hover:bg-white/10 disabled:opacity-40"
              >
                <Plus className="size-4" aria-hidden />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void commitValue(currentDraftNumber)}
                disabled={saving || currentDraftNumber < 100}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#c9f16c] px-4 text-xs font-extrabold text-[#0b160d] hover:bg-[#d7f789] disabled:opacity-50"
              >
                {saving ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Check className="size-3.5" aria-hidden />}
                {onSaveCell ? 'Save rate' : 'Apply'}
              </button>
              <button
                type="button"
                onClick={() => setShowLate((v) => !v)}
                className="min-h-11 rounded-xl border border-white/15 bg-white/[0.04] px-3 text-[11px] font-semibold text-white/75 hover:text-white"
              >
                {showLate ? 'Hide 11 PM-2 AM' : '+ Late night'}
              </button>
            </div>
          </div>

          {statusMessage ? (
            <p role="status" className="mt-2 text-[11px] font-semibold text-[#c9f16c]">
              {statusMessage}
            </p>
          ) : (
            <p className="mt-2 text-[11px] text-white/55">
              Tap any day/time cell to adjust hourly ₹ pricing. Players see one fixed price the moment they book.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

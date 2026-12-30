'use client';

import * as React from 'react';
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { formatInr } from '@/lib/cash/money';
import { NumberOdometer } from '@/components/ui/NumberOdometer';

export interface OwnerTodayPulseProps {
  confirmedToday: number;
  freeSlots: number;
  totalSlots: number;
  onlinePaise: number;
  cashCounterPaise: number;
  upiCounterPaise: number;
  outstandingPaise: number;
  availabilityUnavailable?: boolean;
  financeUnavailable?: boolean;
}

/**
 * Plain-language visual pulse strip for the Owner Dashboard Overview:
 * Donut gauge for Today's Slots (Booked vs Empty) + clean horizontal stacked
 * bar for Money (Online vs Cash/Counter vs Balance to Collect).
 */
export function OwnerTodayPulseVisual({
  confirmedToday,
  freeSlots,
  totalSlots,
  onlinePaise,
  cashCounterPaise,
  upiCounterPaise,
  outstandingPaise,
  availabilityUnavailable = false,
  financeUnavailable = false,
}: OwnerTodayPulseProps) {
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  const bookedSlots = Math.max(0, totalSlots - freeSlots);
  const effectiveTotal = Math.max(bookedSlots + freeSlots, 1);
  const fillPct = totalSlots > 0 ? Math.round((bookedSlots / totalSlots) * 100) : 0;

  const slotData =
    totalSlots > 0
      ? [
          { name: 'Booked Slots', value: bookedSlots, color: '#0E7A3E' },
          { name: 'Free Slots', value: freeSlots, color: '#E2E8F0' },
        ]
      : [{ name: 'No Slots Today', value: 1, color: '#E2E8F0' }];

  const totalCollectedPaise = onlinePaise + cashCounterPaise + upiCounterPaise;
  const totalExpectedPaise = Math.max(totalCollectedPaise + outstandingPaise, 1);
  const onlinePct = Math.round((onlinePaise / totalExpectedPaise) * 100);
  const counterPct = Math.round(((cashCounterPaise + upiCounterPaise) / totalExpectedPaise) * 100);
  const duePct = Math.max(0, 100 - onlinePct - counterPct);

  return (
    <div className="grid gap-4 border-b border-border bg-background/40 p-4 sm:grid-cols-2 sm:p-5">
      {/* Card 1: Visual Slot Gauge */}
      <div className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4">
        <div className="relative h-24 w-24 shrink-0">
          {mounted ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={slotData}
                  dataKey="value"
                  innerRadius={30}
                  outerRadius={44}
                  startAngle={90}
                  endAngle={-270}
                  stroke="none"
                  isAnimationActive={false}
                >
                  {slotData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => [`${value ?? 0} slots`, '']}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                    fontWeight: 700,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-24 w-24 rounded-full border-8 border-muted" />
          )}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-display text-lg font-bold tabular-nums text-foreground">
              {availabilityUnavailable ? '—' : <NumberOdometer value={`${fillPct}%`} />}
            </span>
            <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
              Full
            </span>
          </div>
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="text-xs font-bold text-foreground">Today&apos;s Turf Slots</p>
          {availabilityUnavailable ? (
            <p className="text-xs text-muted-foreground">Slot counts need View Bookings permission.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-sm font-bold text-primary tabular-nums">
                  ● <NumberOdometer value={confirmedToday} /> Booked
                </span>
                <span className="text-sm font-semibold text-muted-foreground tabular-nums">
                  ○ <NumberOdometer value={freeSlots} /> Empty
                </span>
              </div>
              <p className="text-[11px] leading-4 text-muted-foreground">
                Out of {effectiveTotal === 1 && totalSlots === 0 ? 0 : totalSlots} total slots today
              </p>
            </>
          )}
        </div>
      </div>

      {/* Card 2: Visual Money Breakdown */}
      <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-foreground">Today&apos;s Money</p>
            <p className="mt-0.5 font-display text-2xl font-bold tabular-nums text-foreground">
              {financeUnavailable ? 'Needs finance' : <NumberOdometer value={formatInr(totalCollectedPaise, 0)} />}
            </p>
          </div>
          {!financeUnavailable && outstandingPaise > 0 && (
            <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold tabular-nums text-amber-800 dark:text-amber-300">
              {formatInr(outstandingPaise, 0)} due at gate
            </span>
          )}
        </div>

        {!financeUnavailable && (
          <div className="mt-3 space-y-2">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
              {onlinePaise > 0 && (
                <div
                  className="h-full bg-[#0E7A3E]"
                  style={{ width: `${Math.max(4, onlinePct)}%` }}
                  title={`Online UPI: ${formatInr(onlinePaise, 0)}`}
                />
              )}
              {cashCounterPaise + upiCounterPaise > 0 && (
                <div
                  className="h-full bg-[#2563EB]"
                  style={{ width: `${Math.max(4, counterPct)}%` }}
                  title={`Counter Cash & UPI: ${formatInr(cashCounterPaise + upiCounterPaise, 0)}`}
                />
              )}
              {outstandingPaise > 0 && (
                <div
                  className="h-full bg-[#F59E0B]"
                  style={{ width: `${Math.max(4, duePct)}%` }}
                  title={`To collect at gate: ${formatInr(outstandingPaise, 0)}`}
                />
              )}
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1.5 text-foreground tabular-nums">
                <span className="size-2 rounded-full bg-[#0E7A3E]" /> Online: {formatInr(onlinePaise, 0)}
              </span>
              <span className="inline-flex items-center gap-1.5 text-foreground tabular-nums">
                <span className="size-2 rounded-full bg-[#2563EB]" /> Gate Cash/UPI:{' '}
                {formatInr(cashCounterPaise + upiCounterPaise, 0)}
              </span>
              {outstandingPaise > 0 && (
                <span className="inline-flex items-center gap-1.5 text-amber-800 dark:text-amber-300 tabular-nums">
                  <span className="size-2 rounded-full bg-[#F59E0B]" /> Due: {formatInr(outstandingPaise, 0)}
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

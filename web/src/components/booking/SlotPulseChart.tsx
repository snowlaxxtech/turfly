'use client';

import * as React from 'react';
import { Moon, Sun, Sunset } from 'lucide-react';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import { cn } from '@/lib/utils';
import { timeLabel } from './dates';
import type { Slot } from './types';

const STATUS_CLASS: Record<Slot['status'], string> = {
  available: 'bg-primary/35',
  held: 'bg-amber-600/35',
  booked: 'bg-muted-foreground/20',
  blocked: 'bg-muted-foreground/15',
  past: 'bg-muted-foreground/12',
};

export function SlotPulseChart({
  slots,
  selectedIds,
}: {
  slots: Slot[];
  selectedIds: Set<string>;
}) {
  const available = slots.filter((slot) => slot.status === 'available');
  const selected = slots.filter((slot) => selectedIds.has(slot.slot_id));
  const maxPrice = Math.max(...slots.map((slot) => slot.price_paise), 1);
  const minOpen = available.length > 0 ? Math.min(...available.map((slot) => slot.price_paise)) : null;
  const first = slots[0];
  const last = slots[slots.length - 1];
  const summary =
    selected.length > 0
      ? `${selected.length} ${selected.length === 1 ? 'slot' : 'slots'} selected, ${formatPaiseToRupees(selected.reduce((sum, slot) => sum + slot.price_paise, 0))}.`
      : `${available.length} open slots${minOpen !== null ? ` from ${formatPaiseToRupees(minOpen)}` : ''}.`;

  if (slots.length < 4) return null;

  return (
    <div className="slot-pulse rounded-xl border border-border bg-gradient-to-b from-card to-background p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            <Sun className="size-3 text-primary" aria-hidden /> Day pulse
          </p>
          <p className="mt-1 text-[11px] font-medium leading-4 text-muted-foreground">{summary}</p>
        </div>
        <span className="rounded-full border border-primary/20 bg-primary/[0.06] px-2 py-1 text-[9px] font-bold text-primary">
          {available.length} open
        </span>
      </div>

      <div className="relative mt-3" role="img" aria-label={summary}>
        <div className="flex h-24 items-end gap-1" aria-hidden>
          {slots.map((slot, index) => {
            const isSelected = selectedIds.has(slot.slot_id);
            const isOpen = slot.status === 'available';
            const height = isSelected || isOpen ? 28 + Math.round((slot.price_paise / maxPrice) * 72) : 20;
            return (
              <span key={slot.slot_id} className="group relative flex h-full min-w-0 flex-1 items-end">
                <span
                  className={cn(
                    'slot-pulse-bar block w-full rounded-t-[4px] transition-all duration-300',
                    isSelected ? 'bg-primary shadow-[0_0_0_1px_hsl(var(--primary))]' : isOpen && slot.is_peak_hour ? 'bg-amber-400/80' : isOpen ? STATUS_CLASS.available : STATUS_CLASS[slot.status]
                  )}
                  style={{ height: `${height}%`, animationDelay: `${index * 32}ms` }}
                />
                {isSelected && <span className="absolute -top-1 left-1/2 size-1 -translate-x-1/2 rounded-full bg-primary" aria-hidden />}
              </span>
            );
          })}
        </div>
        <div className="mt-1 flex items-center justify-between text-[9px] font-semibold text-muted-foreground/70">
          <span>{first ? timeLabel(first.start_time) : ''}</span>
          <span className="inline-flex items-center gap-1">
            <span className="size-1.5 rounded-full bg-amber-400" aria-hidden /> Peak
          </span>
          <span>{last ? timeLabel(last.end_time) : ''}</span>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[9px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <span className="size-2 rounded-sm bg-primary/35" aria-hidden /> Open
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="size-2 rounded-sm bg-amber-400/80" aria-hidden /> Peak
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="size-2 rounded-sm bg-primary" aria-hidden /> Selected
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="size-2 rounded-sm bg-muted-foreground/20" aria-hidden /> Booked
        </span>
        <span className="ml-auto inline-flex items-center gap-1 normal-case tracking-normal">
          {selected.length > 0 ? <Moon className="size-3" aria-hidden /> : <Sunset className="size-3" aria-hidden />}
          {selected.length > 0 ? `${selected.length} selected` : 'Tap a slot below'}
        </span>
      </div>
    </div>
  );
}

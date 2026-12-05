import * as React from 'react';
import { Check, Clock3, LockKeyhole, Minus, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { SlotState } from '@/lib/design/tokens';

const stateStyles: Record<SlotState, string> = {
  available:
    'border-slot-available-border bg-slot-available text-slot-available-foreground hover:border-slot-available-border hover:brightness-[0.98]',
  held: 'border-slot-held-border bg-slot-held text-slot-held-foreground',
  booked: 'border-slot-booked-border bg-slot-booked text-slot-booked-foreground',
  blocked: 'border-slot-blocked-border bg-slot-blocked text-slot-blocked-foreground',
  selected:
    'border-slot-selected-border bg-slot-selected text-slot-selected-foreground ring-2 ring-ring/30 ring-offset-2 ring-offset-background',
};

const stateIcons: Record<SlotState, React.ReactNode> = {
  available: <Check className="size-3.5" aria-hidden />,
  held: <Clock3 className="size-3.5" aria-hidden />,
  booked: <LockKeyhole className="size-3.5" aria-hidden />,
  blocked: <X className="size-3.5" aria-hidden />,
  selected: <Check className="size-3.5" aria-hidden />,
};

const stateLabels: Record<SlotState, string> = {
  available: 'Available',
  held: 'On hold',
  booked: 'Booked',
  blocked: 'Closed',
  selected: 'Selected',
};

export interface SlotChipProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  state?: SlotState;
  time: string;
  price?: string;
  duration?: string;
}

export function SlotChip({
  state = 'available',
  time,
  price,
  duration = '60 min',
  className,
  disabled,
  ...props
}: SlotChipProps) {
  const interactive = state === 'available' || state === 'selected';
  const isDisabled = disabled || !interactive;
  return (
    <button
      type="button"
      disabled={isDisabled}
      aria-pressed={state === 'selected'}
      aria-label={`${time}, ${duration}, ${stateLabels[state]}${price ? `, ${price}` : ''}`}
      className={cn(
        'group flex min-h-[76px] w-full flex-col items-start justify-between rounded-2xl border p-3 text-left transition-[background-color,border-color,box-shadow,transform] duration-150',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        'disabled:cursor-not-allowed disabled:opacity-90',
        interactive && 'active:scale-[0.985]',
        stateStyles[state],
        className
      )}
      {...props}
    >
      <span className="flex w-full items-center justify-between gap-2">
        <span className="text-sm font-bold tabular-nums">{time}</span>
        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.08em]">
          {stateIcons[state]}
          {state !== 'available' && state !== 'selected' ? stateLabels[state] : null}
        </span>
      </span>
      <span className="flex w-full items-end justify-between gap-2">
        <span className="text-[10px] font-semibold">{duration}</span>
        {price ? <span className="text-xs font-black tabular-nums">{price}</span> : null}
      </span>
    </button>
  );
}

export function SlotLegend() {
  const states: SlotState[] = ['available', 'held', 'booked', 'blocked', 'selected'];
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Slot status legend">
      {states.map((state) => (
        <li key={state}>
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold',
              stateStyles[state]
            )}
          >
            {state !== 'selected' ? stateIcons[state] : <Minus className="size-3.5" aria-hidden />}
            {stateLabels[state]}
          </span>
        </li>
      ))}
    </ul>
  );
}

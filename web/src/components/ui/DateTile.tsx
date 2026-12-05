import * as React from 'react';
import { cn } from '@/lib/utils';

export interface DateTileProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  weekday: string;
  day: string;
  month?: string;
  price?: string;
  slots?: number;
  active?: boolean;
}

export function DateTile({
  weekday,
  day,
  month,
  price,
  slots,
  active,
  className,
  disabled,
  ...props
}: DateTileProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      className={cn(
        'flex min-h-[88px] min-w-[76px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl border px-2 py-3 text-center transition-[background-color,border-color,color,box-shadow] duration-150',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        'disabled:cursor-not-allowed disabled:opacity-45',
        active
          ? 'border-primary bg-primary text-primary-foreground shadow-sm'
          : 'border-border bg-card text-foreground hover:border-primary/40',
        className
      )}
      {...props}
    >
      <span className={cn('text-[9px] font-black uppercase tracking-[0.12em]', active ? 'opacity-100' : 'text-muted-foreground')}>
        {weekday}
      </span>
      <span className="font-display text-xl font-bold leading-none tabular-nums">{day}</span>
      {month ? <span className={cn('text-[9px] font-bold uppercase', active ? 'opacity-100' : 'text-muted-foreground')}>{month}</span> : null}
      {typeof slots === 'number' ? (
        <span className={cn('mt-1 text-[9px] font-semibold', active ? 'opacity-100' : 'text-muted-foreground')}>
          {slots} {slots === 1 ? 'slot' : 'slots'}
        </span>
      ) : price ? (
        <span className={cn('mt-1 text-[10px] font-black tabular-nums', active ? 'opacity-100' : 'text-primary')}>{price}</span>
      ) : null}
    </button>
  );
}

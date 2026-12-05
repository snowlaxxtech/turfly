import * as React from 'react';
import { cn } from '@/lib/utils';

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export interface PriceTagProps extends React.HTMLAttributes<HTMLSpanElement> {
  amountPaise: number;
  originalPaise?: number;
  suffix?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function PriceTag({
  amountPaise,
  originalPaise,
  suffix = '/ hr',
  size = 'md',
  className,
  ...props
}: PriceTagProps) {
  const showOriginal = typeof originalPaise === 'number' && originalPaise > amountPaise;
  return (
    <span className={cn('inline-flex flex-wrap items-baseline gap-x-1.5', className)} {...props}>
      <span
        className={cn(
          'font-black tabular-nums tracking-[-0.03em]',
          size === 'sm' && 'text-sm',
          size === 'md' && 'text-lg',
          size === 'lg' && 'text-2xl'
        )}
      >
        {inr.format(Math.max(0, amountPaise) / 100)}
      </span>
      {suffix ? <span className="text-[10px] font-semibold text-muted-foreground">{suffix}</span> : null}
      {showOriginal ? (
        <span className="text-[10px] font-semibold text-muted-foreground line-through tabular-nums">
          {inr.format(originalPaise / 100)}
        </span>
      ) : null}
    </span>
  );
}

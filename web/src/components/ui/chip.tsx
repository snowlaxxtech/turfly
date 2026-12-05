import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const chipVariants = cva(
  'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-[background-color,border-color,color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        outline: 'border-border bg-transparent text-muted-foreground hover:border-primary/40 hover:text-foreground',
        muted: 'border-transparent bg-muted text-muted-foreground',
        available: 'border-slot-available-border bg-slot-available text-slot-available-foreground',
        selected: 'border-slot-selected-border bg-slot-selected text-slot-selected-foreground',
      },
    },
    defaultVariants: { variant: 'outline' },
  }
);

export interface ChipProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof chipVariants> {
  active?: boolean;
}

export function Chip({ className, variant, active, ...props }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(chipVariants({ variant: active ? 'selected' : variant }), className)}
      {...props}
    />
  );
}

export { chipVariants };

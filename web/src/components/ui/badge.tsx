import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.1em] transition-colors',
  {
    variants: {
      variant: {
        default: 'border-primary/25 bg-primary/10 text-primary',
        secondary: 'border-border bg-secondary text-secondary-foreground',
        outline: 'border-border text-muted-foreground',
        warn: 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400',
        danger: 'border-destructive/25 bg-destructive/10 text-destructive',
        glass: 'border-white/12 bg-white/[0.06] text-emerald-200 backdrop-blur',
        lime: 'border-lime-500/30 bg-lime-400/10 text-lime-700 dark:text-lime-300',
      },
    },
    defaultVariants: { variant: 'default' },
  }
);

function Badge({ className, variant, ...props }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };

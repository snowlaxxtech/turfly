'use client';

import { Printer } from 'lucide-react';
import { cn } from '@/lib/utils';

export function PrintButton({ className }: { className?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={cn(
        'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 text-[11px] font-semibold text-foreground transition-colors hover:border-primary/40 print:hidden',
        className
      )}
    >
      <Printer className="size-3.5" aria-hidden /> Print / save PDF
    </button>
  );
}

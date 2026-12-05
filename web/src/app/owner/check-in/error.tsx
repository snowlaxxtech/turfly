'use client';

import Link from 'next/link';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

export default function CheckInError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="grid min-h-[60vh] place-items-center bg-background px-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
        <p className="font-mono text-[10px] font-black uppercase tracking-[0.24em] text-primary">
          Check-in
        </p>
        <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-foreground">
          The check-in desk could not load
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          No check-in was recorded by this page error. Retry, or use the venue bookings list while
          the check-in desk recovers.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2.5">
          <Button type="button" onClick={reset} variant="premium" className="h-11">
            <RotateCcw aria-hidden />
            Try again
          </Button>
          <Link
            href="/owner/dashboard"
            className={cn(buttonVariants({ variant: 'outline' }), 'h-11')}
          >
            <ArrowLeft aria-hidden />
            Owner overview
          </Link>
        </div>
        {error.digest && (
          <p className="mt-5 font-mono text-[10px] text-muted-foreground/60">
            ref: {error.digest}
          </p>
        )}
      </div>
    </div>
  );
}

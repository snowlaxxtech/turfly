'use client';

import Link from 'next/link';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

export default function StaffError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="grid min-h-[55vh] place-items-center px-2">
      <div className="w-full max-w-md rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center">
        <p className="font-mono text-[11px] font-black uppercase tracking-[0.2em] text-destructive">
          Staff &amp; permissions
        </p>
        <h2 className="mt-2 font-display text-xl font-bold tracking-tight text-foreground">
          The team page could not load
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          No permission or membership change was made by this page error. Retry, or return to the
          venue overview while the staff service recovers.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2.5">
          <Button type="button" onClick={reset} variant="premium" className="min-h-11">
            <RotateCcw aria-hidden />
            Try again
          </Button>
          <Link
            href="/owner/dashboard"
            className={cn(buttonVariants({ variant: 'outline' }), 'min-h-11')}
          >
            <ArrowLeft aria-hidden />
            Owner overview
          </Link>
        </div>
        {error.digest && (
          <p className="mt-4 font-mono text-[11px] text-muted-foreground/70">ref: {error.digest}</p>
        )}
      </div>
    </div>
  );
}

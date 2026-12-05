'use client';

import Link from 'next/link';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

export default function OwnerDashboardError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="grid min-h-[60vh] place-items-center bg-background px-4">
      <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 text-center shadow-sm">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">Owner console</p>
        <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-foreground">The overview could not load</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          No booking or venue data was changed by this error. Retry, or open your venues list while the overview recovers.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2.5">
          <Button type="button" onClick={reset} variant="premium" className="h-11">
            <RotateCcw aria-hidden />
            Try again
          </Button>
          <Link href="/owner/venues" className={cn(buttonVariants({ variant: 'outline' }), 'h-11')}>
            <ArrowLeft aria-hidden />
            My venues
          </Link>
        </div>
      </div>
    </div>
  );
}

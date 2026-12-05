'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

export default function NotificationsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Error boundaries log the boundary error; the UI below never renders PII.
    console.error(error);
  }, [error]);

  return (
    <div className="grid min-h-[70vh] place-items-center bg-background px-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
        <p className="font-mono text-[10px] font-black uppercase tracking-[0.24em] text-primary">
          Notifications
        </p>
        <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-foreground">
          The inbox hit an unexpected error
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Retry the inbox. Booking and payment records are not affected by this view error.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2.5">
          <Button type="button" onClick={reset} variant="premium">
            <RotateCcw aria-hidden />
            Try again
          </Button>
          <Link href="/owner/dashboard" className={cn(buttonVariants({ variant: 'outline' }))}>
            <ArrowLeft aria-hidden />
            Owner overview
          </Link>
        </div>
        {error.digest && (
          <p className="mt-5 font-mono text-[10px] text-muted-foreground/60">ref: {error.digest}</p>
        )}
      </div>
    </div>
  );
}

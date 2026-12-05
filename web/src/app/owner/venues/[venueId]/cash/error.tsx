'use client';

import { Button } from '@/components/ui/Button';

export default function CashError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-8 text-center" role="alert">
      <h2 className="font-display text-lg font-bold text-foreground">Cash &amp; daily closing could not load</h2>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        No closing, handover or settlement data is shown. Retry the page, or check that the owner operations migration is
        applied.
      </p>
      <Button type="button" className="mt-4 h-11" onClick={reset}>
        Retry
      </Button>
    </div>
  );
}

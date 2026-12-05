'use client';

import { Button } from '@/components/ui/Button';

export default function ReviewRequestsError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-8 text-center">
      <h2 className="font-display text-lg font-bold text-foreground">Review requests could not load</h2>
      <p className="mt-1 text-xs text-muted-foreground">No request data is shown. Retry, or check that the review-request migration is applied.</p>
      <Button type="button" className="mt-4" onClick={reset}>Retry</Button>
    </div>
  );
}

'use client';

import { Button } from '@/components/ui/Button';

export default function OverviewError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="rounded-2xl border border-destructive/25 bg-destructive/[0.06] p-5" role="alert">
      <h2 className="font-display text-lg font-bold text-foreground">Platform overview could not load</h2>
      <p className="mt-1 max-w-xl text-xs leading-relaxed text-muted-foreground">
        This page only reads platform data with admin RLS. Nothing was estimated. Try the request again; if it keeps failing,
        check the Supabase connection and recent server logs.
      </p>
      <Button type="button" variant="outline" className="mt-4 h-11" onClick={() => reset()}>
        Try again
      </Button>
    </div>
  );
}

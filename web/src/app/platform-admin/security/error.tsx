'use client';

import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function SecurityError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="space-y-5" role="alert">
      <div className="flex items-start gap-3 rounded-2xl border border-destructive/25 bg-destructive/10 p-4">
        <AlertTriangle className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />
        <div>
          <h2 className="font-display text-lg font-bold text-foreground">
            Security settings could not be loaded
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            No authenticator change was made. Retry the request; if it keeps failing, check the
            Supabase project and Auth MFA configuration.
          </p>
        </div>
      </div>
      <Button type="button" size="lg" onClick={reset}>
        <RefreshCw aria-hidden /> Retry
      </Button>
    </div>
  );
}

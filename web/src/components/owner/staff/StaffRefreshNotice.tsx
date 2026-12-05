'use client';

import * as React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

export default function StaffRefreshNotice({
  title,
  message,
  tone = 'warning',
}: {
  title: string;
  message: string;
  tone?: 'warning' | 'danger';
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();

  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-start',
        tone === 'danger'
          ? 'border-destructive/30 bg-destructive/5'
          : 'border-amber-500/30 bg-amber-500/[0.07]'
      )}
    >
      <AlertTriangle
        className={cn(
          'mt-0.5 size-4 shrink-0',
          tone === 'danger' ? 'text-destructive' : 'text-amber-700 dark:text-amber-400'
        )}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            'text-xs font-bold',
            tone === 'danger' ? 'text-destructive' : 'text-amber-800 dark:text-amber-300'
          )}
        >
          {title}
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{message}</p>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-11 shrink-0 self-start"
        loading={pending}
        onClick={() => startTransition(() => router.refresh())}
      >
        <RefreshCw aria-hidden />
        Retry
      </Button>
    </div>
  );
}

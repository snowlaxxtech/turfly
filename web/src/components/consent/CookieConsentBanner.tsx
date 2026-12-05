'use client';

import * as React from 'react';
import Link from 'next/link';
import { Cookie, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useConsent } from '@/components/consent/ConsentProvider';

export function CookieConsentBanner() {
  const { ready, consent, acceptAnalytics, rejectOptional } = useConsent();
  const [saving, setSaving] = React.useState(false);

  if (!ready || consent) return null;

  const save = async (action: () => Promise<boolean>) => {
    setSaving(true);
    try {
      await action();
    } finally {
      setSaving(false);
    }
  };

  return (
    <aside
      aria-label="Cookie choices"
      className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-3xl rounded-2xl border border-border bg-card p-4 shadow-2xl sm:inset-x-auto sm:right-5 sm:bottom-5 sm:left-5"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <Cookie className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-foreground">Choose what BookTurfly may remember</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Essential cookies keep sign-in, bookings and security working. Analytics helps us find slow or broken pages. Nothing is sold.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => save(acceptAnalytics)} disabled={saving}>Accept analytics</Button>
            <Button size="sm" variant="outline" onClick={() => save(rejectOptional)} disabled={saving}>Essential only</Button>
            <Link href="/cookies" className="inline-flex min-h-11 items-center rounded-lg px-2 text-xs font-bold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              Manage
            </Link>
            <Link href="/privacy" className="inline-flex min-h-11 items-center rounded-lg px-2 text-xs font-bold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              Privacy notice
            </Link>
          </div>
          <p className="mt-2 flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <ShieldCheck className="size-3.5" aria-hidden /> No advertising trackers. No session replay.
          </p>
        </div>
      </div>
    </aside>
  );
}

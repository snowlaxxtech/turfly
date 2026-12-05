'use client';

import * as React from 'react';
import { Check, Cookie, Info } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useConsent } from '@/components/consent/ConsentProvider';

export function CookiePreferences() {
  const { ready, analytics, marketing, save } = useConsent();
  const [analyticsChoice, setAnalyticsChoice] = React.useState(analytics);
  const [marketingChoice, setMarketingChoice] = React.useState(marketing);
  const [status, setStatus] = React.useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  React.useEffect(() => {
    setAnalyticsChoice(analytics);
    setMarketingChoice(marketing);
  }, [analytics, marketing]);

  const onSave = async () => {
    setStatus('saving');
    const ok = await save({ analytics: analyticsChoice, marketing: marketingChoice });
    setStatus(ok ? 'saved' : 'error');
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Cookie className="size-5" aria-hidden /></span>
        <div>
          <h2 className="font-display text-lg font-bold">Cookie preferences</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">Essential storage stays on. Everything else is your choice and can be changed here at any time.</p>
        </div>
      </div>

      <div className="mt-5 divide-y divide-border rounded-xl border border-border">
        <div className="flex items-start justify-between gap-4 p-4">
          <div><p className="text-sm font-bold">Essential</p><p className="mt-1 text-[11px] leading-5 text-muted-foreground">Sign-in, security, booking holds and consent state. These cannot be disabled.</p></div>
          <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-bold text-muted-foreground">Always on</span>
        </div>
        <label className="flex cursor-pointer items-start justify-between gap-4 p-4">
          <span><span className="block text-sm font-bold">Analytics</span><span className="mt-1 block text-[11px] leading-5 text-muted-foreground">Aggregate page speed and error signals. No session replay, no advertising profile.</span></span>
          <input type="checkbox" checked={analyticsChoice} disabled={!ready} onChange={(event) => setAnalyticsChoice(event.target.checked)} className="mt-1 size-5 accent-[#1e5b43]" />
        </label>
        <label className="flex cursor-pointer items-start justify-between gap-4 p-4">
          <span><span className="block text-sm font-bold">Marketing measurement</span><span className="mt-1 block text-[11px] leading-5 text-muted-foreground">Optional campaign attribution. Off by default and never used for ad profiles.</span></span>
          <input type="checkbox" checked={marketingChoice} disabled={!ready} onChange={(event) => setMarketingChoice(event.target.checked)} className="mt-1 size-5 accent-[#1e5b43]" />
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button onClick={onSave} disabled={!ready || status === 'saving'}>{status === 'saving' ? 'Saving' : 'Save choices'}</Button>
        {status === 'saved' ? <span className="inline-flex items-center gap-1 text-xs font-bold text-success"><Check className="size-4" aria-hidden /> Saved</span> : null}
        {status === 'error' ? <span className="text-xs font-bold text-destructive">Could not save. Try again.</span> : null}
      </div>
      <p className="mt-4 flex items-start gap-2 text-[10px] leading-5 text-muted-foreground"><Info className="mt-0.5 size-3.5 shrink-0" aria-hidden /> Withdrawing analytics also stops new analytics events. Existing aggregate reports are not personal profiles.</p>
    </div>
  );
}

'use client';

import * as React from 'react';
import { Clock, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface HoldCountdownBannerProps {
  /** ISO expiry timestamp (if server hold active) or fallback 5-min duration in seconds. */
  expiresAtIso?: string | null;
  defaultSeconds?: number;
  holdId?: string | null;
  onExtended?: (newExpiresAt: string) => void;
  className?: string;
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function HoldCountdownBanner({
  expiresAtIso,
  defaultSeconds = 300,
  holdId,
  onExtended,
  className,
}: HoldCountdownBannerProps) {
  const [targetMs, setTargetMs] = React.useState<number>(() =>
    expiresAtIso ? Date.parse(expiresAtIso) : Date.now() + defaultSeconds * 1000
  );
  const [remaining, setRemaining] = React.useState<number>(defaultSeconds);
  const [extending, setExtending] = React.useState(false);
  const [extendedOnce, setExtendedOnce] = React.useState(false);
  const [extendNotice, setExtendNotice] = React.useState<string | null>(null);

  React.useEffect(() => {
    const parsed = expiresAtIso ? Date.parse(expiresAtIso) : NaN;
    if (Number.isFinite(parsed)) {
      setTargetMs(parsed);
    }
  }, [expiresAtIso]);

  React.useEffect(() => {
    const tick = () => {
      const diff = Math.max(0, Math.ceil((targetMs - Date.now()) / 1000));
      setRemaining(diff);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [targetMs]);

  const handleExtend = async () => {
    if (!holdId || extending || extendedOnce) return;
    setExtending(true);
    setExtendNotice(null);
    try {
      const res = await fetch('/api/v1/booking-holds/extend', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ hold_id: holdId }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        data?: { expires_at?: string };
        error?: { code?: string };
      };
      if (res.ok && json.data?.expires_at) {
        setTargetMs(Date.parse(json.data.expires_at));
        setExtendedOnce(true);
        setExtendNotice('Hold extended by +2 min.');
        onExtended?.(json.data.expires_at);
      } else {
        setExtendNotice(
          json.error?.code === 'slot_has_competing_checkout'
            ? 'Another captain is waiting for this slot.'
            : 'Hold cannot be extended further.'
        );
      }
    } catch {
      setExtendNotice('Could not extend right now.');
    } finally {
      setExtending(false);
    }
  };

  const urgency =
    remaining <= 45
      ? 'border-destructive/40 bg-destructive text-destructive-foreground'
      : remaining <= 120
        ? 'border-amber-500/40 bg-amber-500 text-slate-950'
        : 'border-primary/30 bg-primary text-primary-foreground';

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'bt-island-morph bt-specular flex flex-wrap items-center justify-between gap-2 rounded-full border px-4 py-2.5 shadow-sm sm:rounded-2xl sm:py-3',
        urgency,
        className
      )}
    >
      <div className="flex items-center gap-2.5">
        <Clock className="size-4 shrink-0" aria-hidden />
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-85">
            5-minute active hold
          </p>
          <p className="font-display text-xl font-bold leading-none tabular-nums">
            {formatClock(remaining)} <span className="text-xs font-semibold opacity-90">left</span>
          </p>
        </div>
      </div>

      {holdId && !extendedOnce && remaining <= 150 && remaining > 0 ? (
        <button
          type="button"
          onClick={() => void handleExtend()}
          disabled={extending}
          className="inline-flex min-h-9 items-center gap-1 rounded-full bg-background/20 px-3 text-xs font-bold backdrop-blur-sm transition-colors hover:bg-background/30 disabled:opacity-50"
        >
          <Plus className="size-3.5" aria-hidden />
          {extending ? 'Extending...' : '+2 min'}
        </button>
      ) : (
        <span className="text-[11px] font-semibold opacity-90">
          {extendNotice || 'Locked exclusively for you'}
        </span>
      )}
    </div>
  );
}

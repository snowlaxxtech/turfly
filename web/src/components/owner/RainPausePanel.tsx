'use client';

import * as React from 'react';
import { CloudRain, Loader2, ShieldCheck, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { HoldToConfirmButton } from '@/components/ui/HoldToConfirmButton';

interface CourtItem {
  id: string;
  name: string;
}

export function RainPausePanel({
  venueId,
  date,
  courts,
  onCompleted,
}: {
  venueId: string;
  date: string;
  courts: CourtItem[];
  onCompleted?: () => void;
}) {
  const formRef = React.useRef<HTMLFormElement | null>(null);
  const [open, setOpen] = React.useState(false);
  const [courtId, setCourtId] = React.useState<string>('');
  const [startHour, setStartHour] = React.useState('19:00');
  const [endHour, setEndHour] = React.useState('22:00');
  const [reason, setReason] = React.useState('Heavy monsoon rain pause');
  const [validityDays, setValidityDays] = React.useState(14);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const windowStart = `${date}T${startHour}:00+05:30`;
      const windowEnd = `${date}T${endHour}:00+05:30`;
      const res = await fetch(`/api/owner/venues/${encodeURIComponent(venueId)}/rain-pause`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          court_id: courtId || null,
          window_start: windowStart,
          window_end: windowEnd,
          reason,
          validity_days: validityDays,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        result?: { credits_issued?: number };
      };
      if (!res.ok || !json.ok) {
        setError(json.error || 'Could not trigger rain pause.');
        return;
      }
      const issued = Number(json.result?.credits_issued ?? 0);
      setSuccess(
        `Rain pause applied. ${issued} booking${issued === 1 ? '' : 's'} received ${validityDays}-day reschedule credits with zero cash refund loss.`
      );
      onCompleted?.();
    } catch {
      setError('Network error while triggering rain pause.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border border-sky-500/30 bg-sky-500/[0.05] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-sky-500/15 text-sky-700 dark:text-sky-300">
            <CloudRain className="size-4" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-bold text-foreground">1-Tap Monsoon Rain Pause</p>
            <p className="text-[11px] leading-5 text-muted-foreground">
              Block wet hours and issue automatic 14-day reschedule credits instead of bleeding cash refunds.
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant={open ? 'outline' : 'secondary'}
          size="sm"
          className="min-h-11"
          onClick={() => {
            setOpen((prev) => !prev);
            setError(null);
            setSuccess(null);
          }}
        >
          {open ? 'Close panel' : 'Pause for rain'}
        </Button>
      </div>

      {open ? (
        <form ref={formRef} onSubmit={handleSubmit} className="mt-4 grid gap-3 border-t border-sky-500/20 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Affected court
            </span>
            <select
              value={courtId}
              onChange={(event) => setCourtId(event.target.value)}
              className="h-11 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground sm:text-sm"
            >
              <option value="">All courts</option>
              {courts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Rain window ({date})
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="time"
                value={startHour}
                onChange={(event) => setStartHour(event.target.value)}
                required
                className="h-11 rounded-xl border border-input bg-background px-2 text-base text-foreground sm:text-sm"
              />
              <input
                type="time"
                value={endHour}
                onChange={(event) => setEndHour(event.target.value)}
                required
                className="h-11 rounded-xl border border-input bg-background px-2 text-base text-foreground sm:text-sm"
              />
            </div>
          </label>

          <label className="block">
            <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Credit validity (days)
            </span>
            <select
              value={validityDays}
              onChange={(event) => setValidityDays(Number(event.target.value))}
              className="h-11 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground sm:text-sm"
            >
              <option value={7}>7 days</option>
              <option value={14}>14 days (Recommended)</option>
              <option value={30}>30 days</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Reason shown to captains
            </span>
            <input
              type="text"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={140}
              required
              className="h-11 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground sm:text-sm"
            />
          </label>

          {error ? (
            <p role="alert" className="flex items-center gap-1.5 text-xs font-semibold text-destructive sm:col-span-2 lg:col-span-4">
              <AlertTriangle className="size-4 shrink-0" aria-hidden />
              {error}
            </p>
          ) : null}

          {success ? (
            <p role="status" className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 sm:col-span-2 lg:col-span-4">
              <ShieldCheck className="size-4 shrink-0" aria-hidden />
              {success}
            </p>
          ) : null}

          <div className="sm:col-span-2 lg:col-span-4">
            <HoldToConfirmButton
              disabled={submitting}
              loading={submitting}
              onConfirm={() => formRef.current?.requestSubmit()}
              className="w-full sm:w-auto"
              holdHint="Hold for 0.8s to issue rain credits and pause slots"
            >
              {submitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <CloudRain className="size-4" aria-hidden />}
              {submitting ? 'Issuing credits...' : 'Hold to issue rain credits & block'}
            </HoldToConfirmButton>
          </div>
        </form>
      ) : null}
    </div>
  );
}

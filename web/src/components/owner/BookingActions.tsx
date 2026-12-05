'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { AlertTriangle, CalendarClock, ChevronDown, Wallet, XCircle } from 'lucide-react';
import {
  cancelBookingWithReason,
  rescheduleBookingWithReason,
} from '@/app/owner/venue-actions';
import { collectBookingBalance } from '@/app/owner/cash-actions';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  COLLECTION_METHODS,
  COLLECTION_METHOD_LABELS,
  formatInr,
  isCollectionMethod,
  parseRupeesToPaise,
  validateCollectionAmount,
  type CollectionMethod,
} from '@/lib/cash/money';
import type { CollectBookingResult } from '@/app/owner/cash-actions';

const fieldClass =
  'h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground shadow-sm focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/15';

function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `retry-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function amountText(paise: number): string {
  return String(Math.max(0, paise) / 100);
}

export function BookingCollectForm({
  venueId,
  bookingId,
  outstandingPaise,
  canCollect,
}: {
  venueId: string;
  bookingId: string;
  outstandingPaise: number;
  canCollect: boolean;
}) {
  const [state, action, pending] = useActionState<CollectBookingResult | null, FormData>(
    collectBookingBalance,
    null
  );
  const [amount, setAmount] = React.useState(() => amountText(outstandingPaise));
  const [method, setMethod] = React.useState<CollectionMethod>('cash');
  const [idempotencyKey, setIdempotencyKey] = React.useState('');

  React.useEffect(() => {
    setIdempotencyKey(newIdempotencyKey());
  }, []);

  React.useEffect(() => {
    setAmount(amountText(outstandingPaise));
    setIdempotencyKey(newIdempotencyKey());
  }, [outstandingPaise]);

  if (!canCollect) return null;

  const parsed = parseRupeesToPaise(amount);
  const check = validateCollectionAmount(parsed, outstandingPaise);
  const canSubmit = Boolean(idempotencyKey) && check.ok && !pending;

  return (
    <details className="group w-full rounded-lg border border-border bg-background/60 sm:w-auto">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-[11px] font-semibold text-foreground [&::-webkit-details-marker]:hidden">
        <span className="inline-flex items-center gap-1.5">
          <Wallet className="size-3.5 text-primary" aria-hidden /> Collect balance
        </span>
        <ChevronDown className="size-3.5 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <form action={action} className="space-y-2 border-t border-border p-3">
        <input type="hidden" name="venue_id" value={venueId} />
        <input type="hidden" name="booking_id" value={bookingId} />
        <input type="hidden" name="idempotency_key" value={idempotencyKey} />
        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <Label>Amount (Rs.)</Label>
            <Input
              name="amount_rupees"
              value={amount}
              onChange={(event) => {
                setAmount(event.target.value);
                setIdempotencyKey(newIdempotencyKey());
              }}
              inputMode="decimal"
              className="mt-1"
              required
            />
          </div>
          <div>
            <Label>Method</Label>
            <select
              name="method"
              value={method}
              onChange={(event) => {
                if (!isCollectionMethod(event.target.value)) return;
                setMethod(event.target.value);
                setIdempotencyKey(newIdempotencyKey());
              }}
              className={`${fieldClass} mt-1`}
            >
              {COLLECTION_METHODS.map((value) => (
                <option key={value} value={value}>
                  {COLLECTION_METHOD_LABELS[value]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <Label>Note (optional)</Label>
          <Textarea name="note" maxLength={500} placeholder="Receipt number or part payment" className="mt-1 min-h-[60px] text-xs" />
        </div>
        <p className="text-[10px] leading-relaxed text-muted-foreground">
          {check.ok
            ? `Remaining after this collection: ${formatInr(check.outstandingPaise - check.amountPaise, 2)}`
            : 'Enter an amount up to the remaining balance.'}
        </p>
        {state?.error && (
          <p role="alert" className="flex items-start gap-1.5 text-[10px] font-semibold text-destructive">
            <AlertTriangle className="mt-0.5 size-3 shrink-0" aria-hidden /> {state.error}
          </p>
        )}
        {state?.ok && (
          <p role="status" className="text-[10px] font-semibold text-primary">
            {state.duplicate ? 'Already recorded. No second collection was created.' : 'Collection recorded.'}
          </p>
        )}
        <Button type="submit" size="sm" loading={pending} disabled={!canSubmit}>
          Record {check.ok ? formatInr(check.amountPaise, 2) : 'collection'}
        </Button>
      </form>
    </details>
  );
}

export function BookingCancelForm({
  bookingId,
  canCancel,
}: {
  bookingId: string;
  canCancel: boolean;
}) {
  const [state, action, pending] = useActionState<{ ok?: boolean; error?: string; refund_paise?: number } | null, FormData>(
    cancelBookingWithReason,
    null
  );
  const [reason, setReason] = React.useState('');
  const [confirmed, setConfirmed] = React.useState(false);

  if (!canCancel) return null;

  return (
    <details className="group w-full rounded-lg border border-border bg-background/60 sm:w-auto">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-[11px] font-semibold text-destructive [&::-webkit-details-marker]:hidden">
        <span className="inline-flex items-center gap-1.5">
          <XCircle className="size-3.5" aria-hidden /> Cancel booking
        </span>
        <ChevronDown className="size-3.5 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <form action={action} className="space-y-2 border-t border-border p-3">
        <input type="hidden" name="booking_id" value={bookingId} />
        <div>
          <Label>Reason (required)</Label>
          <Textarea
            name="reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            minLength={3}
            maxLength={300}
            required
            placeholder="Customer called, court unavailable, weather..."
            className="mt-1 min-h-[64px] text-xs"
          />
        </div>
        <label className="flex items-start gap-2 text-[10px] leading-relaxed text-muted-foreground">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)}
            className="mt-0.5 size-4 rounded border-input text-primary"
          />
          I understand this cancels the booking. A paid booking may create a refund record.
        </label>
        {state?.error && (
          <p role="alert" className="flex items-start gap-1.5 text-[10px] font-semibold text-destructive">
            <AlertTriangle className="mt-0.5 size-3 shrink-0" aria-hidden /> {state.error}
          </p>
        )}
        {state?.ok && (
          <p role="status" className="text-[10px] font-semibold text-primary">
            Booking cancelled.
            {typeof state.refund_paise === 'number' && state.refund_paise > 0
              ? ` Refund recorded: ${formatInr(state.refund_paise, 2)}.`
              : ''}
          </p>
        )}
        <Button type="submit" size="sm" variant="destructive" loading={pending} disabled={!confirmed || reason.trim().length < 3}>
          Cancel booking
        </Button>
      </form>
    </details>
  );
}

export function BookingRescheduleForm({
  bookingId,
  defaultDate,
  defaultTime,
  duration,
  canReschedule,
}: {
  bookingId: string;
  defaultDate: string;
  defaultTime: string;
  duration: number;
  canReschedule: boolean;
}) {
  const [state, action, pending] = useActionState<{ ok?: boolean; error?: string } | null, FormData>(
    rescheduleBookingWithReason,
    null
  );

  if (!canReschedule) return null;

  return (
    <details className="group w-full rounded-lg border border-border bg-background/60 sm:w-auto">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-[11px] font-semibold text-foreground [&::-webkit-details-marker]:hidden">
        <span className="inline-flex items-center gap-1.5">
          <CalendarClock className="size-3.5 text-primary" aria-hidden /> Reschedule
        </span>
        <ChevronDown className="size-3.5 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <form action={action} className="space-y-2 border-t border-border p-3">
        <input type="hidden" name="booking_id" value={bookingId} />
        <div className="grid gap-2 sm:grid-cols-3">
          <div>
            <Label>New date</Label>
            <Input name="date" type="date" defaultValue={defaultDate} required className="mt-1" />
          </div>
          <div>
            <Label>Start</Label>
            <Input name="start_time" type="time" defaultValue={defaultTime} required className="mt-1" />
          </div>
          <div>
            <Label>Minutes</Label>
            <Input
              name="duration_minutes"
              type="number"
              min={15}
              max={300}
              step={15}
              defaultValue={duration}
              className="mt-1"
            />
          </div>
        </div>
        <div>
          <Label>Reason (required)</Label>
          <Textarea
            name="reason"
            minLength={3}
            maxLength={300}
            required
            placeholder="Customer request, weather, court issue..."
            className="mt-1 min-h-[60px] text-xs"
          />
          <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
            The current reschedule database function does not store this reason. It is required here for staff accountability.
          </p>
        </div>
        {state?.error && (
          <p role="alert" className="flex items-start gap-1.5 text-[10px] font-semibold text-destructive">
            <AlertTriangle className="mt-0.5 size-3 shrink-0" aria-hidden /> {state.error}
          </p>
        )}
        {state?.ok && <p role="status" className="text-[10px] font-semibold text-primary">Booking moved. Check the new time above.</p>}
        <Button type="submit" size="sm" loading={pending}>
          Move booking
        </Button>
      </form>
    </details>
  );
}

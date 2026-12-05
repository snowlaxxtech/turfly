'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { AlertTriangle, ChevronDown, Info } from 'lucide-react';
import { recordCollection } from '@/app/owner/cash-actions';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { formatIstDateTime } from '@/lib/cash/date';
import {
  COLLECTION_METHODS,
  COLLECTION_METHOD_LABELS,
  formatInr,
  isCollectionMethod,
  parseRupeesToPaise,
  validateCollectionAmount,
  type CollectionMethod,
} from '@/lib/cash/money';
import type { CashActionResult, OutstandingBooking } from '@/lib/cash/types';

function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `retry-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function amountText(paise: number): string {
  return String(Math.max(0, paise) / 100);
}

export function CollectionForm({
  venueId,
  booking,
  canCollect,
  breakdown = true,
}: {
  venueId: string;
  booking: OutstandingBooking;
  canCollect: boolean;
  breakdown?: boolean;
}) {
  const [state, action, pending] = useActionState<CashActionResult | null, FormData>(
    recordCollection,
    null
  );
  const uid = React.useId();
  const amountId = `collection-amount-${uid}`;
  const methodId = `collection-method-${uid}`;
  const noteId = `collection-note-${uid}`;
  const shiftId = `collection-shift-${uid}`;
  const helpId = `collection-help-${uid}`;
  const errorId = `collection-error-${uid}`;

  const [amount, setAmount] = React.useState(() => amountText(booking.outstanding_paise));
  const [method, setMethod] = React.useState<CollectionMethod>('cash');
  const [idempotencyKey, setIdempotencyKey] = React.useState('');

  React.useEffect(() => {
    setIdempotencyKey(newIdempotencyKey());
  }, []);

  React.useEffect(() => {
    setAmount(amountText(booking.outstanding_paise));
    setIdempotencyKey(newIdempotencyKey());
  }, [booking.outstanding_paise]);

  const parsed = parseRupeesToPaise(amount);
  const check = validateCollectionAmount(parsed, booking.outstanding_paise);
  const canSubmit = canCollect && Boolean(idempotencyKey) && check.ok && !pending;

  const help = (() => {
    if (booking.outstanding_paise <= 0) return 'This booking is fully paid.';
    if (amount.trim() === '') return `Balance is ${formatInr(booking.outstanding_paise, 2)}.`;
    if (parsed === null) return 'Use rupees with up to 2 decimal places (no commas).';
    if (!check.ok && check.reason === 'exceeds') {
      return `Amount is higher than the remaining ${formatInr(booking.outstanding_paise, 2)}.`;
    }
    if (!check.ok && check.reason === 'settled') return 'This booking is already fully paid.';
    if (!check.ok) return 'Enter an amount greater than zero.';
    return `Remaining after this collection: ${formatInr(check.outstandingPaise - check.amountPaise, 2)}.`;
  })();

  function updateAmount(next: string) {
    setAmount(next);
    setIdempotencyKey(newIdempotencyKey());
  }

  function updateMethod(next: string) {
    if (!isCollectionMethod(next)) return;
    setMethod(next);
    setIdempotencyKey(newIdempotencyKey());
  }

  return (
    <article className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-black text-primary">{booking.public_code}</span>
            <Badge variant="secondary">{booking.status.replace(/_/g, ' ')}</Badge>
          </div>
          <p className="mt-1 text-xs font-bold text-foreground">{booking.customer_name}</p>
          <p className="text-[10px] text-muted-foreground">{formatIstDateTime(booking.starts_at)}</p>
        </div>
        <div className="text-right">
          <p className="text-[9px] font-black uppercase tracking-[0.14em] text-muted-foreground">Balance</p>
          <p className="font-display text-lg font-bold tabular-nums text-foreground">
            {formatInr(booking.outstanding_paise, 2)}
          </p>
        </div>
      </div>

      <dl className={`mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-[10px] ${breakdown ? 'sm:grid-cols-4' : 'sm:grid-cols-2'}`}>
        <div>
          <dt className="text-muted-foreground">Total</dt>
          <dd className="font-bold tabular-nums text-foreground">{formatInr(booking.total_amount_paise, 2)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Paid</dt>
          <dd className="font-bold tabular-nums text-foreground">{formatInr(booking.collected_paise, 2)}</dd>
        </div>
        {breakdown && (
          <>
            <div>
              <dt className="text-muted-foreground">Online</dt>
              <dd className="font-bold tabular-nums text-foreground">{formatInr(booking.online_collected_paise, 2)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Offline</dt>
              <dd className="font-bold tabular-nums text-foreground">{formatInr(booking.offline_collected_paise, 2)}</dd>
            </div>
          </>
        )}
      </dl>

      {breakdown && booking.refunds_paise > 0 && (
        <p className="mt-2 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
          Refunds recorded: {formatInr(booking.refunds_paise, 2)}
        </p>
      )}

      {!canCollect ? (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-border bg-muted/40 p-3">
          <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Read-only: your role needs <strong>Mark collected</strong> or <strong>Manage bookings</strong> to record a
            collection.
          </p>
        </div>
      ) : booking.outstanding_paise <= 0 ? (
        <p className="mt-3 rounded-xl border border-primary/20 bg-primary/[0.05] p-3 text-[11px] font-semibold text-primary">
          This booking is fully paid.
        </p>
      ) : (
        <details className="group mt-3 rounded-xl border border-border bg-background/60">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-xs font-bold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 [&::-webkit-details-marker]:hidden">
            Record collection
            <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <form action={action} className="space-y-3 border-t border-border p-3">
            <input type="hidden" name="venue_id" value={venueId} />
            <input type="hidden" name="booking_id" value={booking.id} />
            <input type="hidden" name="idempotency_key" value={idempotencyKey} />

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor={amountId}>Amount received (₹)</Label>
                <Input
                  id={amountId}
                  name="amount_rupees"
                  value={amount}
                  onChange={(event) => updateAmount(event.target.value)}
                  inputMode="decimal"
                  pattern="[0-9]+([.][0-9]{1,2})?"
                  maxLength={24}
                  required
                  aria-describedby={`${helpId}${state?.error ? ` ${errorId}` : ''}`}
                  aria-invalid={parsed !== null && !check.ok}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor={methodId}>Method</Label>
                <Select name="method" value={method} onValueChange={updateMethod}>
                  <SelectTrigger id={methodId} className="mt-1" aria-label="Collection method">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {COLLECTION_METHODS.map((value) => (
                      <SelectItem key={value} value={value}>
                        {COLLECTION_METHOD_LABELS[value]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor={shiftId}>Shift reference (optional)</Label>
              <Input
                id={shiftId}
                name="shift_reference"
                maxLength={60}
                autoComplete="off"
                placeholder="Evening shift, Ravi"
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor={noteId}>Note (optional)</Label>
              <Textarea
                id={noteId}
                name="note"
                maxLength={500}
                placeholder="Receipt number, part payment, who received it…"
                className="mt-1 min-h-[72px] text-xs"
              />
            </div>

            <p id={helpId} className="text-[10px] leading-relaxed text-muted-foreground">
              {help}
            </p>

            {state?.error && (
              <p id={errorId} role="alert" className="flex items-start gap-1.5 text-[11px] font-semibold text-destructive">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                {state.error}
              </p>
            )}

            <Button type="submit" className="h-11 w-full sm:w-auto" loading={pending} disabled={!canSubmit}>
              Record {check.ok ? formatInr(check.amountPaise, 2) : 'collection'}
            </Button>
          </form>
        </details>
      )}
    </article>
  );
}

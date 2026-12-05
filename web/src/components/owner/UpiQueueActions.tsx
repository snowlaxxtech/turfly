'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { AlertTriangle, Check, ChevronDown, ShieldCheck } from 'lucide-react';
import { approveUpiPayment, type UpiVerificationResult } from '@/app/owner/cash-actions';
import { rejectUpiAction, type FinanceActionResult } from '@/app/owner/finance-actions';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatInr } from '@/lib/cash/money';

export function UpiApproveForm({
  venueId,
  paymentId,
  canVerify,
}: {
  venueId: string;
  paymentId: string;
  canVerify: boolean;
}) {
  const [state, action, pending] = useActionState<UpiVerificationResult | null, FormData>(
    approveUpiPayment,
    null
  );
  const [reference, setReference] = React.useState('');
  const [confirmed, setConfirmed] = React.useState(false);

  if (!canVerify) {
    return (
      <p className="rounded-lg border border-border bg-muted/40 p-3 text-[10px] leading-relaxed text-muted-foreground">
        Read-only: your role needs <strong>Mark collected</strong> or <strong>Manage bookings</strong> to verify a UPI payment.
      </p>
    );
  }

  return (
    <details className="group rounded-lg border border-border bg-background/60">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-[11px] font-semibold text-foreground [&::-webkit-details-marker]:hidden">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="size-3.5 text-primary" aria-hidden /> Verify UTR
        </span>
        <ChevronDown className="size-3.5 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <form action={action} className="space-y-2 border-t border-border p-3">
        <input type="hidden" name="venue_id" value={venueId} />
        <input type="hidden" name="payment_id" value={paymentId} />
        <div>
          <Label>Bank/UPI UTR reference</Label>
          <Input
            name="reference"
            value={reference}
            onChange={(event) => setReference(event.target.value.replace(/[^A-Za-z0-9]/g, ''))}
            minLength={6}
            maxLength={64}
            pattern="[A-Za-z0-9]{6,64}"
            placeholder="e.g. 123456789012"
            required
            className="mt-1 font-mono"
          />
          <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
            Enter the reference from the venue bank/UPI app. This is not the customer PIN or card data.
          </p>
        </div>
        <div>
          <Label>Note (optional)</Label>
          <Textarea name="note" maxLength={280} placeholder="Who checked the bank statement" className="mt-1 min-h-[56px] text-xs" />
        </div>
        <label className="flex items-start gap-2 text-[10px] leading-relaxed text-muted-foreground">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)}
            className="mt-0.5 size-4 rounded border-input text-primary"
          />
          I have matched this UTR to the amount in the venue account.
        </label>
        {state?.error && (
          <p role="alert" className="flex items-start gap-1.5 text-[10px] font-semibold text-destructive">
            <AlertTriangle className="mt-0.5 size-3 shrink-0" aria-hidden /> {state.error}
          </p>
        )}
        {state?.ok && (
          <p role="status" className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary">
            <Check className="size-3" aria-hidden />
            {state.duplicate
              ? 'This UTR was already verified. No second capture was made.'
              : state.balance_paise && state.balance_paise > 0
                ? `Advance verified. Balance due at venue: ${formatInr(state.balance_paise, 2)}.`
                : 'Payment verified and captured.'}
          </p>
        )}
        <Button
          type="submit"
          size="sm"
          loading={pending}
          disabled={!confirmed || reference.length < 6}
        >
          Approve payment
        </Button>
      </form>
    </details>
  );
}

export function UpiRejectForm({
  venueId,
  paymentId,
  canVerify,
}: {
  venueId: string;
  paymentId: string;
  canVerify: boolean;
}) {
  const [state, action, pending] = useActionState<FinanceActionResult | null, FormData>(
    rejectUpiAction,
    null
  );
  const [reason, setReason] = React.useState('');

  if (!canVerify) return null;

  return (
    <details className="group rounded-lg border border-border bg-background/60">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-[11px] font-semibold text-foreground [&::-webkit-details-marker]:hidden">
        <span className="inline-flex items-center gap-1.5">
          <AlertTriangle className="size-3.5 text-destructive" aria-hidden /> Reject payment
        </span>
        <ChevronDown className="size-3.5 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <form action={action} className="space-y-2 border-t border-border p-3">
        <input type="hidden" name="venue_id" value={venueId} />
        <input type="hidden" name="payment_id" value={paymentId} />
        <div>
          <Label>Reason (optional)</Label>
          <Input
            name="reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={280}
            placeholder="Why this payment is not being accepted"
            className="mt-1"
          />
          <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
            Rejecting marks this manual UPI payment as failed and keeps an audit trail. It does not capture or move money.
          </p>
        </div>
        {state?.error && (
          <p role="alert" className="flex items-start gap-1.5 text-[10px] font-semibold text-destructive">
            <AlertTriangle className="mt-0.5 size-3 shrink-0" aria-hidden /> {state.error}
          </p>
        )}
        {state?.ok && (
          <p role="status" className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary">
            <Check className="size-3" aria-hidden /> Payment rejected.
          </p>
        )}
        <Button type="submit" size="sm" variant="destructive" className="h-11" loading={pending}>
          Reject payment
        </Button>
      </form>
    </details>
  );
}

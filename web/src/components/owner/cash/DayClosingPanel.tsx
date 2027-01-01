'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { AlertTriangle, CheckCircle2, LockKeyhole } from 'lucide-react';
import { approveClosing, closeDay } from '@/app/owner/cash-actions';
import { Button } from '@/components/ui/Button';
import { HoldToConfirmButton } from '@/components/ui/HoldToConfirmButton';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ClosingStatusBadge, CashNotice, MoneyRow } from '@/components/owner/cash/cash-ui';
import { formatDayMonthYear, formatIstDateTime } from '@/lib/cash/date';
import { formatInr, parseRupeesToPaise } from '@/lib/cash/money';
import { calculateVariance, describeVariance } from '@/lib/cash/variance';
import type { CashActionResult, DailyClosingSnapshot } from '@/lib/cash/types';

const CHECKBOX_CLASS =
  'mt-0.5 size-4 shrink-0 rounded border-input text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';

export function DayClosingPanel({
  venueId,
  businessDate,
  expectedCashPaise,
  closing,
  canClose,
  canApprove,
}: {
  venueId: string;
  businessDate: string;
  expectedCashPaise: number;
  closing: DailyClosingSnapshot | null;
  canClose: boolean;
  canApprove: boolean;
}) {
  const uid = React.useId();
  const amountId = `closing-cash-${uid}`;
  const noteId = `closing-note-${uid}`;
  const confirmId = `closing-confirm-${uid}`;
  const approveConfirmId = `closing-approve-confirm-${uid}`;
  const closeErrorId = `closing-error-${uid}`;
  const approveErrorId = `closing-approve-error-${uid}`;

  const [closeState, closeAction, closingPending] = useActionState<CashActionResult | null, FormData>(
    closeDay,
    null
  );
  const [approveState, approveAction, approving] = useActionState<CashActionResult | null, FormData>(
    approveClosing,
    null
  );

  const approveFormRef = React.useRef<HTMLFormElement | null>(null);
  const [actual, setActual] = React.useState('');
  const [confirmed, setConfirmed] = React.useState(false);
  const [approveConfirmed, setApproveConfirmed] = React.useState(false);

  const parsed = parseRupeesToPaise(actual);
  const preview = parsed === null ? null : calculateVariance(parsed, expectedCashPaise);
  const approved = closing?.status === 'approved';
  const submitted = closing?.status === 'submitted';
  const totalsChanged =
    Boolean(closing) &&
    Number(closing?.expected_cash_paise ?? 0) !== Number(expectedCashPaise);
  const canSubmit = canClose && !approved && parsed !== null && confirmed && !closingPending;

  const closeForm = (
    <form action={closeAction} className="space-y-3">
      <input type="hidden" name="venue_id" value={venueId} />
      <input type="hidden" name="business_date" value={businessDate} />

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div>
          <Label htmlFor={amountId}>Counted cash (₹)</Label>
          <Input
            id={amountId}
            name="actual_cash_rupees"
            value={actual}
            onChange={(event) => {
              setActual(event.target.value);
              setConfirmed(false);
            }}
            inputMode="decimal"
            pattern="[0-9]+([.][0-9]{1,2})?"
            maxLength={24}
            placeholder="Enter the physical cash count"
            required
            aria-describedby={`${amountId}-help${closeState?.error ? ` ${closeErrorId}` : ''}`}
            aria-invalid={parsed === null && actual.trim() !== ''}
            className="mt-1"
          />
          <p id={`${amountId}-help`} className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
            Expected cash is {formatInr(expectedCashPaise, 2)} from this venue&apos;s collections and cash expenses.
          </p>
        </div>

        <div className="rounded-xl border border-border bg-background/60 p-3">
          <p className="text-[9px] font-black uppercase tracking-[0.14em] text-muted-foreground">Variance preview</p>
          <p className="mt-1 font-display text-base font-bold tabular-nums text-foreground">
            {preview ? describeVariance(preview) : 'Enter counted cash'}
          </p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            {preview ? `Signed variance: ${formatInr(preview.variancePaise, 2)}` : 'No variance is calculated until you enter a count.'}
          </p>
        </div>
      </div>

      <div>
        <Label htmlFor={noteId}>Closing note (optional)</Label>
        <Textarea
          id={noteId}
          name="note"
          maxLength={500}
          placeholder="Handover, collection timing, discrepancy explanation…"
          className="mt-1 min-h-[72px] text-xs"
        />
      </div>

      <label htmlFor={confirmId} className="flex min-h-11 cursor-pointer items-start gap-2 rounded-xl border border-border bg-background/60 p-3">
        <input
          id={confirmId}
          type="checkbox"
          name="confirm"
          checked={confirmed}
          onChange={(event) => setConfirmed(event.target.checked)}
          className={CHECKBOX_CLASS}
        />
        <span className="text-[11px] leading-relaxed text-muted-foreground">
          I counted the physical cash and confirm {parsed === null ? 'this amount' : formatInr(parsed, 2)}. I understand
          an owner or manager must approve the closing afterwards.
        </span>
      </label>

      {closeState?.error && (
        <p id={closeErrorId} role="alert" className="flex items-start gap-1.5 text-[11px] font-semibold text-destructive">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {closeState.error}
        </p>
      )}

      <Button type="submit" className="h-11 w-full sm:w-auto" loading={closingPending} disabled={!canSubmit}>
        {submitted ? 'Resubmit day closing' : 'Submit day closing'}
      </Button>
    </form>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[9px] font-black uppercase tracking-[0.14em] text-muted-foreground">Day closing</p>
          <p className="mt-1 font-display text-base font-bold text-foreground">{formatDayMonthYear(businessDate)}</p>
        </div>
        <ClosingStatusBadge status={closing?.status ?? null} />
      </div>

      <div>
        <MoneyRow label="Expected cash (current totals)" value={formatInr(expectedCashPaise, 2)} />
        {closing && (
          <>
            <MoneyRow
              label="Counted cash (submitted snapshot)"
              value={formatInr(closing.actual_cash_paise, 2)}
              hint={closing.expected_cash_paise !== expectedCashPaise ? `Snapshot expected was ${formatInr(closing.expected_cash_paise, 2)}.` : undefined}
            />
            <MoneyRow
              label="Variance at submission"
              value={describeVariance(calculateVariance(closing.actual_cash_paise, closing.expected_cash_paise))}
              hint={`Signed variance: ${formatInr(closing.variance_paise, 2)}`}
              emphasis
            />
          </>
        )}
      </div>

      {closing?.submitted_at && (
        <p className="text-[10px] text-muted-foreground">Submitted {formatIstDateTime(closing.submitted_at)}</p>
      )}
      {closing?.approved_at && (
        <p className="text-[10px] text-muted-foreground">Approved {formatIstDateTime(closing.approved_at)}</p>
      )}

      {totalsChanged && (
        <CashNotice tone="warning" title="Totals changed after this closing snapshot">
          The database keeps the submitted expected cash immutable. Current totals differ. {approved ? 'An approved closing cannot be resubmitted.' : 'Resubmit the closing if the new totals are correct.'}
        </CashNotice>
      )}

      {approved ? (
        <CashNotice
          tone="success"
          title="Approved and immutable"
          action={
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-primary">
              <LockKeyhole className="size-3.5" aria-hidden /> Locked by {closing?.status === 'approved' ? 'owner/manager approval' : 'the database'}
            </span>
          }
        >
          This closing cannot be edited or resubmitted. Any later collections remain visible in the current totals above but do not rewrite the approved snapshot.
        </CashNotice>
      ) : (
        <>
          {canClose ? (
            submitted ? (
              <details className="rounded-xl border border-border bg-background/60">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-xs font-bold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 [&::-webkit-details-marker]:hidden">
                  Adjust counted cash and resubmit
                  <span className="text-[10px] font-medium text-muted-foreground">Resets the snapshot</span>
                </summary>
                <div className="border-t border-border p-3">{closeForm}</div>
              </details>
            ) : (
              closeForm
            )
          ) : (
            <CashNotice tone="info" title="Closing requires finance permission">
              Your role needs <strong>View finance</strong> to submit a daily closing.
            </CashNotice>
          )}

          {submitted && (
            canApprove ? (
              <form ref={approveFormRef} action={approveAction} className="space-y-3 rounded-2xl border border-primary/25 bg-primary/[0.04] p-3.5">
                <input type="hidden" name="venue_id" value={venueId} />
                <input type="hidden" name="business_date" value={businessDate} />
                <input type="hidden" name="closing_id" value={closing?.id ?? ''} />

                <div className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-primary" aria-hidden />
                  <h3 className="font-display text-sm font-bold text-foreground">Owner/manager approval</h3>
                </div>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  Approving locks the snapshot permanently. Confirm you reviewed expected cash, counted cash and the
                  variance.
                </p>

                <label htmlFor={approveConfirmId} className="flex min-h-11 cursor-pointer items-start gap-2 rounded-xl border border-border bg-background/70 p-3">
                  <input
                    id={approveConfirmId}
                    type="checkbox"
                    name="confirm"
                    checked={approveConfirmed}
                    onChange={(event) => setApproveConfirmed(event.target.checked)}
                    className={CHECKBOX_CLASS}
                  />
                  <span className="text-[11px] leading-relaxed text-muted-foreground">
                    I reviewed this closing and understand approved closings are immutable.
                  </span>
                </label>

                {approveState?.error && (
                  <p id={approveErrorId} role="alert" className="flex items-start gap-1.5 text-[11px] font-semibold text-destructive">
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                    {approveState.error}
                  </p>
                )}

                <HoldToConfirmButton
                  loading={approving}
                  disabled={!approveConfirmed || !closing || approving}
                  onConfirm={() => approveFormRef.current?.requestSubmit()}
                  className="w-full sm:w-auto"
                  holdHint="Press and hold to lock closing snapshot"
                >
                  {approving ? 'Approving...' : 'Hold to approve closing'}
                </HoldToConfirmButton>
              </form>
            ) : (
              <CashNotice tone="info" title="Waiting for an owner or manager">
                This closing is submitted. Only an owner or manager with finance permission can approve it.
              </CashNotice>
            )
          )}
        </>
      )}
    </div>
  );
}

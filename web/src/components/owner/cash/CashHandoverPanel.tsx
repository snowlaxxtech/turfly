'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { AlertTriangle, ArrowRightLeft, Info } from 'lucide-react';
import { decideCashHandover, requestCashHandover } from '@/app/owner/cash-actions';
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
import { CashNotice, MoneyRow } from '@/components/owner/cash/cash-ui';
import { formatIstDateTime } from '@/lib/cash/date';
import { formatInr, parseRupeesToPaise } from '@/lib/cash/money';
import type { CashActionResult, CashHandoverRow, StaffApprover } from '@/lib/cash/types';

function statusVariant(status: string): 'lime' | 'warn' | 'danger' | 'outline' {
  if (status === 'approved') return 'lime';
  if (status === 'requested') return 'warn';
  if (status === 'rejected') return 'danger';
  return 'outline';
}

function HandoverDecisionForm({
  venueId,
  businessDate,
  handoverId,
}: {
  venueId: string;
  businessDate: string;
  handoverId: string;
}) {
  const [state, action, pending] = useActionState<CashActionResult | null, FormData>(
    decideCashHandover,
    null
  );
  const [note, setNote] = React.useState('');

  return (
    <form action={action} className="flex w-full flex-col gap-2 sm:w-auto">
      <input type="hidden" name="venue_id" value={venueId} />
      <input type="hidden" name="business_date" value={businessDate} />
      <input type="hidden" name="handover_id" value={handoverId} />
      <input type="hidden" name="confirm" value="on" />
      <Input
        name="note"
        value={note}
        onChange={(event) => setNote(event.target.value)}
        maxLength={500}
        placeholder="Reason (required to reject)"
        className="h-11 text-xs"
        aria-label="Decision note"
      />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="decision" value="approve" size="sm" className="h-11" loading={pending}>
          Approve
        </Button>
        <Button
          type="submit"
          name="decision"
          value="reject"
          size="sm"
          variant="destructive"
          className="h-11"
          disabled={pending}
        >
          Reject
        </Button>
      </div>
      {state?.error && (
        <p role="alert" className="flex items-start gap-1.5 text-[10px] font-semibold text-destructive">
          <AlertTriangle className="mt-0.5 size-3 shrink-0" aria-hidden />
          {state.error}
        </p>
      )}
    </form>
  );
}

export function CashHandoverPanel({
  venueId,
  businessDate,
  approvers,
  canRequest,
  canDecide,
  pendingCount,
  pendingAmountPaise,
  handovers,
  ownLastReference = null,
  approverListError = null,
}: {
  venueId: string;
  businessDate: string;
  approvers: StaffApprover[];
  canRequest: boolean;
  canDecide: boolean;
  pendingCount: number;
  pendingAmountPaise: number;
  handovers: CashHandoverRow[];
  ownLastReference?: string | null;
  approverListError?: string | null;
}) {
  const uid = React.useId();
  const amountId = `handover-amount-${uid}`;
  const targetId = `handover-target-${uid}`;
  const requestNoteId = `handover-request-note-${uid}`;
  const requestErrorId = `handover-request-error-${uid}`;

  const [requestState, requestAction, requesting] = useActionState<CashActionResult | null, FormData>(
    requestCashHandover,
    null
  );

  const [amount, setAmount] = React.useState('');
  const [target, setTarget] = React.useState(approvers[0]?.user_id ?? '');
  const [requestNote, setRequestNote] = React.useState('');

  const approverKey = approvers.map((approver) => approver.user_id).join(',');

  React.useEffect(() => {
    if (!approvers.some((approver) => approver.user_id === target)) {
      setTarget(approvers[0]?.user_id ?? '');
    }
  }, [approverKey, approvers, target]);

  const parsedAmount = parseRupeesToPaise(amount);
  const canSubmitRequest =
    canRequest && approvers.length > 0 && parsedAmount !== null && parsedAmount > 0 && Boolean(target) && !requesting;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[9px] font-black uppercase tracking-[0.14em] text-muted-foreground">Cash handover</p>
          <p className="mt-1 font-display text-base font-bold text-foreground">Internal custody request</p>
        </div>
        <Badge variant={pendingCount > 0 ? 'warn' : 'outline'}>
          {pendingCount} pending
        </Badge>
      </div>

      <div>
        <MoneyRow
          label="Pending handovers (venue-wide)"
          value={formatInr(pendingAmountPaise, 2)}
          hint={`${pendingCount} request${pendingCount === 1 ? '' : 's'} awaiting a decision.`}
        />
      </div>

      <p className="rounded-xl border border-border bg-muted/40 p-3 text-[10px] leading-relaxed text-muted-foreground">
        A handover request records custody of collected cash between venue users. It is <strong>not</strong> a bank
        transfer or provider settlement. A different owner or manager must decide it; the database rejects self-approval.
      </p>

      <section className="rounded-xl border border-border bg-background/60 p-3.5">
        <div className="flex items-center gap-2">
          <ArrowRightLeft className="size-4 text-primary" aria-hidden />
          <h3 className="font-display text-sm font-bold text-foreground">Request handover</h3>
        </div>

        {!canRequest ? (
          <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            Your role needs <strong>Mark collected</strong> or <strong>View finance</strong> to request a handover.
          </p>
        ) : approvers.length === 0 ? (
          <div className="mt-2">
            <CashNotice tone="warning" title="No other approver is available">
              {approverListError || 'Add another owner or manager to the venue before requesting a cash handover. You cannot hand cash to yourself.'}
            </CashNotice>
          </div>
        ) : (
          <form action={requestAction} className="mt-3 space-y-3">
            <input type="hidden" name="venue_id" value={venueId} />
            <input type="hidden" name="business_date" value={businessDate} />

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor={amountId}>Cash amount (₹)</Label>
                <Input
                  id={amountId}
                  name="amount_rupees"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  inputMode="decimal"
                  pattern="[0-9]+([.][0-9]{1,2})?"
                  maxLength={24}
                  required
                  aria-describedby={requestState?.error ? requestErrorId : undefined}
                  aria-invalid={parseRupeesToPaise(amount) === null && amount.trim() !== ''}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor={targetId}>Hand cash to</Label>
                <Select name="to_user" value={target} onValueChange={setTarget}>
                  <SelectTrigger id={targetId} className="mt-1" aria-label="Owner or manager receiving the cash">
                    <SelectValue placeholder="Choose an owner or manager" />
                  </SelectTrigger>
                  <SelectContent>
                    {approvers.map((approver) => (
                      <SelectItem key={approver.user_id} value={approver.user_id}>
                        {approver.full_name || 'Team member'} · {approver.role.replace(/_/g, ' ')}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor={requestNoteId}>Note (optional)</Label>
              <Textarea
                id={requestNoteId}
                name="note"
                value={requestNote}
                onChange={(event) => setRequestNote(event.target.value)}
                maxLength={500}
                placeholder="Cash counted by, bag/receipt reference…"
                className="mt-1 min-h-[64px] text-xs"
              />
            </div>

            {requestState?.error && (
              <p id={requestErrorId} role="alert" className="flex items-start gap-1.5 text-[11px] font-semibold text-destructive">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                {requestState.error}
              </p>
            )}

            <Button type="submit" className="h-11 w-full sm:w-auto" loading={requesting} disabled={!canSubmitRequest}>
              Request handover
            </Button>
          </form>
        )}
      </section>

      <section className="rounded-xl border border-border bg-background/60 p-3.5">
        <h3 className="font-display text-sm font-bold text-foreground">Recent handovers</h3>
        <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
          A different owner or manager can decide a pending request from this list. The requester cannot decide their own
          handover.
        </p>

        {handovers.length === 0 ? (
          <p className="mt-3 text-[11px] text-muted-foreground">No cash handovers recorded for this venue yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {handovers.map((handover) => {
              const isOwn = ownLastReference === handover.id;
              return (
                <li key={handover.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-sm font-bold tabular-nums text-foreground">
                          {formatInr(handover.amount_paise, 2)}
                        </span>
                        <Badge variant={statusVariant(handover.status)}>{handover.status.replace(/_/g, ' ')}</Badge>
                        {isOwn && <Badge variant="outline">Your request</Badge>}
                      </div>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {handover.from_user_name || 'Staff'} to {handover.to_user_name || 'Owner'}
                      </p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        Requested {formatIstDateTime(handover.requested_at)}
                        {handover.decided_at ? ` · Decided ${formatIstDateTime(handover.decided_at)}` : ''}
                        {handover.decided_by_name ? ` by ${handover.decided_by_name}` : ''}
                      </p>
                      {handover.note && (
                        <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">{handover.note}</p>
                      )}
                    </div>
                    {handover.can_decide && (
                      <HandoverDecisionForm
                        venueId={venueId}
                        businessDate={businessDate}
                        handoverId={handover.id}
                      />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {!canDecide && (
          <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            Only an owner or manager can approve or reject a cash handover.
          </p>
        )}
      </section>
    </div>
  );
}

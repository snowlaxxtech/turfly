'use client';

import * as React from 'react';
import { useActionState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, BadgeCheck, Clock3, Landmark, ShieldCheck } from 'lucide-react';
import { saveOwnerUpiAccount, type PaymentSetupResult } from '@/app/owner/venues/[venueId]/payments/setup/actions';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';

interface AccountState {
  upiVpa: string | null;
  payeeName: string | null;
  kycStatus: string;
  accountStatus: string;
}

export function PaymentSetupForm({
  venueId,
  account,
  canEdit,
}: {
  venueId: string;
  account: AccountState | null;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState<PaymentSetupResult | null, FormData>(
    saveOwnerUpiAccount,
    null
  );

  React.useEffect(() => {
    if (state?.ok) {
      router.refresh();
    }
  }, [state?.ok, router]);

  const status = account
    ? account.kycStatus === 'verified' && account.accountStatus === 'active'
      ? 'active'
      : account.accountStatus === 'rejected' || account.kycStatus === 'rejected'
        ? 'rejected'
        : 'pending'
    : 'missing';

  return (
    <div className="space-y-4">
      <Link
        href={`/owner/venues/${venueId}/payments`}
        className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary"
      >
        <ArrowLeft className="size-3.5" aria-hidden /> Payments
      </Link>

      <section className="rounded-lg border border-border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              Owner payment account
            </p>
            <h2 className="mt-1 font-display text-xl font-semibold text-foreground">Connect your UPI ID</h2>
            <p className="mt-2 max-w-xl text-xs leading-5 text-muted-foreground">
              Customer payments go directly to this UPI ID. BookTurfly never holds venue booking money. An admin
              reviews the account before online collection turns on. You can keep taking pay-at-venue bookings
              while it is pending.
            </p>
          </div>
          {status === 'active' ? (
            <Badge variant="lime">
              <BadgeCheck className="size-3" aria-hidden /> Active
            </Badge>
          ) : status === 'pending' ? (
            <Badge variant="warn">
              <Clock3 className="size-3" aria-hidden /> Pending review
            </Badge>
          ) : status === 'rejected' ? (
            <Badge variant="danger">Needs attention</Badge>
          ) : (
            <Badge variant="outline">Not connected</Badge>
          )}
        </div>

        {account && (
          <div className="mt-4 grid gap-2 rounded-lg border border-border bg-background p-3 text-xs sm:grid-cols-2">
            <p>
              <span className="text-muted-foreground">UPI ID</span>
              <span className="mt-1 block font-mono font-semibold text-foreground">{account.upiVpa || 'None'}</span>
            </p>
            <p>
              <span className="text-muted-foreground">Payee name</span>
              <span className="mt-1 block font-semibold text-foreground">{account.payeeName || 'None'}</span>
            </p>
          </div>
        )}

        {status === 'pending' && (
          <p className="mt-3 flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/[0.06] p-3 text-[11px] leading-5 text-amber-800 dark:text-amber-300">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            Saved. A platform admin will verify this UPI ID before online payments are enabled. Changing the UPI ID
            resets the review.
          </p>
        )}

        {canEdit ? (
          <form action={action} className="mt-5 space-y-3">
            <input type="hidden" name="venue_id" value={venueId} />
            <div>
              <Label htmlFor="upi_vpa">UPI ID</Label>
              <Input
                id="upi_vpa"
                name="upi_vpa"
                defaultValue={account?.upiVpa || ''}
                placeholder="venue@bank"
                inputMode="email"
                autoComplete="off"
                spellCheck={false}
                maxLength={256}
                required
                className="mt-1 font-mono"
              />
            </div>
            <div>
              <Label htmlFor="upi_payee_name">Payee name shown in the UPI app</Label>
              <Input
                id="upi_payee_name"
                name="upi_payee_name"
                defaultValue={account?.payeeName || ''}
                placeholder="Green Lane Turf"
                maxLength={100}
                required
                className="mt-1"
              />
            </div>
            {state?.error && (
              <p role="alert" className="text-xs font-semibold text-destructive">
                {state.error}
              </p>
            )}
            {state?.ok && (
              <p role="status" className="text-xs font-semibold text-primary">
                Saved. Online collection turns on after admin verification.
              </p>
            )}
            <Button type="submit" loading={pending} className="min-h-11">
              {account ? 'Save UPI ID' : 'Connect UPI ID'}
            </Button>
          </form>
        ) : (
          <p className="mt-4 rounded-lg border border-border bg-muted/40 p-3 text-[11px] leading-5 text-muted-foreground">
            Only the venue owner can change the payment account. Ask the owner to update it.
          </p>
        )}

        <div className="mt-5 grid gap-3 border-t border-border pt-4 sm:grid-cols-3">
          {[
            [Landmark, 'Direct settlement', 'The customer pays your UPI ID. BookTurfly does not hold the money.'],
            [ShieldCheck, 'Admin review', 'A platform admin verifies the UPI ID before online payments go live.'],
            [Clock3, 'No go-live block', 'Keep using pay-at-venue or cash while verification is pending.'],
          ].map(([Icon, title, body]) => (
            <div key={String(title)} className="rounded-lg bg-background p-3">
              <Icon className="size-4 text-primary" aria-hidden />
              <p className="mt-2 text-[11px] font-bold text-foreground">{String(title)}</p>
              <p className="mt-1 text-[10px] leading-4 text-muted-foreground">{String(body)}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

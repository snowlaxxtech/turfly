'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert, Terminal, Wrench } from 'lucide-react';
import {
  activatePhonePeSubMerchantAction,
  forceConfirmStuckBookingAction,
  switchVenuePaymentModeAction,
  type RescueActionResult,
} from '@/app/platform-admin/payments/rescue-actions';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/badge';
import { StatusBadge } from '@/components/shell/StatusBadge';
import { formatPaiseToRupees } from '@/lib/booking/pricing';

export interface RescueVenueGatewayRow {
  venueId: string;
  venueName: string;
  venueSlug: string;
  paymentProvider: 'PHONEPE' | 'PAYTM' | 'RAZORPAY';
  paymentPolicy: string;
  pgIsVerified: boolean;
  merchantIdMasked: string | null;
  lastError: string | null;
  updatedAt: string | null;
}

export interface RescueWebhookEventRow {
  id: string;
  provider: string;
  eventId: string;
  venueName: string | null;
  merchantTransactionId: string | null;
  status: string;
  receivedAt: string;
}

export interface RescuePgTransactionRow {
  id: string;
  provider: string;
  merchantTransactionId: string;
  providerTransactionId: string | null;
  bookingCode: string | null;
  venueName: string | null;
  amountPaise: number;
  status: string;
  rawStatusCode: string | null;
  createdAt: string;
}

function VenueGatewaySwitchRow({ row }: { row: RescueVenueGatewayRow }) {
  const [state, action, pending] = useActionState<RescueActionResult | null, FormData>(
    switchVenuePaymentModeAction,
    null
  );

  return (
    <li className="flex flex-wrap items-start justify-between gap-3 py-3 text-xs">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold text-foreground">{row.venueName}</p>
          <span className="font-mono text-[10px] text-muted-foreground">/t/{row.venueSlug}</span>
          <Badge variant={row.pgIsVerified ? 'default' : 'outline'}>{row.paymentProvider}</Badge>
          <Badge variant={row.paymentPolicy === 'pay_at_venue' ? 'warn' : 'outline'}>
            {row.paymentPolicy}
          </Badge>
        </div>
        <p className="font-mono text-[10px] text-muted-foreground">
          MID: {row.merchantIdMasked || 'Not set'} · Verified: {row.pgIsVerified ? 'Yes' : 'No'}
        </p>
        {row.lastError ? (
          <p className="flex items-center gap-1 text-[11px] font-medium text-destructive">
            <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
            {row.lastError}
          </p>
        ) : null}
        {state?.error ? (
          <p className="text-[11px] font-semibold text-destructive">{state.error}</p>
        ) : null}
        {state?.ok && state.message ? (
          <p className="text-[11px] font-semibold text-primary">{state.message}</p>
        ) : null}
      </div>

      <form action={action} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="venue_id" value={row.venueId} />
        <Button
          type="submit"
          name="mode"
          value="PAY_AT_VENUE_FALLBACK"
          size="sm"
          variant="outline"
          className="min-h-11"
          disabled={pending}
        >
          Emergency Pay at Venue
        </Button>
        <Button
          type="submit"
          name="mode"
          value="RAZORPAY"
          size="sm"
          variant="outline"
          className="min-h-11"
          disabled={pending || row.paymentProvider === 'RAZORPAY'}
        >
          Route Razorpay
        </Button>
      </form>
    </li>
  );
}

export function GatewayRescueConsole({
  venues,
  webhooks,
  transactions,
}: {
  venues: RescueVenueGatewayRow[];
  webhooks: RescueWebhookEventRow[];
  transactions: RescuePgTransactionRow[];
}) {
  const [confirmState, confirmAction, confirmPending] = useActionState<RescueActionResult | null, FormData>(
    forceConfirmStuckBookingAction,
    null
  );
  const [subMidState, subMidAction, subMidPending] = useActionState<RescueActionResult | null, FormData>(
    activatePhonePeSubMerchantAction,
    null
  );
  const [activeTab, setActiveTab] = React.useState<'webhooks' | 'transactions'>('webhooks');

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-primary/25 bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
              <ShieldAlert className="size-3.5" aria-hidden /> Founder rescue console (AAL2 required)
            </p>
            <h2 className="mt-1 font-display text-base font-bold text-foreground">
              1-click stuck booking confirmation
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">
              Use when a player paid via UPI and sends a screenshot before the bank webhook clears.
              Every action verifies AAL2 MFA and writes an immutable row to audit_logs.
            </p>
          </div>
          <Badge variant="outline">Audit logged</Badge>
        </div>

        <form action={confirmAction} className="mt-4 grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="rescue-booking-ref" className="block text-[11px] font-semibold text-foreground">
              Booking code or UUID
            </label>
            <input
              id="rescue-booking-ref"
              name="booking_ref"
              required
              placeholder="BT-8492"
              className="mt-1 h-11 w-full rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
            />
          </div>
          <div>
            <label htmlFor="rescue-utr-ref" className="block text-[11px] font-semibold text-foreground">
              UPI UTR / provider ref (optional)
            </label>
            <input
              id="rescue-utr-ref"
              name="utr_ref"
              placeholder="T261201123456"
              className="mt-1 h-11 w-full rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
            />
          </div>
          <div>
            <label htmlFor="rescue-reason" className="block text-[11px] font-semibold text-foreground">
              Reason for audit log
            </label>
            <input
              id="rescue-reason"
              name="reason"
              required
              placeholder="Verified UPI screenshot with owner"
              className="mt-1 h-11 w-full rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
            <Button type="submit" size="sm" className="min-h-11 px-5" loading={confirmPending}>
              <Wrench className="size-3.5" aria-hidden /> Force-confirm booking
            </Button>
            {confirmState?.error ? (
              <span className="text-xs font-semibold text-destructive">{confirmState.error}</span>
            ) : null}
            {confirmState?.ok && confirmState.message ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                <CheckCircle2 className="size-3.5" aria-hidden /> {confirmState.message}
              </span>
            ) : null}
          </div>
        </form>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-foreground">
              Activate PhonePe PG Sub-Merchant MID (Partner X-MERCHANT-ID)
            </h3>
            <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
              Once PhonePe Partner Portal approves a turf&apos;s KYC and assigns their Sub-Merchant MID, activate it here in 1 click.
            </p>
          </div>
          <Badge variant="outline">PhonePe PG v2</Badge>
        </div>
        <form action={subMidAction} className="mt-3 grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="pp-sub-venue" className="block text-[11px] font-semibold text-foreground">
              Venue UUID
            </label>
            <input
              id="pp-sub-venue"
              name="venue_id"
              required
              placeholder="11111111-2222-3333-4444-555555555555"
              className="mt-1 h-11 w-full rounded-xl border border-border bg-background px-3 font-mono text-xs text-foreground outline-none focus:border-primary"
            />
          </div>
          <div>
            <label htmlFor="pp-sub-mid" className="block text-[11px] font-semibold text-foreground">
              PhonePe Sub-Merchant MID
            </label>
            <input
              id="pp-sub-mid"
              name="sub_merchant_id"
              required
              placeholder="M22XXXXXXX"
              className="mt-1 h-11 w-full rounded-xl border border-border bg-background px-3 font-mono text-xs text-foreground outline-none focus:border-primary"
            />
          </div>
          <div>
            <label htmlFor="pp-sub-env" className="block text-[11px] font-semibold text-foreground">
              Environment
            </label>
            <select
              id="pp-sub-env"
              name="environment"
              defaultValue="production"
              className="mt-1 h-11 w-full rounded-xl border border-border bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
            >
              <option value="production">Production</option>
              <option value="sandbox">Sandbox</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
            <Button type="submit" size="sm" variant="secondary" className="min-h-11 px-5" loading={subMidPending}>
              Activate Sub-Merchant MID
            </Button>
            {subMidState?.error ? (
              <span className="text-xs font-semibold text-destructive">{subMidState.error}</span>
            ) : null}
            {subMidState?.ok && subMidState.message ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                <CheckCircle2 className="size-3.5" aria-hidden /> {subMidState.message}
              </span>
            ) : null}
          </div>
        </form>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-foreground">
              Venue UPI gateway emergency switches
            </h3>
            <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
              Flip any venue to Pay at Venue or Razorpay fallback in 1 click if its merchant keys break.
            </p>
          </div>
          <Badge variant="outline">{venues.length} venues</Badge>
        </div>

        {venues.length === 0 ? (
          <p className="mt-3 rounded-lg border border-dashed border-border px-3 py-5 text-center text-[11px] text-muted-foreground">
            No venues have direct PhonePe or Paytm credentials saved yet.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {venues.map((row) => (
              <VenueGatewaySwitchRow key={row.venueId} row={row} />
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              <Terminal className="size-3.5" aria-hidden /> Live gateway telemetry
            </p>
            <h3 className="mt-0.5 font-display text-sm font-bold text-foreground">
              Last 25 webhook events and direct UPI transactions
            </h3>
          </div>
          <div role="tablist" className="inline-flex rounded-xl border border-border bg-background p-1">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'webhooks'}
              onClick={() => setActiveTab('webhooks')}
              className={`min-h-10 rounded-lg px-3 text-xs font-bold transition-colors ${
                activeTab === 'webhooks'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Webhooks ({webhooks.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'transactions'}
              onClick={() => setActiveTab('transactions')}
              className={`min-h-10 rounded-lg px-3 text-xs font-bold transition-colors ${
                activeTab === 'transactions'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              UPI transactions ({transactions.length})
            </button>
          </div>
        </div>

        {activeTab === 'webhooks' ? (
          <ul className="mt-3 divide-y divide-border">
            {webhooks.length === 0 ? (
              <li className="py-6 text-center text-xs text-muted-foreground">
                No PhonePe, Paytm, or Razorpay webhook events recorded yet.
              </li>
            ) : (
              webhooks.map((ev) => (
                <li key={ev.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{ev.provider}</Badge>
                      <span className="font-mono text-[11px] font-bold text-foreground">{ev.status}</span>
                      {ev.venueName ? (
                        <span className="text-[11px] text-muted-foreground">{ev.venueName}</span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 truncate font-mono text-[10px] text-muted-foreground">
                      {ev.merchantTransactionId || ev.eventId}
                    </p>
                  </div>
                  <span className="text-[10px] tabular-nums text-muted-foreground">
                    {new Date(ev.receivedAt).toLocaleString('en-IN', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </span>
                </li>
              ))
            )}
          </ul>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {transactions.length === 0 ? (
              <li className="py-6 text-center text-xs text-muted-foreground">
                No direct PhonePe or Paytm transactions recorded yet.
              </li>
            ) : (
              transactions.map((tx) => (
                <li key={tx.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{tx.provider}</Badge>
                      <span className="font-mono text-[11px] font-bold text-foreground">
                        {tx.bookingCode || tx.merchantTransactionId}
                      </span>
                      {tx.venueName ? (
                        <span className="text-[11px] text-muted-foreground">{tx.venueName}</span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                      {tx.merchantTransactionId}
                      {tx.rawStatusCode ? ` · ${tx.rawStatusCode}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold tabular-nums text-foreground">
                      {formatPaiseToRupees(tx.amountPaise)}
                    </span>
                    <StatusBadge status={tx.status} />
                  </div>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
    </section>
  );
}

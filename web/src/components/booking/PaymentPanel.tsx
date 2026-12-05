'use client';

import * as React from 'react';
import { AlertCircle, ArrowRight, ShieldCheck, Smartphone, Store } from 'lucide-react';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

function PayOption({
  id,
  selected,
  onSelect,
  title,
  desc,
  icon: Icon,
  disabled,
  badge,
}: {
  id: string;
  selected: boolean;
  onSelect: () => void;
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  disabled?: boolean;
  badge?: string;
}) {
  return (
    <div className="relative">
      <input
        id={id}
        type="radio"
        name="booking-payment-method"
        value={id}
        checked={selected}
        disabled={disabled}
        onChange={onSelect}
        className="peer sr-only"
      />
      <label
        htmlFor={id}
        className={cn(
          'flex min-h-[76px] w-full cursor-pointer items-start gap-3.5 rounded-xl border p-4 text-left transition-all peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-card',
          selected ? 'border-primary bg-primary/[0.06] ring-1 ring-primary/25' : 'border-border bg-card hover:border-primary/40',
          disabled && 'cursor-not-allowed opacity-55 hover:border-border'
        )}
      >
        <span
          className={cn(
            'mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl',
            selected ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
          )}
        >
          <Icon className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-sm font-bold text-foreground">
            {title}
            {badge && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                {badge}
              </span>
            )}
          </span>
          <span className="mt-1 block text-xs leading-5 text-muted-foreground">{desc}</span>
        </span>
        <span
          className={cn(
            'mt-1 grid size-4 shrink-0 place-items-center rounded-full border',
            selected ? 'border-primary bg-primary' : 'border-muted-foreground/40'
          )}
          aria-hidden
        >
          {selected && <span className="size-1.5 rounded-full bg-primary-foreground" />}
        </span>
      </label>
    </div>
  );
}

export function PaymentPanel({
  method,
  onMethodChange,
  onlineEnabled,
  payAtVenueEnabled,
  availableMethods,
  paymentPolicy,
  advancePercent,
  advanceGap,
  otpRequired,
  otpReady,
  otpNode,
  formError,
  submitting,
  conflict,
  amountPaise,
  onPay,
}: {
  method: 'pay_at_venue' | 'online';
  onMethodChange: (method: 'pay_at_venue' | 'online') => void;
  onlineEnabled: boolean;
  payAtVenueEnabled: boolean;
  availableMethods: string[];
  paymentPolicy: 'pay_at_venue' | 'full_online' | 'advance_online';
  advancePercent?: number | null;
  advanceGap: boolean;
  otpRequired: boolean;
  otpReady: boolean;
  otpNode?: React.ReactNode;
  formError: string;
  submitting: boolean;
  conflict?: boolean;
  amountPaise: number;
  onPay: () => void;
}) {
  const onlineTitle =
    availableMethods.length === 1 && availableMethods[0] === 'upi' ? 'Pay with UPI' : 'Pay online';
  const advanceShare =
    paymentPolicy === 'advance_online' && onlineEnabled && advancePercent && advancePercent < 100
      ? Math.ceil((amountPaise * advancePercent) / 100)
      : null;
  const balanceAtVenue = advanceShare === null ? 0 : Math.max(amountPaise - advanceShare, 0);
  const onlineDesc =
    advanceShare === null
      ? 'Pay through the secure provider checkout. Your booking confirms only after the payment is verified.'
      : `Pay ${formatPaiseToRupees(advanceShare)} now to secure the slot. The remaining ${formatPaiseToRupees(balanceAtVenue)} is paid at the venue.`;

  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="mb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Payment</legend>
        <div className="space-y-2">
          {payAtVenueEnabled && (
            <PayOption
              id="booking-pay-venue"
              selected={method === 'pay_at_venue'}
              onSelect={() => onMethodChange('pay_at_venue')}
              icon={Store}
              title="Pay at the venue"
              desc="Cash or UPI when you arrive. Your booking is confirmed right away."
            />
          )}
          {onlineEnabled && (
            <PayOption
              id="booking-pay-online"
              selected={method === 'online'}
              onSelect={() => onMethodChange('online')}
              icon={Smartphone}
              title={onlineTitle}
              desc={onlineDesc}
              badge="Online"
            />
          )}
          {!onlineEnabled && (
            <p className="rounded-md border border-dashed border-border bg-background p-3 text-[11px] leading-5 text-muted-foreground">
              {paymentPolicy === 'advance_online' || advanceGap
                ? 'This venue asks for an advance online. Online advance collection is not available yet, so pay at the venue.'
                : 'Online payment is not available for this venue. Pay at the venue to confirm your slot.'}
            </p>
          )}
        </div>
      </fieldset>

      {method === 'online' && otpRequired && otpNode}

      {formError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-destructive/25 bg-destructive/10 p-3 text-xs font-semibold leading-5 text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {formError}
        </div>
      )}

      <div className="border-t border-border pt-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Total</span>
          <span className="font-display text-xl font-semibold tabular-nums text-foreground">
            {formatPaiseToRupees(amountPaise)}
          </span>
        </div>
        <p className="mt-1 text-right text-[10px] text-muted-foreground">
          Final amount is confirmed when the slot is held.
        </p>
        {advanceShare !== null && (
          <div className="mt-2 space-y-1 rounded-md bg-muted/50 px-3 py-2 text-[11px]">
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">Advance online</span>
              <span className="font-semibold tabular-nums text-foreground">{formatPaiseToRupees(advanceShare)}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">Balance at venue</span>
              <span className="font-semibold tabular-nums text-foreground">{formatPaiseToRupees(balanceAtVenue)}</span>
            </div>
          </div>
        )}
      </div>

      <Button
        type="button"
        variant="premium"
        size="lg"
        className="hidden w-full lg:inline-flex"
        onClick={onPay}
        loading={submitting}
        disabled={submitting || Boolean(conflict) || (method === 'online' && otpRequired && !otpReady)}
      >
        {!submitting && (
          <>
            {method === 'online' ? 'Pay online' : 'Reserve at venue'} <ArrowRight aria-hidden />
          </>
        )}
      </Button>

      <p className="flex items-center justify-center gap-1.5 text-center text-[11px] font-medium text-muted-foreground">
        <ShieldCheck className="size-3.5 shrink-0 text-primary" aria-hidden />
        {method === 'online'
          ? 'The booking is confirmed only after the payment provider verifies the payment.'
          : 'You get a booking code as soon as the slot is confirmed.'}
      </p>
    </div>
  );
}

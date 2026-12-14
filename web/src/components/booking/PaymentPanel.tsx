'use client';

import * as React from 'react';
import { AlertCircle, ArrowRight, QrCode, ShieldCheck, Smartphone, Store } from 'lucide-react';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import { HoldCountdownBanner } from '@/components/booking/HoldCountdownBanner';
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
  upiMode: controlledUpiMode,
  onUpiModeChange,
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
  onlineFeePaise = 0,
  venueName,
  holdExpiresAtIso,
  holdId,
  onHoldExtended,
  whatsappOptIn,
  onWhatsappOptInChange,
  onPay,
}: {
  method: 'pay_at_venue' | 'online';
  onMethodChange: (method: 'pay_at_venue' | 'online') => void;
  upiMode?: 'qr' | 'app';
  onUpiModeChange?: (mode: 'qr' | 'app') => void;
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
  onlineFeePaise?: number;
  venueName?: string;
  holdExpiresAtIso?: string | null;
  holdId?: string | null;
  onHoldExtended?: (newExpiresAt: string) => void;
  whatsappOptIn?: boolean;
  onWhatsappOptInChange?: (checked: boolean) => void;
  onPay: () => void;
}) {
  const [internalUpiMode, setInternalUpiMode] = React.useState<'qr' | 'app'>('qr');
  const upiMode = controlledUpiMode ?? internalUpiMode;
  const setUpiMode = React.useCallback(
    (next: 'qr' | 'app') => {
      setInternalUpiMode(next);
      onUpiModeChange?.(next);
    },
    [onUpiModeChange]
  );

  React.useEffect(() => {
    if (controlledUpiMode || typeof window === 'undefined') return;
    const isMobile =
      window.matchMedia('(pointer: coarse)').matches ||
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    setUpiMode(isMobile ? 'app' : 'qr');
  }, [controlledUpiMode, setUpiMode]);

  const effectiveAdvancePct =
    paymentPolicy === 'advance_online' && onlineEnabled
      ? advancePercent && advancePercent >= 1 && advancePercent < 100
        ? advancePercent
        : 35
      : null;
  const onlineTitle =
    effectiveAdvancePct !== null
      ? `Pay ${effectiveAdvancePct}% advance via UPI`
      : availableMethods.length === 1 && availableMethods[0] === 'upi'
        ? 'Pay with UPI'
        : 'Pay online (UPI / Card)';
  const advanceShare =
    effectiveAdvancePct !== null ? Math.ceil((amountPaise * effectiveAdvancePct) / 100) : null;
  const balanceAtVenue = advanceShare === null ? 0 : Math.max(amountPaise - advanceShare, 0);
  const feePaise = method === 'online' ? Math.max(0, onlineFeePaise) : 0;
  const dueNowPaise = (advanceShare ?? amountPaise) + feePaise;
  const onlineDesc =
    advanceShare === null
      ? 'Instant bank UPI checkout. Confirms immediately after verified payment.'
      : `Pay ${formatPaiseToRupees(advanceShare)} now (${effectiveAdvancePct}% advance) to lock your slot. Pay the remaining ${formatPaiseToRupees(balanceAtVenue)} at the venue.`;

  return (
    <div className="space-y-4">
      <HoldCountdownBanner
        expiresAtIso={holdExpiresAtIso}
        holdId={holdId}
        onExtended={onHoldExtended}
      />

      <fieldset>
        <legend className="mb-2 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
          {effectiveAdvancePct !== null
            ? `Pay ${effectiveAdvancePct}% advance or at venue`
            : 'Choose payment mode'}
        </legend>

        {/* Two clean online UPI modes: Scan QR Code (default on Desktop) or Pay via UPI App (default on Mobile) */}
        {onlineEnabled && (
          <div className="mb-3 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              aria-pressed={method === 'online' && upiMode === 'qr'}
              onClick={() => {
                setUpiMode('qr');
                onMethodChange('online');
              }}
              className={cn(
                'flex min-h-14 items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all active:scale-[0.98]',
                method === 'online' && upiMode === 'qr'
                  ? 'border-primary bg-primary/[0.08] text-foreground ring-1 ring-primary/25'
                  : 'border-border bg-card text-foreground hover:border-primary/40'
              )}
            >
              <span
                className={cn(
                  'grid size-9 shrink-0 place-items-center rounded-lg',
                  method === 'online' && upiMode === 'qr'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground'
                )}
              >
                <QrCode className="size-4" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-bold">Scan QR Code</span>
                <span className="block text-[10px] font-medium text-muted-foreground">Any UPI app</span>
              </span>
            </button>

            <button
              type="button"
              aria-pressed={method === 'online' && upiMode === 'app'}
              onClick={() => {
                setUpiMode('app');
                onMethodChange('online');
              }}
              className={cn(
                'flex min-h-14 items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all active:scale-[0.98]',
                method === 'online' && upiMode === 'app'
                  ? 'border-primary bg-primary/[0.08] text-foreground ring-1 ring-primary/25'
                  : 'border-border bg-card text-foreground hover:border-primary/40'
              )}
            >
              <span
                className={cn(
                  'grid size-9 shrink-0 place-items-center rounded-lg',
                  method === 'online' && upiMode === 'app'
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground'
                )}
              >
                <Smartphone className="size-4" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-bold">Pay by UPI App</span>
                <span className="block text-[10px] font-medium text-muted-foreground">Auto-detect app</span>
              </span>
            </button>
          </div>
        )}

        <div className="space-y-2">
          {onlineEnabled && (
            <PayOption
              id="booking-pay-online"
              selected={method === 'online'}
              onSelect={() => onMethodChange('online')}
              icon={Smartphone}
              title={onlineTitle}
              desc={onlineDesc}
              badge={effectiveAdvancePct !== null ? `${effectiveAdvancePct}% Advance` : 'UPI'}
            />
          )}
          {payAtVenueEnabled && (
            <PayOption
              id="booking-pay-venue"
              selected={method === 'pay_at_venue'}
              onSelect={() => onMethodChange('pay_at_venue')}
              icon={Store}
              title="Pay at the venue"
              desc="Cash or business UPI when you arrive. Your booking confirms right away."
            />
          )}
          {!onlineEnabled && (
            <p className="rounded-md border border-dashed border-border bg-background p-3 text-[11px] leading-5 text-muted-foreground">
              {paymentPolicy === 'advance_online' || advanceGap
                ? 'This venue asks for an advance online. Online advance collection is not active yet, so pay at the venue.'
                : 'Online payment is not enabled for this venue yet. Pay at the venue to confirm your slot.'}
            </p>
          )}
        </div>
      </fieldset>

      {onWhatsappOptInChange ? (
        <label className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-secondary/40 p-3 text-xs leading-5 text-muted-foreground">
          <input
            type="checkbox"
            checked={Boolean(whatsappOptIn)}
            onChange={(e) => onWhatsappOptInChange(e.target.checked)}
            className="mt-0.5 size-4 rounded border-input accent-primary"
          />
          <span>
            Send me my booking pass and last-minute rain or open-slot alerts from{' '}
            <strong className="font-semibold text-foreground">{venueName || 'this venue'}</strong>{' '}
            on WhatsApp.
          </span>
        </label>
      ) : null}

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
          <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            {method === 'online' && advanceShare !== null ? 'Due now' : 'Total'}
          </span>
          <span className="font-display text-xl font-semibold tabular-nums text-foreground">
            {formatPaiseToRupees(method === 'online' ? dueNowPaise : amountPaise)}
          </span>
        </div>
        <p className="mt-1 text-right text-[10px] text-muted-foreground">
          Server-verified slot rate · 0% BookTurfly commission.
        </p>
        {(advanceShare !== null || feePaise > 0) && (
          <div className="mt-2 space-y-1 rounded-xl bg-muted/50 px-3 py-2 text-[11px]">
            <div className="flex justify-between gap-3">
              <span className="text-muted-foreground">Slot total</span>
              <span className="font-semibold tabular-nums text-foreground">
                {formatPaiseToRupees(amountPaise)}
              </span>
            </div>
            {advanceShare !== null && (
              <>
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Advance online ({effectiveAdvancePct}%)</span>
                  <span className="font-semibold tabular-nums text-primary">
                    {formatPaiseToRupees(advanceShare)}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Balance at venue</span>
                  <span className="font-semibold tabular-nums text-foreground">
                    {formatPaiseToRupees(balanceAtVenue)}
                  </span>
                </div>
              </>
            )}
            {feePaise > 0 && (
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Online booking &amp; digital pass fee</span>
                <span className="font-semibold tabular-nums text-foreground">
                  {formatPaiseToRupees(feePaise)}
                </span>
              </div>
            )}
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
            {method === 'online' ? 'Pay and lock slot' : 'Confirm at venue'} <ArrowRight aria-hidden />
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

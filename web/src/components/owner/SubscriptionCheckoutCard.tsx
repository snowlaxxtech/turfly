'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  Clock,
  CreditCard,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { CheckmarkDraw } from '@/components/ui/CheckmarkDraw';
import { formatInr, SITE_CONFIG } from '@/lib/site-config';
import { cn } from '@/lib/utils';

type RazorpaySubscriptionWindow = Window & {
  Razorpay?: new (options: Record<string, unknown>) => {
    open: () => void;
    on: (event: string, handler: (response: Record<string, any>) => void) => void;
  };
};

function getRazorpayCtor() {
  if (typeof window === 'undefined') return undefined;
  return (window as RazorpaySubscriptionWindow).Razorpay;
}

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (getRazorpayCtor()) return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(getRazorpayCtor())), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(getRazorpayCtor()));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export interface SubscriptionCheckoutCardProps {
  venueId: string;
  venueName: string;
  venueStatus: string;
  currentStatus: string | null;
  currentCycle: 'monthly' | 'annual';
  checkoutConfigured: boolean;
  isTestMode?: boolean;
}

export function SubscriptionCheckoutCard({
  venueId,
  venueName,
  venueStatus,
  currentStatus,
  currentCycle,
  checkoutConfigured,
  isTestMode = false,
}: SubscriptionCheckoutCardProps) {
  const router = useRouter();
  const [cycle, setCycle] = React.useState<'monthly' | 'annual'>(currentCycle);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [successNotice, setSuccessNotice] = React.useState('');

  const isActive = currentStatus === 'active' || currentStatus === 'trialing';

  async function handlePayWithRazorpay() {
    if (busy || !checkoutConfigured) return;
    setBusy(true);
    setError('');
    setSuccessNotice('');

    try {
      const orderRes = await fetch('/api/owner/subscription/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          venueId,
          billingCycle: cycle,
          planCode: 'growth',
        }),
      });
      const orderData = (await orderRes.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        order_id?: string;
        key_id?: string;
        amount_paise?: number;
        currency?: string;
        venue_name?: string;
        prefill?: { name?: string; email?: string; contact?: string };
      };

      if (!orderRes.ok || !orderData.order_id || !orderData.key_id) {
        setError(orderData.error || 'Could not start Razorpay checkout. Try again.');
        setBusy(false);
        return;
      }

      const loaded = await loadRazorpayCheckoutScript();
      const RazorpayCtor = getRazorpayCtor();
      if (!loaded || !RazorpayCtor) {
        setError('Razorpay checkout script could not load. Check your connection and try again.');
        setBusy(false);
        return;
      }

      const rzp = new RazorpayCtor({
        key: orderData.key_id,
        amount: orderData.amount_paise,
        currency: orderData.currency || 'INR',
        name: 'BookTurfly',
        description: `${cycle === 'annual' ? 'Annual' : 'Monthly'} venue plan · ${orderData.venue_name || venueName}`,
        order_id: orderData.order_id,
        prefill: orderData.prefill,
        theme: { color: '#14533C' },
        modal: {
          ondismiss: () => {
            setBusy(false);
          },
        },
        handler: async (paymentResponse: {
          razorpay_order_id?: string;
          razorpay_payment_id?: string;
          razorpay_signature?: string;
        }) => {
          try {
            const verifyRes = await fetch('/api/owner/subscription/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                venueId,
                billingCycle: cycle,
                planCode: 'growth',
                razorpay_order_id: paymentResponse.razorpay_order_id,
                razorpay_payment_id: paymentResponse.razorpay_payment_id,
                razorpay_signature: paymentResponse.razorpay_signature,
              }),
            });
            const verifyData = (await verifyRes.json().catch(() => ({}))) as {
              ok?: boolean;
              error?: string;
              review_notice?: string;
            };
            if (!verifyRes.ok || !verifyData.ok) {
              setError(
                verifyData.error ||
                  'Payment submitted, waiting for confirmation. Refresh in a moment or contact BookTurfly support.'
              );
              return;
            }
            setSuccessNotice(
              verifyData.review_notice ||
                'Subscription activated. Your venue is under review and will be approved by the BookTurfly team shortly.'
            );
            router.refresh();
          } catch {
            setError(
              'Network error verifying payment. If money was debited, Razorpay webhook will activate your plan automatically within a minute.'
            );
          } finally {
            setBusy(false);
          }
        },
      });

      rzp.on('payment.failed', (failure: unknown) => {
        const desc =
          typeof failure === 'object' &&
          failure !== null &&
          'error' in failure &&
          typeof (failure as { error?: { description?: string } }).error?.description === 'string'
            ? (failure as { error: { description: string } }).error.description
            : 'Payment failed or was cancelled. You can retry anytime.';
        setError(desc);
        setBusy(false);
      });

      rzp.open();
    } catch {
      setError('Network error while connecting to BookTurfly billing. Try again.');
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 rounded-xl border border-border bg-background/70 p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
            {isActive ? 'Renew or switch billing cycle' : 'Activate plan via Razorpay'}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Pay directly via UPI, cards, or netbanking to activate full console access immediately.
            {venueStatus !== 'approved'
              ? ' Public listing goes live right after BookTurfly team review.'
              : ''}
          </p>
        </div>
        {isTestMode ? (
          <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
            Razorpay Test Mode
          </span>
        ) : null}
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setCycle('monthly')}
          aria-pressed={cycle === 'monthly'}
          className={cn(
            'flex min-h-11 items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition-colors',
            cycle === 'monthly'
              ? 'border-2 border-primary bg-primary/[0.06] font-bold text-foreground'
              : 'border-border bg-card text-muted-foreground hover:border-primary/40'
          )}
        >
          <span>Monthly</span>
          <span className="tabular-nums font-bold text-foreground">
            {formatInr(SITE_CONFIG.pricePerMonth)}/mo
          </span>
        </button>

        <button
          type="button"
          onClick={() => setCycle('annual')}
          aria-pressed={cycle === 'annual'}
          className={cn(
            'flex min-h-11 items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition-colors',
            cycle === 'annual'
              ? 'border-2 border-primary bg-primary/[0.06] font-bold text-foreground'
              : 'border-border bg-card text-muted-foreground hover:border-primary/40'
          )}
        >
          <span>Annual ({SITE_CONFIG.annualFreeMonths} mo free)</span>
          <span className="tabular-nums font-bold text-foreground">
            {formatInr(SITE_CONFIG.annualPrice)}/yr
          </span>
        </button>
      </div>

      {successNotice ? (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-800 dark:text-emerald-300"
        >
          <CheckmarkDraw size={18} tone="emerald" className="mt-0.5 shrink-0" />
          <span>{successNotice}</span>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs font-semibold text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{error}</span>
        </div>
      ) : null}

      {checkoutConfigured ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <ShieldCheck className="size-3.5 text-primary" aria-hidden />
            Secured by Razorpay · 0% booking commission
          </p>
          <Button
            type="button"
            variant="premium"
            disabled={busy}
            onClick={() => void handlePayWithRazorpay()}
            className="min-h-11"
          >
            {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <CreditCard className="size-4" aria-hidden />}
            {busy
              ? 'Opening Razorpay...'
              : `Pay ${formatInr(cycle === 'annual' ? SITE_CONFIG.annualPrice : SITE_CONFIG.pricePerMonth)} with Razorpay`}
          </Button>
        </div>
      ) : (
        <p className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300">
          <Clock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          <span>
            Online Razorpay subscription checkout is not active on this environment yet. Use the plan request form below or contact BookTurfly support to activate your plan.
          </span>
        </p>
      )}
    </div>
  );
}

'use client';

import * as React from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import type {
  GatewayEnvironment,
  VenueGatewaySummary,
  VenuePaymentProvider,
} from '@/lib/payments/merchant-gateways/types';

interface PaymentGatewaySelectorCardProps {
  venueId: string;
  canEdit: boolean;
  appUrl: string;
  initialSummary: VenueGatewaySummary;
  directPgEnabled?: boolean;
  phonepeEnabled?: boolean;
  paytmEnabled?: boolean;
}

const PROVIDERS: {
  id: VenuePaymentProvider;
  title: string;
  badge: string;
  subtitle: string;
  portalUrl?: string;
  portalLabel?: string;
}[] = [
  {
    id: 'RAZORPAY',
    title: 'Razorpay (Primary)',
    badge: 'Primary · 0.8% PG',
    subtitle: '0% BookTurfly commission. negotiated 0.8% + GST Razorpay partner rate (vs 2.0% + GST published standard) with direct bank settlement (T+1 / Instant).',
  },
  {
    id: 'PHONEPE',
    title: 'PhonePe Business',
    badge: 'Pilot · 2 Mo Free',
    subtitle: 'Connect your PhonePe Business PG merchant credentials for pilot turfs (2 months free promo). Switch to Razorpay or Easebuzz anytime.',
    portalUrl: 'https://business.phonepe.com/',
    portalLabel: 'business.phonepe.com',
  },
  {
    id: 'PAYTM',
    title: 'Paytm for Business',
    badge: 'Paused',
    subtitle: 'Direct Paytm merchant integration is currently disabled. Use Razorpay above or Pay at Venue.',
    portalUrl: 'https://dashboard.paytm.com/',
    portalLabel: 'dashboard.paytm.com',
  },
];

export function PaymentGatewaySelectorCard({
  venueId,
  canEdit,
  appUrl,
  initialSummary,
  directPgEnabled = true,
  phonepeEnabled = directPgEnabled,
  paytmEnabled = false,
}: PaymentGatewaySelectorCardProps) {
  const isProviderEnabled = React.useCallback(
    (id: VenuePaymentProvider) => {
      if (id === 'RAZORPAY') return true;
      if (id === 'PHONEPE') return phonepeEnabled;
      if (id === 'PAYTM') return paytmEnabled;
      return false;
    },
    [phonepeEnabled, paytmEnabled]
  );

  const [summary, setSummary] = React.useState<VenueGatewaySummary>(initialSummary);
  const [provider, setProvider] = React.useState<VenuePaymentProvider>(
    isProviderEnabled(initialSummary.provider) ? initialSummary.provider : 'RAZORPAY'
  );
  const [merchantId, setMerchantId] = React.useState('');
  const [secretKey, setSecretKey] = React.useState('');
  const [saltIndex, setSaltIndex] = React.useState(initialSummary.saltIndex || '1');
  const [environment, setEnvironment] = React.useState<GatewayEnvironment>(
    initialSummary.environment || 'production'
  );
  const [saving, setSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copiedWebhook, setCopiedWebhook] = React.useState(false);

  const cleanBase = appUrl.replace(/\/+$/, '');
  const webhookUrl =
    provider === 'PHONEPE'
      ? `${cleanBase}/api/webhooks/phonepe/${venueId}`
      : provider === 'PAYTM'
        ? `${cleanBase}/api/webhooks/paytm/${venueId}`
        : `${cleanBase}/api/webhooks/razorpay`;

  async function handleCopyWebhook() {
    try {
      await navigator.clipboard.writeText(webhookUrl);
      setCopiedWebhook(true);
      window.setTimeout(() => setCopiedWebhook(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted contexts.
    }
  }

  async function handleSaveAndVerify(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit || saving) return;
    setSaving(true);
    setFeedback(null);

    try {
      const res = await fetch(`/api/owner/venues/${venueId}/payment-gateway`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          merchantId: merchantId.trim() || undefined,
          secretKey: secretKey.trim() || undefined,
          saltIndex: saltIndex.trim() || '1',
          environment,
          verifyNow: provider !== 'RAZORPAY',
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        verified?: boolean;
        message?: string;
        error?: string;
        summary?: VenueGatewaySummary;
      };
      if (data.summary) setSummary(data.summary);

      if (!res.ok || !data.ok) {
        setFeedback({
          type: 'error',
          text: data.error || data.message || 'Verification failed. Double-check your credentials.',
        });
        return;
      }

      setSecretKey('');
      setFeedback({
        type: 'success',
        text: data.message || 'Payment gateway saved and verified.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'Network error while verifying credentials. Try again.',
      });
    } finally {
      setSaving(false);
    }
  }

  const isDirectProvider =
    (provider === 'PHONEPE' && phonepeEnabled) || (provider === 'PAYTM' && paytmEnabled);
  const sameSavedProvider = summary.provider === provider && summary.hasSecretKey;

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
            <Sparkles className="size-3.5" aria-hidden /> Online Payment Gateway
          </p>
          <h2 className="mt-1 font-display text-xl font-bold text-foreground">
            Gateway Routing &amp; Fees
          </h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Razorpay is BookTurfly&apos;s primary online gateway (0% BookTurfly commission; negotiated 0.8% + GST Razorpay partner rate (vs 2.0% + GST published standard); direct bank settlement T+1 / Instant). Pay at Venue stays free anytime.
          </p>
        </div>

        {summary.isVerified &&
        summary.provider !== 'RAZORPAY' &&
        isProviderEnabled(summary.provider) ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="size-3.5" aria-hidden />
            ACTIVE: {summary.provider === 'PHONEPE' ? 'PhonePe Business' : 'Paytm for Business'}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/35 bg-primary/10 px-3 py-1 text-[11px] font-bold text-primary">
            <ShieldCheck className="size-3.5" aria-hidden />
            Primary: Razorpay (0.8% PG)
          </span>
        )}
      </div>

      <form onSubmit={handleSaveAndVerify} className="mt-5 space-y-5">
        {/* Step 1: Provider selector */}
        <fieldset className="space-y-2.5">
          <legend className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Step 1. Active Payment Provider
          </legend>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {PROVIDERS.map((item) => {
              const selected = provider === item.id;
              const providerDisabled = !isProviderEnabled(item.id);
              const badgeLabel =
                item.id === 'PHONEPE' && !phonepeEnabled ? 'Paused' : item.badge;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!canEdit || providerDisabled}
                  aria-pressed={selected}
                  onClick={() => {
                    if (providerDisabled) return;
                    setProvider(item.id);
                    setFeedback(null);
                  }}
                  className={cn(
                    'flex min-h-[108px] flex-col justify-between rounded-xl border p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    providerDisabled
                      ? 'cursor-not-allowed border-border/60 bg-muted/40 opacity-65'
                      : selected
                        ? 'border-2 border-primary bg-primary/[0.06] shadow-xs'
                        : 'border-border bg-background hover:border-primary/40'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-bold text-foreground">{item.title}</span>
                    <span
                      className={cn(
                        'shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider',
                        item.id === 'RAZORPAY'
                          ? 'bg-primary text-primary-foreground'
                          : item.id === 'PHONEPE' && phonepeEnabled
                            ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-muted text-muted-foreground'
                      )}
                    >
                      {badgeLabel}
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] leading-4 text-muted-foreground">{item.subtitle}</p>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Step 2: Guided credential inputs */}
        {isDirectProvider ? (
          <div className="space-y-4 rounded-xl border border-border bg-background/70 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-foreground">
                  Step 2. {provider === 'PHONEPE' ? 'PhonePe Business' : 'Paytm for Business'} API Credentials
                </p>
                {provider === 'PHONEPE' ? (
                  <ol className="mt-1.5 list-decimal space-y-0.5 pl-4 text-xs text-muted-foreground">
                    <li>
                      Log in to{' '}
                      <a
                        href="https://business.phonepe.com/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 font-semibold text-primary hover:underline"
                      >
                        business.phonepe.com <ExternalLink className="size-3" aria-hidden />
                      </a>
                    </li>
                    <li>Open Developer Settings and copy your Merchant ID, Salt Key, and Salt Index.</li>
                    <li>BookTurfly sends the callback URL automatically with every QR request.</li>
                  </ol>
                ) : (
                  <ol className="mt-1.5 list-decimal space-y-0.5 pl-4 text-xs text-muted-foreground">
                    <li>
                      Log in to{' '}
                      <a
                        href="https://dashboard.paytm.com/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 font-semibold text-primary hover:underline"
                      >
                        dashboard.paytm.com <ExternalLink className="size-3" aria-hidden />
                      </a>
                    </li>
                    <li>Open Developer Settings -&gt; API Keys -&gt; Production.</li>
                    <li>Copy your Production MID and Merchant Key (16, 24, or 32 characters).</li>
                  </ol>
                )}
              </div>

              <div className="inline-flex rounded-lg border border-border bg-card p-0.5 text-[11px]">
                {(['production', 'sandbox'] as const).map((envOption) => (
                  <button
                    key={envOption}
                    type="button"
                    onClick={() => setEnvironment(envOption)}
                    className={cn(
                      'rounded-md px-2.5 py-1 font-semibold capitalize transition-colors',
                      environment === envOption
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {envOption}
                  </button>
                ))}
              </div>
            </div>

            {sameSavedProvider && summary.merchantIdMasked ? (
              <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
                <Lock className="size-3.5 shrink-0 text-primary" aria-hidden />
                <span>
                  Saved Merchant ID:{' '}
                  <strong className="font-mono text-foreground">{summary.merchantIdMasked}</strong> · Secret
                  key stored encrypted (AES-256-GCM). Leave blank to keep existing key when re-testing.
                </span>
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                  {provider === 'PHONEPE' ? 'Merchant ID (e.g. M22XXXX)' : 'Production MID'}
                </span>
                <input
                  type="text"
                  value={merchantId}
                  onChange={(e) => setMerchantId(e.target.value)}
                  disabled={!canEdit}
                  required={!sameSavedProvider}
                  placeholder={provider === 'PHONEPE' ? 'M22XXXXXXX' : 'PAYTM_MID_XXXX'}
                  className="h-11 w-full rounded-lg border border-input bg-card px-3 font-mono text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </label>

              <label className="block">
                <span className="mb-1 flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                  <KeyRound className="size-3" aria-hidden />
                  {provider === 'PHONEPE' ? 'Salt Key (AES-256 encrypted)' : 'Merchant Key (AES-256 encrypted)'}
                </span>
                <input
                  type="password"
                  value={secretKey}
                  onChange={(e) => setSecretKey(e.target.value)}
                  disabled={!canEdit}
                  required={!sameSavedProvider}
                  autoComplete="new-password"
                  placeholder={sameSavedProvider ? '•••••••• (unchanged)' : 'Paste your secret key'}
                  className="h-11 w-full rounded-lg border border-input bg-card px-3 font-mono text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </label>

              {provider === 'PHONEPE' ? (
                <label className="block sm:max-w-[180px]">
                  <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Salt Index
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={saltIndex}
                    onChange={(e) => setSaltIndex(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    disabled={!canEdit}
                    placeholder="1"
                    className="h-11 w-full rounded-lg border border-input bg-card px-3 font-mono text-xs text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                </label>
              ) : null}
            </div>

            <div className="rounded-lg border border-border/80 bg-card px-3 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                    Dedicated Venue Webhook URL
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-foreground">{webhookUrl}</p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyWebhook}
                  className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground hover:border-primary/50"
                >
                  {copiedWebhook ? <Check className="size-3.5 text-primary" /> : <Copy className="size-3.5" />}
                  {copiedWebhook ? 'Copied' : 'Copy URL'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-border bg-background/70 p-4 text-xs leading-5 text-muted-foreground">
            Razorpay is active as your primary online gateway (UPI, cards, and netbanking at 0% BookTurfly commission and negotiated 0.8% + GST Razorpay partner rate (vs 2.0% + GST published standard)). Complete or manage your Razorpay connection in the card above.
          </div>
        )}

        {feedback ? (
          <div
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={cn(
              'flex items-start gap-2 rounded-xl border p-3 text-xs font-semibold',
              feedback.type === 'success'
                ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                : 'border-destructive/30 bg-destructive/10 text-destructive'
            )}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
            ) : (
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            )}
            <span>{feedback.text}</span>
          </div>
        ) : null}

        {/* Step 3: Save & Test Connection */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-[11px] text-muted-foreground">
            {isDirectProvider
              ? 'Step 3: Fires a live ₹1 Dynamic QR test (60s expiry, no payment required) to verify your keys.'
              : 'Razorpay handles all online UPI and card payouts with automatic Pay at Venue fallback.'}
          </p>
          <Button type="submit" variant="premium" loading={saving} disabled={!canEdit}>
            {isDirectProvider ? 'Save & Test Connection (₹1 Check)' : 'Keep Razorpay Active'}
          </Button>
        </div>
      </form>
    </section>
  );
}

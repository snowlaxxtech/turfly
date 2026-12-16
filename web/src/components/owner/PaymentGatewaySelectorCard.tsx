'use client';

import * as React from 'react';
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import type {
  GatewayEnvironment,
  PhonePeCheckoutFlow,
  PhonePeOnboardingMode,
  PhonePeSubMerchantSummary,
  VenueGatewaySummary,
  VenuePaymentProvider,
} from '@/lib/payments/merchant-gateways/types';

export interface PhonePeOwnerPrefill {
  businessName?: string;
  ownerName?: string;
  email?: string;
  phone?: string;
}

interface PaymentGatewaySelectorCardProps {
  venueId: string;
  canEdit: boolean;
  appUrl: string;
  initialSummary: VenueGatewaySummary;
  initialPhonePeSubMerchant?: PhonePeSubMerchantSummary | null;
  prefill?: PhonePeOwnerPrefill;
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
    subtitle:
      '0% BookTurfly commission. negotiated 0.8% + GST Razorpay partner rate (vs 2.0% + GST published standard) with direct bank settlement (T+1 / Instant).',
  },
  {
    id: 'PHONEPE',
    title: 'PhonePe Payment Gateway',
    badge: 'PG v2 · UPI & QR',
    subtitle:
      'Official PhonePe PG v2 integration locked strictly to UPI Intent & Dynamic QR. Supports direct OAuth API keys and Sub-Merchant onboarding.',
    portalUrl: 'https://business.phonepe.com/',
    portalLabel: 'business.phonepe.com',
  },
  {
    id: 'PAYTM',
    title: 'Paytm for Business',
    badge: 'Paused',
    subtitle: 'Direct Paytm merchant integration is currently disabled. Use PhonePe PG, Razorpay, or Pay at Venue.',
    portalUrl: 'https://dashboard.paytm.com/',
    portalLabel: 'dashboard.paytm.com',
  },
];

export function PaymentGatewaySelectorCard({
  venueId,
  canEdit,
  appUrl,
  initialSummary,
  initialPhonePeSubMerchant = null,
  prefill,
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

  // PhonePe PG v2 state
  const [phonepeTab, setPhonepeTab] = React.useState<'direct_oauth' | 'submerchant'>(
    initialSummary.onboardingMode === 'partner_submerchant' ? 'submerchant' : 'direct_oauth'
  );
  const [clientId, setClientId] = React.useState('');
  const [clientSecret, setClientSecret] = React.useState('');
  const [clientVersion, setClientVersion] = React.useState(initialSummary.clientVersion || '1');
  const [checkoutFlow, setCheckoutFlow] = React.useState<PhonePeCheckoutFlow>(
    initialSummary.checkoutFlow || 'standard_v2'
  );
  const [webhookUsername, setWebhookUsername] = React.useState(initialSummary.webhookUsername || '');
  const [webhookPassword, setWebhookPassword] = React.useState('');
  const [generatedWebhookCreds, setGeneratedWebhookCreds] = React.useState<{
    username: string;
    password: string;
  } | null>(null);
  const [rotateWebhook, setRotateWebhook] = React.useState(false);

  // Shared / Paytm / Sub-merchant MID fields
  const [merchantId, setMerchantId] = React.useState('');
  const [secretKey, setSecretKey] = React.useState('');
  const saltIndex = initialSummary.saltIndex || '1';
  const [environment, setEnvironment] = React.useState<GatewayEnvironment>(
    initialSummary.environment || 'production'
  );

  // PhonePe Sub-Merchant Onboarding form state
  const [subMerchant, setSubMerchant] = React.useState<PhonePeSubMerchantSummary | null>(
    initialPhonePeSubMerchant
  );
  const [legalBusinessName, setLegalBusinessName] = React.useState(
    initialPhonePeSubMerchant?.legalBusinessName || prefill?.businessName || ''
  );
  const [businessType, setBusinessType] = React.useState(
    initialPhonePeSubMerchant?.businessType || 'proprietorship'
  );
  const [pan, setPan] = React.useState('');
  const [gstin, setGstin] = React.useState(initialPhonePeSubMerchant?.gstin || '');
  const [contactName, setContactName] = React.useState(
    initialPhonePeSubMerchant?.contactName || prefill?.ownerName || ''
  );
  const [contactEmail, setContactEmail] = React.useState(
    initialPhonePeSubMerchant?.contactEmail || prefill?.email || ''
  );
  const [contactPhone, setContactPhone] = React.useState(
    (initialPhonePeSubMerchant?.contactPhone || prefill?.phone || '').replace(/^\+?91[\s-]?/, '')
  );
  const [bankAccountNumber, setBankAccountNumber] = React.useState('');
  const [bankIfsc, setBankIfsc] = React.useState(initialPhonePeSubMerchant?.bankIfsc || '');
  const [subMerchantMidInput, setSubMerchantMidInput] = React.useState(
    initialPhonePeSubMerchant?.subMerchantId || ''
  );
  const [submittingOnboard, setSubmittingOnboard] = React.useState(false);

  const [saving, setSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copiedField, setCopiedField] = React.useState<'url' | 'user' | 'pass' | null>(null);

  const cleanBase = appUrl.replace(/\/+$/, '');
  const webhookUrl =
    provider === 'PHONEPE'
      ? `${cleanBase}/api/webhooks/phonepe/${venueId}`
      : provider === 'PAYTM'
        ? `${cleanBase}/api/webhooks/paytm/${venueId}`
        : `${cleanBase}/api/webhooks/razorpay`;

  async function copyText(value: string, field: 'url' | 'user' | 'pass') {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1800);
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
      const onboardingMode: PhonePeOnboardingMode =
        phonepeTab === 'submerchant' ? 'partner_submerchant' : 'direct_oauth';

      const payload =
        provider === 'PHONEPE'
          ? {
              provider: 'PHONEPE',
              onboardingMode,
              checkoutFlow,
              clientId: clientId.trim() || undefined,
              clientSecret: clientSecret.trim() || undefined,
              clientVersion: clientVersion.trim() || '1',
              merchantId:
                onboardingMode === 'partner_submerchant'
                  ? subMerchantMidInput.trim() || merchantId.trim() || undefined
                  : merchantId.trim() || undefined,
              webhookUsername: webhookUsername.trim() || undefined,
              webhookPassword: webhookPassword.trim() || undefined,
              rotateWebhookCredentials: rotateWebhook,
              environment,
              verifyNow: true,
            }
          : {
              provider,
              merchantId: merchantId.trim() || undefined,
              secretKey: secretKey.trim() || undefined,
              saltIndex: saltIndex.trim() || '1',
              environment,
              verifyNow: provider !== 'RAZORPAY',
            };

      const res = await fetch(`/api/owner/venues/${venueId}/payment-gateway`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        verified?: boolean;
        message?: string;
        error?: string;
        summary?: VenueGatewaySummary;
        webhookCredentials?: { username: string; password: string };
      };
      if (data.summary) {
        setSummary(data.summary);
        if (data.summary.webhookUsername) {
          setWebhookUsername(data.summary.webhookUsername);
        }
      }
      if (data.webhookCredentials) {
        setGeneratedWebhookCreds(data.webhookCredentials);
        setWebhookUsername(data.webhookCredentials.username);
      }
      setRotateWebhook(false);

      if (!res.ok || !data.ok) {
        setFeedback({
          type: 'error',
          text: data.error || data.message || 'Verification failed. Double-check your credentials.',
        });
        return;
      }

      setClientSecret('');
      setSecretKey('');
      setWebhookPassword('');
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

  async function handleSubMerchantOnboard() {
    if (!canEdit || submittingOnboard) return;
    setSubmittingOnboard(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/phonepe/submerchant/onboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          venueId,
          legalBusinessName,
          businessType,
          pan,
          gstin: gstin || undefined,
          contactName,
          contactEmail,
          contactPhone,
          bankAccountNumber: bankAccountNumber || undefined,
          bankIfsc: bankIfsc || undefined,
          beneficiaryName: legalBusinessName,
          subMerchantId: subMerchantMidInput.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        activated?: boolean;
        message?: string;
        error?: string;
        account?: PhonePeSubMerchantSummary;
        summary?: VenueGatewaySummary;
      };
      if (data.account) setSubMerchant(data.account);
      if (data.summary) setSummary(data.summary);

      if (!res.ok || !data.ok) {
        setFeedback({
          type: 'error',
          text: data.error || 'Could not submit PhonePe sub-merchant onboarding.',
        });
        return;
      }
      setBankAccountNumber('');
      setPan('');
      setFeedback({
        type: 'success',
        text: data.message || 'PhonePe sub-merchant onboarding details saved.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'Network error while submitting PhonePe sub-merchant onboarding.',
      });
    } finally {
      setSubmittingOnboard(false);
    }
  }

  const isDirectProvider =
    (provider === 'PHONEPE' && phonepeEnabled) || (provider === 'PAYTM' && paytmEnabled);
  const sameSavedProvider =
    summary.provider === provider &&
    (summary.hasSecretKey || summary.onboardingMode === 'partner_submerchant');
  const partnerUrl = summary.partnerOnboardingUrl || 'https://business.phonepe.com/register';

  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
            <Sparkles className="size-3.5" aria-hidden /> Online Payment Gateway
          </p>
          <h2 className="mt-1 font-display text-xl font-bold text-foreground">
            Gateway Routing &amp; Direct UPI
          </h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            0% BookTurfly commission. Route player payments via PhonePe Payment Gateway (PG v2 - UPI Intent &amp; Dynamic QR) or Razorpay (0.8% + GST partner rate). Pay at Venue stays free anytime.
          </p>
        </div>

        {summary.isVerified &&
        summary.provider !== 'RAZORPAY' &&
        isProviderEnabled(summary.provider) ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="size-3.5" aria-hidden />
            ACTIVE: {summary.provider === 'PHONEPE' ? 'PhonePe PG v2 (UPI + QR)' : 'Paytm for Business'}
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

        {/* Step 2: PhonePe PG v2 Setup (Direct OAuth API Keys OR Partner Sub-Merchant Onboarding) */}
        {provider === 'PHONEPE' && phonepeEnabled ? (
          <div className="space-y-4 rounded-xl border border-border bg-background/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="tablist"
                aria-label="PhonePe PG onboarding mode"
                className="grid w-full grid-cols-2 rounded-xl border border-border bg-card p-1 sm:inline-flex sm:w-auto"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={phonepeTab === 'direct_oauth'}
                  onClick={() => {
                    setPhonepeTab('direct_oauth');
                    setFeedback(null);
                  }}
                  className={cn(
                    'min-h-10 rounded-lg px-3 text-xs font-bold transition-colors',
                    phonepeTab === 'direct_oauth'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  Direct PG v2 API Keys
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={phonepeTab === 'submerchant'}
                  onClick={() => {
                    setPhonepeTab('submerchant');
                    setFeedback(null);
                  }}
                  className={cn(
                    'min-h-10 rounded-lg px-3 text-xs font-bold transition-colors',
                    phonepeTab === 'submerchant'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  Sub-Merchant Onboarding
                </button>
              </div>

              <div className="inline-flex rounded-lg border border-border bg-card p-0.5 text-[11px]">
                {(['production', 'sandbox'] as const).map((envOption) => (
                  <button
                    key={envOption}
                    type="button"
                    onClick={() => setEnvironment(envOption)}
                    className={cn(
                      'min-h-9 rounded-md px-2.5 py-1 font-semibold capitalize transition-colors',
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

            {phonepeTab === 'direct_oauth' ? (
              <div className="space-y-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-foreground">
                    Step 2. PhonePe Payment Gateway (v2 OAuth) Credentials
                  </p>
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
                      </a>{' '}
                      and open <strong>Developer Settings -&gt; API Keys</strong>.
                    </li>
                    <li>Copy your v2 <strong>Client ID</strong>, <strong>Client Secret</strong>, and <strong>Client Version</strong> (usually <code>1</code>).</li>
                    <li>Paste the Webhook URL, Username, and Password shown below into <strong>Developer Settings -&gt; Webhooks</strong> and enable <code>checkout.order.completed</code> &amp; <code>checkout.order.failed</code>.</li>
                  </ol>
                </div>

                {sameSavedProvider && (summary.clientIdMasked || summary.merchantIdMasked) ? (
                  <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
                    <Lock className="size-3.5 shrink-0 text-primary" aria-hidden />
                    <span>
                      Saved Client ID:{' '}
                      <strong className="font-mono text-foreground">
                        {summary.clientIdMasked || summary.merchantIdMasked}
                      </strong>{' '}
                      · Client Secret stored encrypted (AES-256-GCM). Leave blank to keep existing secret when re-testing.
                    </span>
                  </div>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                      PhonePe Client ID *
                    </span>
                    <input
                      type="text"
                      value={clientId}
                      onChange={(e) => setClientId(e.target.value)}
                      disabled={!canEdit}
                      required={!sameSavedProvider}
                      placeholder={
                        environment === 'sandbox' ? 'TEST-M22XXXXXXX_XXXXX' : 'SU2504XXXXXXXXXXXX'
                      }
                      className="h-11 w-full rounded-lg border border-input bg-card px-3 font-mono text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                      <KeyRound className="size-3" aria-hidden />
                      PhonePe Client Secret (AES-256 encrypted) *
                    </span>
                    <input
                      type="password"
                      value={clientSecret}
                      onChange={(e) => setClientSecret(e.target.value)}
                      disabled={!canEdit}
                      required={!sameSavedProvider}
                      autoComplete="new-password"
                      placeholder={sameSavedProvider ? '•••••••• (unchanged)' : 'Paste v2 Client Secret'}
                      className="h-11 w-full rounded-lg border border-input bg-card px-3 font-mono text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                      Client Version
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={clientVersion}
                      onChange={(e) => setClientVersion(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      disabled={!canEdit}
                      placeholder="1"
                      className="h-11 w-full rounded-lg border border-input bg-card px-3 font-mono text-xs text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                      UPI Checkout Flow
                    </span>
                    <select
                      value={checkoutFlow}
                      onChange={(e) => setCheckoutFlow(e.target.value as PhonePeCheckoutFlow)}
                      disabled={!canEdit}
                      className="h-11 w-full rounded-lg border border-input bg-card px-3 text-xs font-medium text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    >
                      <option value="standard_v2">
                        Standard Checkout v2 (Recommended · UPI Intent &amp; QR PayPage)
                      </option>
                      <option value="custom_v2">
                        Custom Checkout v2 (Direct S2S QR/Intent · Auto-fallbacks to Standard)
                      </option>
                    </select>
                  </label>
                </div>

                {/* PhonePe PG v2 Webhook Credentials Box */}
                <div className="space-y-3 rounded-xl border border-border/80 bg-card p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-primary">
                      PhonePe v2 Webhook Configuration (SHA-256 Username &amp; Password)
                    </p>
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => setRotateWebhook((prev) => !prev)}
                      className={cn(
                        'inline-flex min-h-9 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors',
                        rotateWebhook
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border bg-background text-muted-foreground hover:text-foreground'
                      )}
                    >
                      <RefreshCw className="size-3" aria-hidden />
                      {rotateWebhook ? 'Will generate new password on Save' : 'Generate new webhook password'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Webhook URL
                      </p>
                      <p className="truncate font-mono text-[11px] text-foreground">{webhookUrl}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyText(webhookUrl, 'url')}
                      className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground hover:border-primary/50"
                    >
                      {copiedField === 'url' ? <Check className="size-3.5 text-primary" /> : <Copy className="size-3.5" />}
                      {copiedField === 'url' ? 'Copied' : 'Copy URL'}
                    </button>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Webhook Username (or leave blank to auto-generate)
                      </span>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={webhookUsername}
                          onChange={(e) => setWebhookUsername(e.target.value)}
                          disabled={!canEdit}
                          placeholder={`bt_pp_${venueId.replace(/-/g, '').slice(0, 12)}`}
                          className="h-10 w-full rounded-lg border border-input bg-background px-2.5 font-mono text-xs text-foreground"
                        />
                        {webhookUsername ? (
                          <button
                            type="button"
                            onClick={() => void copyText(webhookUsername, 'user')}
                            className="inline-flex min-h-10 shrink-0 items-center rounded-lg border border-border bg-background px-2.5 text-xs font-semibold"
                            aria-label="Copy webhook username"
                          >
                            {copiedField === 'user' ? <Check className="size-3.5 text-primary" /> : <Copy className="size-3.5" />}
                          </button>
                        ) : null}
                      </div>
                    </label>

                    <label className="block">
                      <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Webhook Password {summary.hasWebhookPassword ? '(saved encrypted)' : '(auto-generated on Save)'}
                      </span>
                      <input
                        type="password"
                        value={webhookPassword}
                        onChange={(e) => setWebhookPassword(e.target.value)}
                        disabled={!canEdit}
                        autoComplete="new-password"
                        placeholder={
                          summary.hasWebhookPassword
                            ? '•••••••• (unchanged unless typed)'
                            : 'Leave blank to auto-generate'
                        }
                        className="h-10 w-full rounded-lg border border-input bg-background px-2.5 font-mono text-xs text-foreground"
                      />
                    </label>
                  </div>

                  {generatedWebhookCreds ? (
                    <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs">
                      <p className="font-bold text-emerald-800 dark:text-emerald-300">
                        Copy your generated Webhook Username &amp; Password into PhonePe Dashboard now:
                      </p>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-background px-3 py-2 font-mono text-[11px]">
                        <span>
                          User: <strong>{generatedWebhookCreds.username}</strong> · Pass:{' '}
                          <strong>{generatedWebhookCreds.password}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => void copyText(generatedWebhookCreds.password, 'pass')}
                          className="inline-flex min-h-9 items-center gap-1 rounded-md bg-primary px-2.5 font-sans text-[11px] font-bold text-primary-foreground"
                        >
                          {copiedField === 'pass' ? <Check className="size-3" /> : <Copy className="size-3" />}
                          {copiedField === 'pass' ? 'Copied Password' : 'Copy Password'}
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : (
              /* Sub-Merchant Onboarding Tab */
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-foreground">
                      <Building2 className="size-3.5 text-primary" aria-hidden />
                      PhonePe Sub-Merchant Onboarding (BookTurfly Partner Program)
                    </p>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      Don&apos;t have PhonePe PG API keys yet? Submit your business details below and complete PhonePe KYC via our Partner portal. Once PhonePe assigns your Sub-Merchant MID (<code>M22...</code>), BookTurfly routes UPI Intent &amp; Dynamic QR directly to your bank account via <code>X-MERCHANT-ID</code>.
                    </p>
                  </div>
                  <a
                    href={partnerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-primary/40 bg-primary/10 px-3.5 text-xs font-bold text-primary hover:bg-primary/15"
                  >
                    Open PhonePe Partner Registration <ExternalLink className="size-3.5" aria-hidden />
                  </a>
                </div>

                {subMerchant && subMerchant.onboardingStatus !== 'not_started' ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs">
                    <span>
                      Status:{' '}
                      <strong className="uppercase text-primary">{subMerchant.onboardingStatus.replace('_', ' ')}</strong>
                      {subMerchant.panMasked ? ` · PAN ${subMerchant.panMasked}` : ''}
                      {subMerchant.subMerchantId ? ` · MID ${subMerchant.subMerchantId}` : ''}
                    </span>
                  </div>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Legal Business / Proprietor Name *
                    </span>
                    <input
                      type="text"
                      value={legalBusinessName}
                      onChange={(e) => setLegalBusinessName(e.target.value)}
                      disabled={!canEdit}
                      placeholder="e.g. Greenlane Sports Arena"
                      className="h-11 w-full rounded-lg border border-input bg-card px-3 text-xs text-foreground"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Business Type
                    </span>
                    <select
                      value={businessType}
                      onChange={(e) => setBusinessType(e.target.value)}
                      disabled={!canEdit}
                      className="h-11 w-full rounded-lg border border-input bg-card px-3 text-xs text-foreground"
                    >
                      <option value="proprietorship">Sole Proprietorship</option>
                      <option value="partnership">Partnership</option>
                      <option value="llp">LLP</option>
                      <option value="private_limited">Private Limited</option>
                      <option value="public_limited">Public Limited</option>
                      <option value="trust">Trust / Society</option>
                    </select>
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Business / Owner PAN *
                    </span>
                    <input
                      type="text"
                      value={pan}
                      onChange={(e) => setPan(e.target.value.toUpperCase().slice(0, 10))}
                      disabled={!canEdit}
                      placeholder={subMerchant?.panMasked || 'ABCDE1234F'}
                      className="h-11 w-full rounded-lg border border-input bg-card px-3 font-mono text-xs uppercase text-foreground"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      GSTIN (Optional)
                    </span>
                    <input
                      type="text"
                      value={gstin}
                      onChange={(e) => setGstin(e.target.value.toUpperCase().slice(0, 15))}
                      disabled={!canEdit}
                      placeholder="27ABCDE1234F1Z5"
                      className="h-11 w-full rounded-lg border border-input bg-card px-3 font-mono text-xs uppercase text-foreground"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Owner Contact Name *
                    </span>
                    <input
                      type="text"
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      disabled={!canEdit}
                      placeholder="Full Name"
                      className="h-11 w-full rounded-lg border border-input bg-card px-3 text-xs text-foreground"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      10-Digit Mobile Number *
                    </span>
                    <input
                      type="tel"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      disabled={!canEdit}
                      placeholder="9876543210"
                      className="h-11 w-full rounded-lg border border-input bg-card px-3 font-mono text-xs text-foreground"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Business Email *
                    </span>
                    <input
                      type="email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      disabled={!canEdit}
                      placeholder="owner@yourturf.in"
                      className="h-11 w-full rounded-lg border border-input bg-card px-3 text-xs text-foreground"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Settlement Bank IFSC (Optional)
                    </span>
                    <input
                      type="text"
                      value={bankIfsc}
                      onChange={(e) => setBankIfsc(e.target.value.toUpperCase().slice(0, 11))}
                      disabled={!canEdit}
                      placeholder="HDFC0001234"
                      className="h-11 w-full rounded-lg border border-input bg-card px-3 font-mono text-xs uppercase text-foreground"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Settlement Bank Account No. (Optional · only last 4 stored)
                    </span>
                    <input
                      type="password"
                      value={bankAccountNumber}
                      onChange={(e) => setBankAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 18))}
                      disabled={!canEdit}
                      autoComplete="off"
                      placeholder={
                        subMerchant?.bankAccountLast4
                          ? `•••• ${subMerchant.bankAccountLast4}`
                          : 'Bank account number'
                      }
                      className="h-11 w-full rounded-lg border border-input bg-card px-3 font-mono text-xs text-foreground"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Assigned PhonePe Sub-Merchant MID (Once KYC Approved)
                    </span>
                    <input
                      type="text"
                      value={subMerchantMidInput}
                      onChange={(e) => setSubMerchantMidInput(e.target.value)}
                      disabled={!canEdit}
                      placeholder="M22XXXXXXX (leave blank if applying new)"
                      className="h-11 w-full rounded-lg border border-input bg-card px-3 font-mono text-xs text-foreground"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <p className="text-[11px] text-muted-foreground">
                    PAN is masked and bank details only retain the last 4 digits in BookTurfly.
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    loading={submittingOnboard}
                    disabled={!canEdit}
                    onClick={() => void handleSubMerchantOnboard()}
                  >
                    Submit Sub-Merchant Application
                  </Button>
                </div>
              </div>
            )}
          </div>
        ) : provider === 'PAYTM' && paytmEnabled ? (
          /* Paytm branch preserved */
          <div className="space-y-4 rounded-xl border border-border bg-background/70 p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                  Production MID
                </span>
                <input
                  type="text"
                  value={merchantId}
                  onChange={(e) => setMerchantId(e.target.value)}
                  disabled={!canEdit}
                  required={!sameSavedProvider}
                  placeholder="PAYTM_MID_XXXX"
                  className="h-11 w-full rounded-lg border border-input bg-card px-3 font-mono text-xs text-foreground"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                  Merchant Key (AES-256 encrypted)
                </span>
                <input
                  type="password"
                  value={secretKey}
                  onChange={(e) => setSecretKey(e.target.value)}
                  disabled={!canEdit}
                  required={!sameSavedProvider}
                  placeholder="16, 24, or 32 char key"
                  className="h-11 w-full rounded-lg border border-input bg-card px-3 font-mono text-xs text-foreground"
                />
              </label>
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
              ? 'Step 3: Authenticates via PhonePe PG v2 OAuth and creates a live ₹1 UPI Intent + Dynamic QR order check (no payment required).'
              : 'Razorpay handles all online UPI and card payouts with automatic Pay at Venue fallback.'}
          </p>
          <Button type="submit" variant="premium" loading={saving} disabled={!canEdit}>
            {isDirectProvider
              ? phonepeTab === 'submerchant' && provider === 'PHONEPE'
                ? 'Verify & Activate Sub-Merchant MID (₹1 Check)'
                : 'Save & Verify PhonePe PG v2 (₹1 Check)'
              : 'Keep Razorpay Active'}
          </Button>
        </div>
      </form>
    </section>
  );
}

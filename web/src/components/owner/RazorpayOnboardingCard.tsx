'use client';

import * as React from 'react';
import {
  AlertCircle,
  BadgeCheck,
  Building2,
  ExternalLink,
  Landmark,
  RefreshCw,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/Button';
import { RazorpayConnectCard, type RazorpayConnectionSummary } from './RazorpayConnectCard';

export interface RazorpayAggregatorSummary {
  status: 'not_started' | 'created' | 'under_review' | 'needs_clarification' | 'activated' | 'suspended';
  razorpayAccountId: string | null;
  razorpayProductId: string | null;
  legalBusinessName: string | null;
  beneficiaryName: string | null;
  bankAccountLast4: string | null;
  bankIfsc: string | null;
  requirements: Array<{ field: string; reason: string }>;
  onboardingUrl: string | null;
  updatedAt: string | null;
}

export interface RazorpayOnboardingPrefill {
  businessName?: string;
  ownerName?: string;
  email?: string;
  phone?: string;
  street?: string;
  city?: string;
  state?: string;
  postalCode?: string;
}

export function RazorpayOnboardingCard({
  venueId,
  canEdit,
  returnTo,
  oauthConfigured,
  aggregatorConfigured,
  oauthConnection,
  aggregatorAccount,
  prefill,
  optionalBadge,
  isActiveGateway = true,
}: {
  venueId: string;
  canEdit: boolean;
  returnTo?: string;
  oauthConfigured: boolean;
  aggregatorConfigured: boolean;
  oauthConnection: RazorpayConnectionSummary;
  aggregatorAccount: RazorpayAggregatorSummary;
  prefill?: RazorpayOnboardingPrefill;
  optionalBadge?: boolean;
  isActiveGateway?: boolean;
}) {
  const [tab, setTab] = React.useState<'oauth' | 'api'>(
    oauthConfigured || oauthConnection.status === 'active' ? 'oauth' : 'api'
  );
  const [account, setAccount] = React.useState<RazorpayAggregatorSummary>(aggregatorAccount);
  const [submitting, setSubmitting] = React.useState(false);
  const [syncing, setSyncing] = React.useState(false);
  const [error, setError] = React.useState('');
  const [success, setSuccess] = React.useState('');

  const [legalBusinessName, setLegalBusinessName] = React.useState(
    aggregatorAccount.legalBusinessName || prefill?.businessName || ''
  );
  const [businessType, setBusinessType] = React.useState('proprietorship');
  const [ownerName, setOwnerName] = React.useState(prefill?.ownerName || '');
  const [email, setEmail] = React.useState(prefill?.email || '');
  const [phone, setPhone] = React.useState((prefill?.phone || '').replace(/^\+91/, ''));
  const [pan, setPan] = React.useState('');
  const [gst, setGst] = React.useState('');
  const [street, setStreet] = React.useState(prefill?.street || '');
  const [city, setCity] = React.useState(prefill?.city || '');
  const [state, setState] = React.useState(prefill?.state || '');
  const [postalCode, setPostalCode] = React.useState(prefill?.postalCode || '');
  const [bankAccountNumber, setBankAccountNumber] = React.useState('');
  const [bankIfsc, setBankIfsc] = React.useState('');
  const [beneficiaryName, setBeneficiaryName] = React.useState(
    aggregatorAccount.beneficiaryName || prefill?.ownerName || prefill?.businessName || ''
  );

  async function handleOnboard(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit || submitting) return;
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      const res = await fetch('/api/razorpay/aggregator/onboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          venueId,
          legalBusinessName,
          customerFacingName: prefill?.businessName || legalBusinessName,
          businessType,
          ownerName,
          email,
          phone,
          pan: pan.trim().toUpperCase(),
          gst: gst.trim().toUpperCase(),
          street,
          city,
          state,
          postalCode,
          bankAccountNumber: bankAccountNumber.trim(),
          bankIfsc: bankIfsc.trim().toUpperCase(),
          beneficiaryName,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.account) {
        setError(data.error || 'Could not submit Razorpay onboarding. Check your details and try again.');
        return;
      }
      setAccount(data.account);
      setBankAccountNumber('');
      setSuccess('Bank & KYC details submitted to Razorpay. Payouts will settle directly to your bank account once activated.');
    } catch {
      setError('Network error while connecting to Razorpay.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSyncStatus() {
    if (syncing) return;
    setSyncing(true);
    setError('');
    try {
      const res = await fetch(
        `/api/razorpay/aggregator/status?venue_id=${encodeURIComponent(venueId)}&sync=1`,
        { cache: 'no-store' }
      );
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.account) {
        setAccount(data.account);
      } else {
        setError(data.error || 'Could not refresh status right now.');
      }
    } catch {
      setError('Could not reach server to refresh status.');
    } finally {
      setSyncing(false);
    }
  }

  const isActivated = account.status === 'activated';
  const hasStarted = account.status !== 'not_started' && Boolean(account.razorpayAccountId);

  return (
    <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <Landmark className="size-5" aria-hidden />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-base font-bold text-foreground">
                Direct Bank Payouts (Razorpay)
              </h3>
              {optionalBadge ? <Badge variant="secondary">Optional - do now or later</Badge> : null}
            </div>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              0% BookTurfly commission. Receive player UPI, card, and netbanking payouts directly into your bank (T+1 / Instant; negotiated 0.8% + GST Razorpay partner rate (vs 2.0% + GST published standard)).
            </p>
          </div>
        </div>
        {isActivated ? (
          <Badge variant="default" className="gap-1">
            <BadgeCheck className="size-3.5" aria-hidden /> Payouts active
          </Badge>
        ) : hasStarted ? (
          <Badge variant="warn">{account.status.replace(/_/g, ' ')}</Badge>
        ) : null}
      </div>

      {/* Simple 2-way toggle: 1-Click Connect with Razorpay (OAuth) primary, Bank & PAN fallback */}
      <div role="tablist" className="inline-flex rounded-xl border border-border bg-background p-1">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'oauth'}
          onClick={() => setTab('oauth')}
          className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold transition-colors ${
            tab === 'oauth' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <ExternalLink className="size-3.5" aria-hidden /> Connect with Razorpay
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'api'}
          onClick={() => setTab('api')}
          className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold transition-colors ${
            tab === 'api' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Building2 className="size-3.5" aria-hidden /> New bank &amp; PAN setup
        </button>
      </div>

      {tab === 'oauth' ? (
        <RazorpayConnectCard
          venueId={venueId}
          connection={oauthConnection}
          canEdit={canEdit}
          returnTo={returnTo}
          oauthConfigured={oauthConfigured}
          isActiveGateway={isActiveGateway}
        />
      ) : (
        <div className="space-y-4">
          {hasStarted ? (
            <div className="rounded-xl border border-border bg-background p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-foreground">
                    {account.legalBusinessName || 'Linked payout account'}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                    Account ID: {account.razorpayAccountId}
                    {account.bankAccountLast4 ? ` · Bank ****${account.bankAccountLast4} (${account.bankIfsc})` : ''}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleSyncStatus}
                  loading={syncing}
                  className="h-9"
                >
                  <RefreshCw className="size-3.5" aria-hidden /> Refresh status
                </Button>
              </div>
              {account.requirements.length > 0 ? (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                  <p className="font-bold">Pending Razorpay KYC items:</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4">
                    {account.requirements.map((req, idx) => (
                      <li key={`${req.field}-${idx}`}>
                        <span className="font-semibold">{req.field}:</span> {req.reason}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {account.onboardingUrl ? (
                <a
                  href={account.onboardingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-bold text-primary-foreground"
                >
                  Complete KYC on Razorpay <ExternalLink className="size-3.5" aria-hidden />
                </a>
              ) : null}
            </div>
          ) : null}

          {!isActivated && canEdit ? (
            <form onSubmit={handleOnboard} className="space-y-3">
              {!aggregatorConfigured ? (
                <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                  Razorpay partner onboarding is not active on this environment yet. You can skip this step now, launch with Pay at Venue, and connect Razorpay later from Payments.
                </p>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-foreground">Business / Turf legal name</span>
                  <input
                    required
                    value={legalBusinessName}
                    onChange={(e) => setLegalBusinessName(e.target.value)}
                    placeholder="e.g. Greenlane Sports Arena"
                    className="h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-foreground">Business type</span>
                  <select
                    value={businessType}
                    onChange={(e) => setBusinessType(e.target.value)}
                    className="h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground"
                  >
                    <option value="proprietorship">Proprietorship</option>
                    <option value="individual">Individual</option>
                    <option value="partnership">Partnership</option>
                    <option value="llp">LLP</option>
                    <option value="private_limited">Private Limited</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-foreground">Owner full name (as on PAN)</span>
                  <input
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Full name"
                    className="h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-foreground">PAN number</span>
                  <input
                    required
                    maxLength={10}
                    value={pan}
                    onChange={(e) => setPan(e.target.value.toUpperCase())}
                    placeholder="ABCDE1234F"
                    className="h-11 w-full rounded-xl border border-border bg-background px-3 font-mono text-sm uppercase text-foreground"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-foreground">Bank account number</span>
                  <input
                    required
                    inputMode="numeric"
                    value={bankAccountNumber}
                    onChange={(e) => setBankAccountNumber(e.target.value.replace(/\D/g, ''))}
                    placeholder="9 to 18 digits"
                    className="h-11 w-full rounded-xl border border-border bg-background px-3 font-mono text-sm text-foreground"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-foreground">IFSC code</span>
                  <input
                    required
                    maxLength={11}
                    value={bankIfsc}
                    onChange={(e) => setBankIfsc(e.target.value.toUpperCase())}
                    placeholder="HDFC0001234"
                    className="h-11 w-full rounded-xl border border-border bg-background px-3 font-mono text-sm uppercase text-foreground"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-foreground">Account holder name</span>
                  <input
                    required
                    value={beneficiaryName}
                    onChange={(e) => setBeneficiaryName(e.target.value)}
                    placeholder="Name as on bank passbook"
                    className="h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-foreground">GSTIN (optional)</span>
                  <input
                    maxLength={15}
                    value={gst}
                    onChange={(e) => setGst(e.target.value.toUpperCase())}
                    placeholder="Leave blank if not GST registered"
                    className="h-11 w-full rounded-xl border border-border bg-background px-3 font-mono text-sm uppercase text-foreground"
                  />
                </label>
              </div>

              <details className="rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs">
                <summary className="cursor-pointer font-semibold text-muted-foreground">
                  Contact &amp; address (auto-filled from turf details)
                </summary>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-foreground">Email</span>
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="h-10 w-full rounded-lg border border-border bg-card px-3 text-xs text-foreground"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-foreground">Mobile (10 digits)</span>
                    <input
                      required
                      inputMode="numeric"
                      maxLength={10}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      className="h-10 w-full rounded-lg border border-border bg-card px-3 font-mono text-xs text-foreground"
                    />
                  </label>
                  <label className="block space-y-1 sm:col-span-2">
                    <span className="text-[11px] font-bold text-foreground">Street address</span>
                    <input
                      required
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                      className="h-10 w-full rounded-lg border border-border bg-card px-3 text-xs text-foreground"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-foreground">City</span>
                    <input
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="h-10 w-full rounded-lg border border-border bg-card px-3 text-xs text-foreground"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-bold text-foreground">State</span>
                      <input
                        required
                        value={state}
                        onChange={(e) => setState(e.target.value)}
                        className="h-10 w-full rounded-lg border border-border bg-card px-3 text-xs text-foreground"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[11px] font-bold text-foreground">PIN code</span>
                      <input
                        required
                        maxLength={6}
                        value={postalCode}
                        onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        className="h-10 w-full rounded-lg border border-border bg-card px-3 font-mono text-xs text-foreground"
                      />
                    </label>
                  </div>
                </div>
              </details>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="submit"
                  variant="premium"
                  className="h-11"
                  loading={submitting}
                  disabled={!aggregatorConfigured || submitting}
                >
                  {hasStarted ? 'Update bank details on Razorpay' : 'Submit & link bank with Razorpay'}
                </Button>
                {account.onboardingUrl ? (
                  <a
                    href={account.onboardingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-border px-4 text-xs font-bold text-foreground hover:border-primary/40"
                  >
                    Or use Razorpay Hosted UI <ExternalLink className="size-3.5" aria-hidden />
                  </a>
                ) : null}
              </div>
            </form>
          ) : null}

          {error ? (
            <p role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs font-semibold text-destructive">
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
            </p>
          ) : null}
          {success ? (
            <p role="status" className="rounded-xl border border-primary/30 bg-primary/10 p-3 text-xs font-semibold text-primary">
              {success}
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}

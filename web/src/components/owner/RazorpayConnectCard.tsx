'use client';

import * as React from 'react';
import { BadgeCheck, ExternalLink, Landmark, Link2Off, Loader2, QrCode, Smartphone } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/Button';

export interface RazorpayConnectionSummary {
  status: 'active' | 'revoked' | 'expired' | 'disconnected';
  razorpayAccountId: string | null;
  tokenExpiresAt?: string | null;
  hasPublicToken?: boolean;
  lastRefreshError?: string | null;
  updatedAt?: string | null;
}

export function RazorpayConnectCard({
  venueId,
  connection,
  canEdit,
  returnTo,
  oauthConfigured,
  isActiveGateway = true,
}: {
  venueId: string;
  connection: RazorpayConnectionSummary;
  canEdit: boolean;
  returnTo?: string;
  oauthConfigured: boolean;
  isActiveGateway?: boolean;
}) {
  const [status, setStatus] = React.useState(connection.status);
  const [accountId, setAccountId] = React.useState(connection.razorpayAccountId);
  const [revoking, setRevoking] = React.useState(false);
  const [error, setError] = React.useState('');

  const connectHref = `/api/razorpay/oauth/connect?venue_id=${encodeURIComponent(venueId)}${
    returnTo ? `&return_to=${encodeURIComponent(returnTo)}` : ''
  }`;

  async function handleDisconnect() {
    setRevoking(true);
    setError('');
    try {
      const res = await fetch('/api/razorpay/oauth/revoke', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ venueId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not disconnect Razorpay.');
      } else {
        setStatus('revoked');
        setAccountId(null);
      }
    } catch {
      setError('Network error while disconnecting Razorpay.');
    } finally {
      setRevoking(false);
    }
  }

  const needsAttention =
    status === 'active' && (Boolean(connection.lastRefreshError) || connection.hasPublicToken === false);

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
            Direct UPI settlement
          </p>
          <h2 className="mt-1 font-display text-xl font-bold text-foreground">
            Razorpay Partner Account
          </h2>
          <p className="mt-1.5 max-w-xl text-xs leading-5 text-muted-foreground">
            Connect your own Razorpay account via OAuth. Every slot booking (30-40% advance or full amount)
            collects via UPI Intent, Dynamic UPI QR, or cards and settles directly into your bank (T+1 / Instant)
            at 0% BookTurfly commission (negotiated 0.8% + GST Razorpay partner rate (vs 2.0% + GST published standard)).
          </p>
        </div>

        {needsAttention ? (
          <Badge variant="warn">Reconnect needed</Badge>
        ) : status === 'active' ? (
          <Badge variant="lime">
            <BadgeCheck className="size-3.5" aria-hidden /> {isActiveGateway ? 'Active · Connected' : 'Connected (Standby)'}
          </Badge>
        ) : status === 'expired' ? (
          <Badge variant="warn">Reconnect needed</Badge>
        ) : status === 'revoked' ? (
          <Badge variant="outline">Disconnected</Badge>
        ) : (
          <Badge variant="outline">Not connected</Badge>
        )}
      </div>

      {needsAttention ? (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-xs font-semibold text-destructive"
        >
          {connection.lastRefreshError ||
            'Razorpay session needs reconnection to issue Checkout public tokens. Click Reconnect with Razorpay below.'}
        </div>
      ) : null}

      {status === 'active' && accountId ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/[0.04] p-3.5 text-xs">
          <div>
            <p className="text-muted-foreground">Connected Razorpay Account ID</p>
            <p className="mt-0.5 font-mono text-sm font-bold text-foreground">{accountId}</p>
          </div>
          <div className="text-right text-[11px] text-muted-foreground">
            <p className="font-semibold text-primary">Scope: read_write · Auto-refresh active</p>
            {connection.tokenExpiresAt ? (
              <p className="mt-0.5">
                Next refresh before {new Date(connection.tokenExpiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-background p-3">
          <Smartphone className="size-4 text-primary" aria-hidden />
          <p className="mt-1.5 text-xs font-bold text-foreground">UPI Intent</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">One-tap GPay, PhonePe &amp; Paytm on mobile.</p>
        </div>
        <div className="rounded-xl border border-border bg-background p-3">
          <QrCode className="size-4 text-primary" aria-hidden />
          <p className="mt-1.5 text-xs font-bold text-foreground">Dynamic UPI QR</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">Fixed-amount single-use QR for desktop &amp; counter.</p>
        </div>
        <div className="rounded-xl border border-border bg-background p-3">
          <Landmark className="size-4 text-primary" aria-hidden />
          <p className="mt-1.5 text-xs font-bold text-foreground">Direct to your bank</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">Settled directly into your Razorpay merchant account.</p>
        </div>
      </div>

      {error ? (
        <p role="alert" className="mt-3 text-xs font-semibold text-destructive">{error}</p>
      ) : null}

      {!oauthConfigured ? (
        <p className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/[0.06] p-3 text-xs text-amber-800 dark:text-amber-300">
          Razorpay Partner OAuth is not enabled on this environment yet. You can continue with Pay at Venue right away and connect Razorpay anytime from Payments.
        </p>
      ) : null}

      {canEdit ? (
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          {status !== 'active' || needsAttention ? (
            <a
              href={connectHref}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 text-xs font-bold text-primary-foreground transition-all hover:brightness-110"
            >
              {needsAttention ? 'Reconnect with Razorpay' : 'Connect with Razorpay'}{' '}
              <ExternalLink className="size-3.5" aria-hidden />
            </a>
          ) : null}
          {status === 'active' ? (
            <Button
              type="button"
              variant="outline"
              onClick={handleDisconnect}
              disabled={revoking}
              className="min-h-11"
            >
              {revoking ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Link2Off className="size-4" aria-hidden />}
              Disconnect Razorpay
            </Button>
          ) : null}
        </div>
      ) : (
        <p className="mt-4 text-xs text-muted-foreground">
          Only the venue owner can connect or disconnect Razorpay.
        </p>
      )}
    </section>
  );
}

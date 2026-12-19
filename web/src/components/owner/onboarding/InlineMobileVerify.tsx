'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { startOwnerPhoneVerification, verifyOwnerPhone } from '@/app/owner/auth-actions';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CheckCircle2, ShieldCheck, Smartphone, X } from 'lucide-react';

export function InlineMobileVerify({
  currentPhone,
  verified,
  onVerified,
  onClose,
}: {
  currentPhone: string | null;
  verified: boolean;
  onVerified?: (phone: string) => void;
  onClose?: () => void;
}) {
  const [sendState, sendAction, sending] = useActionState(
    async (_: unknown, fd: FormData) => startOwnerPhoneVerification(null, fd),
    null as any
  );
  const [verifyState, verifyAction, verifying] = useActionState(
    async (_: unknown, fd: FormData) => {
      const res = await verifyOwnerPhone(null, fd);
      if (res && 'ok' in res && res.ok && res.verified) {
        onVerified?.(String(res.phone || ''));
      }
      return res;
    },
    null as any
  );
  const [phone, setPhone] = React.useState(currentPhone?.replace(/^\+91/, '') || '');
  const [countdown, setCountdown] = React.useState(0);
  const [tcLoading, setTcLoading] = React.useState(false);
  const [tcNonce, setTcNonce] = React.useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      return window.sessionStorage.getItem('turfly_owner_tc_nonce');
    } catch {
      return null;
    }
  });
  const [tcError, setTcError] = React.useState('');
  const [tcVerifiedPhone, setTcVerifiedPhone] = React.useState<string | null>(null);
  const onVerifiedRef = React.useRef(onVerified);
  onVerifiedRef.current = onVerified;

  React.useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  // Poll Truecaller & owner phone verification status immediately on return from Truecaller app
  React.useEffect(() => {
    if (verified || tcVerifiedPhone) return;
    let active = true;
    const clearNonce = () => {
      try {
        window.sessionStorage.removeItem('turfly_owner_tc_nonce');
      } catch {
        // ignore
      }
      setTcNonce(null);
    };
    const checkStatus = async () => {
      try {
        const query = tcNonce
          ? `requestNonce=${encodeURIComponent(tcNonce)}`
          : 'latest=1';
        const res = await fetch(`/api/verification/truecaller/status?${query}`, {
          cache: 'no-store',
        });
        if (!res.ok || !active) return;
        const data = await res.json();
        if (data.status === 'verified' && data.phone) {
          clearNonce();
          setTcVerifiedPhone(String(data.phone));
          onVerifiedRef.current?.(String(data.phone));
        } else if (tcNonce && (data.status === 'rejected' || data.status === 'expired')) {
          clearNonce();
          setTcError('Truecaller verification was skipped or expired. Use WhatsApp OTP below.');
        }
      } catch {
        // Keep polling transiently
      }
    };

    void checkStatus();

    const onReturn = () => {
      if (document.visibilityState === 'visible') void checkStatus();
    };
    window.addEventListener('focus', onReturn);
    window.addEventListener('pageshow', onReturn);
    document.addEventListener('visibilitychange', onReturn);

    const id = tcNonce ? window.setInterval(checkStatus, 2000) : null;
    return () => {
      active = false;
      window.removeEventListener('focus', onReturn);
      window.removeEventListener('pageshow', onReturn);
      document.removeEventListener('visibilitychange', onReturn);
      if (id !== null) window.clearInterval(id);
    };
  }, [tcNonce, verified, tcVerifiedPhone]);

  async function startTruecaller() {
    setTcLoading(true);
    setTcError('');
    try {
      const res = await fetch('/api/verification/truecaller/start', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.deepLink || !data.requestNonce) {
        setTcError(data.error || 'Truecaller is unavailable right now. Use WhatsApp OTP below.');
        return;
      }
      const nonce = String(data.requestNonce);
      try {
        window.sessionStorage.setItem('turfly_owner_tc_nonce', nonce);
      } catch {
        // ignore
      }
      setTcNonce(nonce);
      window.location.href = String(data.deepLink);
    } catch {
      setTcError('Could not start Truecaller verification. Use WhatsApp OTP below.');
    } finally {
      setTcLoading(false);
    }
  }

  const challengePhone = sendState?.phone as string | undefined;

  if (verified || verifyState?.verified || tcVerifiedPhone) {
    return (
      <div className="mt-3 rounded-xl border border-primary/30 bg-primary/[0.06] p-3.5">
        <p className="flex items-center gap-2 text-xs font-bold text-primary">
          <CheckCircle2 className="size-4 shrink-0" aria-hidden />
          Mobile verified ({tcVerifiedPhone || verifyState?.phone || currentPhone || 'verified'})
        </p>
      </div>
    );
  }

  return (
    <div className="mt-3 space-y-3 rounded-xl border border-primary/25 bg-background p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-bold text-foreground">
          <Smartphone className="size-3.5 text-primary" aria-hidden />
          Verify your mobile right here
        </p>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close mobile verification"
            className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        ) : null}
      </div>

      {/* 1-Tap Truecaller SDK Verification */}
      <div className="space-y-2 rounded-xl border border-primary/20 bg-primary/[0.04] p-3">
        <Button
          type="button"
          variant="premium"
          size="sm"
          className="h-11 w-full"
          loading={tcLoading}
          onClick={startTruecaller}
        >
          <ShieldCheck className="size-4" aria-hidden />
          {tcNonce ? 'Waiting for Truecaller...' : '1-Tap Verify with Truecaller'}
        </Button>
        <p className="text-[11px] text-muted-foreground">
          Fastest on mobile with Truecaller installed. No typing required.
        </p>
        {tcError ? (
          <p role="alert" className="text-xs font-semibold text-destructive">{tcError}</p>
        ) : null}
      </div>

      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
        <span className="h-px flex-1 bg-border" /> or verify with WhatsApp OTP <span className="h-px flex-1 bg-border" />
      </div>

      <form
        action={(fd) => {
          setCountdown(30);
          return sendAction(fd);
        }}
        className="space-y-2.5"
      >
        <div>
          <Label htmlFor="inline_mobile_phone" className="text-xs">10-digit mobile number</Label>
          <div className="mt-1 flex items-center gap-2">
            <span className="inline-flex h-11 items-center rounded-xl border border-input bg-muted px-3 text-sm font-bold text-foreground">
              +91
            </span>
            <Input
              id="inline_mobile_phone"
              name="phone"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="98765 43210"
              className="h-11"
              required
            />
          </div>
        </div>
        {sendState?.error ? (
          <p role="alert" className="text-xs font-semibold text-destructive">{sendState.error}</p>
        ) : null}
        {sendState?.ok ? (
          <p role="status" className="text-xs font-semibold text-primary">
            WhatsApp OTP sent to {challengePhone}. Enter the 6-digit code below.
            {sendState?.devCode ? (
              <span className="ml-2 font-mono font-bold text-foreground">(Dev: {sendState.devCode})</span>
            ) : null}
          </p>
        ) : null}
        <Button type="submit" size="sm" className="h-11" loading={sending} disabled={countdown > 0 && Boolean(challengePhone)}>
          {countdown > 0 && challengePhone ? `Resend in ${countdown}s` : 'Send WhatsApp OTP'}
        </Button>
      </form>

      {challengePhone && sendState?.challengeId ? (
        <form action={verifyAction as any} className="space-y-2.5 border-t border-border pt-3">
          <input type="hidden" name="phone" value={challengePhone} />
          <input type="hidden" name="challenge_id" value={String(sendState.challengeId)} />
          <input type="hidden" name="inline" value="true" />
          <div>
            <Label htmlFor="inline_mobile_token" className="text-xs">Enter 6-digit OTP</Label>
            <Input
              id="inline_mobile_token"
              name="token"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="123456"
              className="mt-1 h-11 font-mono tracking-[0.35em]"
              required
            />
          </div>
          {verifyState?.error ? (
            <p role="alert" className="text-xs font-semibold text-destructive">{verifyState.error}</p>
          ) : null}
          <Button type="submit" size="sm" variant="premium" className="h-11" loading={verifying}>
            <ShieldCheck className="size-4" aria-hidden /> Confirm OTP
          </Button>
        </form>
      ) : null}
    </div>
  );
}

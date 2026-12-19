'use client';

import * as React from 'react';
import { AlertCircle, Check, Loader2, MessageSquare, RefreshCw, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { OTPInput } from '@/components/ui/OTPInput';
import { trackBookingEvent } from '@/lib/booking/client-analytics';

function digitsOf(phone: string): string {
  return phone.replace(/\D/g, '').slice(-10);
}

export function OtpPanel({
  phone,
  onVerified,
  disabled,
  proofActive,
}: {
  phone: string;
  onVerified: (proof: string) => void;
  disabled?: boolean;
  proofActive?: boolean;
}) {
  const digits = digitsOf(phone);
  const validPhone = /^[6-9]\d{9}$/.test(digits);
  const [challengeId, setChallengeId] = React.useState('');
  const [code, setCode] = React.useState('');
  const [sending, setSending] = React.useState(false);
  const [verifying, setVerifying] = React.useState(false);
  const [verified, setVerified] = React.useState(Boolean(proofActive));
  const [error, setError] = React.useState('');
  const [devCode, setDevCode] = React.useState('');
  const [resendAt, setResendAt] = React.useState(0);
  const [resendLeft, setResendLeft] = React.useState(0);
  const [tcNonce, setTcNonce] = React.useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      return window.sessionStorage.getItem('turfly_booking_tc_nonce');
    } catch {
      return null;
    }
  });
  const [tcLoading, setTcLoading] = React.useState(false);
  const onVerifiedRef = React.useRef(onVerified);
  onVerifiedRef.current = onVerified;

  React.useEffect(() => {
    setChallengeId('');
    setCode('');
    setVerified(Boolean(proofActive));
    setError('');
    setDevCode('');
    setResendAt(0);
    setResendLeft(0);
    setTcLoading(false);
  }, [digits, proofActive]);

  React.useEffect(() => {
    if (!tcNonce || verified) return;
    let cancelled = false;
    const clearNonce = () => {
      try {
        window.sessionStorage.removeItem('turfly_booking_tc_nonce');
      } catch {
        // ignore
      }
      setTcNonce(null);
    };
    const poll = async () => {
      try {
        const res = await fetch(`/api/verification/truecaller/status?requestNonce=${encodeURIComponent(tcNonce)}`, {
          cache: 'no-store',
        });
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (data.status === 'verified' && data.proof) {
          clearNonce();
          setTcLoading(false);
          setVerified(true);
          onVerifiedRef.current(String(data.proof));
          trackBookingEvent({ event: 'otp_verified', properties: { channel: 'truecaller' } });
        } else if (data.status === 'rejected' || data.status === 'expired' || data.status === 'failed') {
          clearNonce();
          setTcLoading(false);
          setError('Truecaller verification did not complete. Use the WhatsApp code instead.');
        }
      } catch {
        // Keep polling on transient network drops.
      }
    };
    void poll();
    const onReturn = () => {
      if (document.visibilityState === 'visible') void poll();
    };
    window.addEventListener('focus', onReturn);
    window.addEventListener('pageshow', onReturn);
    document.addEventListener('visibilitychange', onReturn);
    const interval = window.setInterval(poll, 2000);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', onReturn);
      window.removeEventListener('pageshow', onReturn);
      document.removeEventListener('visibilitychange', onReturn);
      window.clearInterval(interval);
    };
  }, [tcNonce, verified]);

  async function startTruecaller() {
    if (tcLoading || disabled) return;
    setTcLoading(true);
    setError('');
    try {
      const res = await fetch('/api/verification/truecaller/start', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.deepLink || !data.requestNonce) {
        setTcLoading(false);
        setError(data.error || 'Truecaller is unavailable right now. Use the WhatsApp code below.');
        return;
      }
      const nonce = String(data.requestNonce);
      try {
        window.sessionStorage.setItem('turfly_booking_tc_nonce', nonce);
      } catch {
        // ignore
      }
      setTcNonce(nonce);
      trackBookingEvent({ event: 'otp_requested', properties: { channel: 'truecaller' } });
      window.location.href = String(data.deepLink);
    } catch {
      setTcLoading(false);
      setError('Could not start Truecaller. Use the WhatsApp code below.');
    }
  }

  React.useEffect(() => {
    if (!resendAt) return;
    const tick = () => setResendLeft(Math.max(0, Math.ceil((resendAt - Date.now()) / 1000)));
    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [resendAt]);

  async function requestCode() {
    if (!validPhone || sending) return;
    setSending(true);
    setError('');
    try {
      const res = await fetch('/api/bookings/otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: `+91${digits}` }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not send the code. Try again.');
        if (typeof data.retry_after_seconds === 'number') {
          setResendAt(Date.now() + data.retry_after_seconds * 1000);
        }
        return;
      }
      setChallengeId(String(data.challenge_id || ''));
      setDevCode(String(data.dev_code || ''));
      setResendAt(Date.now() + Number(data.resend_after_seconds || 30) * 1000);
      trackBookingEvent({ event: 'otp_requested', properties: { channel: 'sms' } });
    } catch {
      setError('Could not send the code. Check your connection and try again.');
    } finally {
      setSending(false);
    }
  }

  async function verifyCode(value: string) {
    if (!challengeId || verifying || !/^\d{6}$/.test(value)) return;
    setVerifying(true);
    setError('');
    try {
      const res = await fetch('/api/bookings/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: `+91${digits}`,
          challenge_id: challengeId,
          code: value,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.proof) {
        setError(data.error || 'That code is not correct. Try again.');
        setCode('');
        return;
      }
      setVerified(true);
      onVerified(String(data.proof));
      trackBookingEvent({ event: 'otp_verified', properties: { channel: 'sms' } });
    } catch {
      setError('Could not verify the code. Check your connection and try again.');
    } finally {
      setVerifying(false);
    }
  }

  if (verified) {
    return (
      <div className="flex items-center gap-2 rounded-md border border-primary/25 bg-primary/[0.05] p-3 text-xs font-semibold text-primary">
        <Check className="size-4 shrink-0" aria-hidden /> Mobile verified for this booking.
      </div>
    );
  }

  return (
    <div className="rounded-md border border-border bg-background p-3.5">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
          <MessageSquare className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-foreground">Verify your mobile to pay online</p>
          <p className="mt-0.5 text-[11px] leading-5 text-muted-foreground">
            We send a 6-digit code on WhatsApp to +91 {digits.slice(0, 5)} {digits.slice(5)}. It expires in 5 minutes.
          </p>
        </div>
      </div>

      {!challengeId ? (
        <div className="mt-3 space-y-2">
          <Button
            type="button"
            variant="default"
            size="default"
            className="w-full"
            onClick={startTruecaller}
            disabled={tcLoading || disabled}
            loading={tcLoading}
          >
            {!tcLoading && (
              <>
                <ShieldCheck className="size-4" aria-hidden />
                {tcNonce ? 'Waiting for Truecaller...' : '1-tap verify with Truecaller'}
              </>
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="default"
            className="w-full"
            onClick={requestCode}
            disabled={!validPhone || sending || disabled || resendLeft > 0}
            loading={sending}
          >
            {!sending && (
              <>
                <MessageSquare aria-hidden /> {resendLeft > 0 ? `Try again in ${resendLeft}s` : 'Send 6-digit WhatsApp code'}
              </>
            )}
          </Button>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          <OTPInput
            length={6}
            value={code}
            onChange={setCode}
            onComplete={verifyCode}
            disabled={verifying || disabled}
            label="Mobile verification code"
          />
          {verifying && (
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" aria-hidden /> Checking code
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="default"
              onClick={() => verifyCode(code)}
              disabled={code.length !== 6 || verifying || disabled}
              loading={verifying}
            >
              {!verifying && 'Verify code'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="default"
              onClick={requestCode}
              disabled={sending || resendLeft > 0 || disabled}
              loading={sending}
            >
              {!sending && (
                <>
                  <RefreshCw aria-hidden />
                  {resendLeft > 0 ? `Resend in ${resendLeft}s` : 'Resend code'}
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 flex items-start gap-1.5 text-[11px] font-semibold leading-5 text-destructive">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {error}
        </p>
      )}
      {devCode && (
        <p className="mt-3 rounded-md border border-dashed border-border p-2 text-[10px] font-medium text-muted-foreground">
          Local test code: <span className="font-mono font-bold text-foreground">{devCode}</span>
        </p>
      )}
    </div>
  );
}

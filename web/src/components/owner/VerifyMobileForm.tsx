'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { startOwnerPhoneVerification, verifyOwnerPhone } from '@/app/owner/auth-actions';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Check, ShieldCheck } from 'lucide-react';

export default function VerifyMobileForm({
  currentPhone,
  verified,
}: {
  currentPhone: string | null;
  verified: boolean;
}) {
  const [sendState, sendAction, sending] = useActionState(async (_: unknown, fd: FormData) => startOwnerPhoneVerification(null, fd), null as any);
  const [verifyState, verifyAction, verifying] = useActionState(async (_: unknown, fd: FormData) => verifyOwnerPhone(null, fd), null as any);
  const [phone, setPhone] = React.useState(currentPhone?.replace('+91', '') || '');
  const [countdown, setCountdown] = React.useState(0);

  React.useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  const challengePhone = sendState?.phone as string | undefined;

  if (verified) {
    return (
      <div className="rounded-2xl border border-primary/25 bg-primary/[0.05] p-5">
        <p className="flex items-center gap-2 text-sm font-bold text-primary"><Check className="size-4" /> Mobile verified</p>
        <p className="mt-1 text-xs text-muted-foreground">{currentPhone || 'Verified through Supabase Auth'}</p>
        <p className="mt-2 text-[11px] text-muted-foreground">This verified number is now trusted for publishing and sensitive venue actions.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <form
        action={(fd) => {
          setCountdown(30);
          return sendAction(fd);
        }}
        className="space-y-3 rounded-2xl border border-border bg-card p-4"
      >
        <div>
          <Label htmlFor="phone">Mobile number</Label>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-11 items-center rounded-xl border border-input bg-muted px-3 text-sm font-bold">+91</span>
            <Input id="phone" name="phone" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98765 43210" required />
          </div>
          <p className="mt-1 text-[10px] text-muted-foreground">
            Supabase Auth sends the OTP. SMS delivery must be configured by the platform operator; nothing is simulated.
          </p>
        </div>
        {sendState?.error && <p className="text-[11px] font-semibold text-destructive">{sendState.error}</p>}
        {sendState?.ok && <p className="text-[11px] font-bold text-primary">Code requested for {challengePhone}. Check your SMS.</p>}
        <Button type="submit" loading={sending} disabled={countdown > 0 && Boolean(challengePhone)}>
          {countdown > 0 && challengePhone ? `Resend in ${countdown}s` : 'Send verification code'}
        </Button>
      </form>

      {challengePhone && (
        <form action={verifyAction as any} className="space-y-3 rounded-2xl border border-border bg-card p-4">
          <input type="hidden" name="phone" value={challengePhone} />
          <div>
            <Label htmlFor="token">6-digit code</Label>
            <Input id="token" name="token" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456" className="tracking-[0.35em] font-mono" required />
          </div>
          {verifyState?.error && <p className="text-[11px] font-semibold text-destructive">{verifyState.error}</p>}
          <Button type="submit" loading={verifying}><ShieldCheck /> Verify mobile</Button>
        </form>
      )}
    </div>
  );
}

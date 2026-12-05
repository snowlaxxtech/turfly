'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { resendOwnerVerification, verifyOwnerEmailOtp } from '@/app/owner/auth-actions';
import { Button } from '@/components/ui/Button';

type ActionState = { error?: string; ok?: boolean } | null;

export default function ResendVerificationForm() {
  const [token, setToken] = React.useState('');
  const [verifyState, verifyAction, verifying] = useActionState<ActionState, FormData>(
    async (_prev, fd) => (await verifyOwnerEmailOtp(_prev, fd)) ?? null,
    null
  );
  const [resendState, resendAction, resending] = useActionState<ActionState, FormData>(
    async (_prev, fd) => (await resendOwnerVerification(_prev, fd)) ?? null,
    null
  );

  return (
    <div className="w-full space-y-4 text-left">
      <form action={verifyAction} className="space-y-3 rounded-2xl border border-border bg-background/70 p-4">
        <label htmlFor="owner-email-otp" className="block text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
          6-digit verification OTP
        </label>
        <input
          id="owner-email-otp"
          name="token"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          pattern="[0-9]{6}"
          required
          value={token}
          onChange={(event) => setToken(event.target.value.replace(/\D/g, '').slice(0, 6))}
          placeholder="000000"
          className="h-12 w-full rounded-xl border border-input bg-card px-4 text-center font-mono text-xl font-bold tracking-[0.4em] text-foreground placeholder:text-muted-foreground/40 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
        {verifyState?.error ? (
          <p role="alert" className="text-xs font-semibold text-destructive">
            {verifyState.error}
          </p>
        ) : null}
        <Button type="submit" variant="premium" className="h-11 w-full" loading={verifying} disabled={token.length !== 6}>
          Verify email code
        </Button>
      </form>

      <form action={resendAction} className="space-y-2 text-center">
        {resendState?.error ? (
          <p role="alert" className="text-[11px] font-semibold text-destructive">
            {resendState.error}
          </p>
        ) : null}
        {resendState?.ok ? (
          <p role="status" className="text-[11px] font-bold text-primary">
            Verification email sent from noreply@bookturfly.in. Check your inbox.
          </p>
        ) : null}
        <Button type="submit" size="sm" variant="outline" loading={resending}>
          Resend verification email / OTP
        </Button>
      </form>
    </div>
  );
}

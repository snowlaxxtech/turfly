'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { sendEmailOtp, verifyEmailOtp } from '@/app/auth/auth-actions';
import { Button } from '@/components/ui/Button';

type ActionState = { error?: string; ok?: boolean; email?: string } | null;

export function EmailOtpVerifyForm({ defaultEmail = '' }: { defaultEmail?: string }) {
  const [email, setEmail] = React.useState(defaultEmail);
  const [token, setToken] = React.useState('');

  const [verifyState, verifyAction, verifying] = useActionState<ActionState, FormData>(
    async (_prev, fd) => (await verifyEmailOtp(_prev, fd)) ?? null,
    null
  );
  const [sendState, sendAction, sending] = useActionState<ActionState, FormData>(
    async (_prev, fd) => (await sendEmailOtp(_prev, fd)) ?? null,
    null
  );

  return (
    <div className="mt-5 w-full space-y-4 text-left">
      <form action={verifyAction} className="space-y-3 rounded-2xl border border-border bg-background/70 p-4">
        <div>
          <label htmlFor="verify-email-input" className="mb-1 block text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            Email address
          </label>
          <input
            id="verify-email-input"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            className="h-11 w-full rounded-xl border border-input bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div>
          <label htmlFor="verify-email-otp" className="mb-1 block text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            6-digit email OTP
          </label>
          <input
            id="verify-email-otp"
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
        </div>

        {verifyState?.error ? (
          <p role="alert" className="text-xs font-semibold text-destructive">
            {verifyState.error}
          </p>
        ) : null}

        <Button
          type="submit"
          variant="premium"
          className="h-11 w-full"
          loading={verifying}
          disabled={!email.includes('@') || token.length !== 6}
        >
          Verify 6-digit code
        </Button>
      </form>

      <form action={sendAction} className="space-y-2 text-center">
        <input type="hidden" name="email" value={email} />
        {sendState?.error ? (
          <p role="alert" className="text-[11px] font-semibold text-destructive">
            {sendState.error}
          </p>
        ) : null}
        {sendState?.ok ? (
          <p role="status" className="text-[11px] font-bold text-primary">
            Fresh OTP email sent from noreply@bookturfly.in. Check your inbox.
          </p>
        ) : null}
        <Button
          type="submit"
          size="sm"
          variant="outline"
          loading={sending}
          disabled={!email.includes('@')}
        >
          Send new OTP from noreply@bookturfly.in
        </Button>
      </form>
    </div>
  );
}

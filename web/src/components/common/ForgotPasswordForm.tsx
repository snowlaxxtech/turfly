'use client';

import * as React from 'react';
import { useActionState } from 'react';
import Link from 'next/link';
import { requestPasswordReset } from '@/app/auth/auth-actions';
import { TurflyLogo } from '@/components/common/Chrome';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ArrowLeft, Check, Mail } from 'lucide-react';

export default function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(
    async (_: unknown, fd: FormData) => requestPasswordReset(null, fd),
    null as any,
  );

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 py-12 text-foreground">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center gap-3">
          <TurflyLogo />
          <div className="text-center">
            <h1 className="font-display text-2xl font-bold tracking-[-0.02em] text-foreground">
              Reset your password
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              We&apos;ll email a secure recovery link if the account exists.
            </p>
          </div>
        </div>

        <form
          action={action as any}
          className="space-y-4 rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-7"
        >
          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-xs font-semibold text-foreground">
              Email
            </Label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                id="email"
                name="email"
                type="email"
                required
                placeholder="you@example.com"
                className="h-11 rounded-xl border-input bg-background pl-10 text-foreground focus:border-primary"
              />
            </div>
          </div>

          {state?.error ? (
            <p className="rounded-xl border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs font-semibold text-destructive">
              {state.error}
            </p>
          ) : null}

          {state?.ok ? (
            <p className="flex items-start gap-2 rounded-xl border border-primary/25 bg-primary/10 p-3 text-xs font-semibold text-primary">
              <Check className="mt-0.5 size-4 shrink-0" aria-hidden /> If an account exists for that email, a reset link is on its way.
            </p>
          ) : null}

          <Button
            type="submit"
            className="h-11 w-full rounded-full bg-primary text-sm font-bold text-primary-foreground hover:bg-primary/90"
            loading={pending}
          >
            Send reset link
          </Button>

          <Link
            href="/login"
            className="flex min-h-11 items-center justify-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-primary"
          >
            <ArrowLeft className="size-3.5" aria-hidden /> Back to login
          </Link>
        </form>
      </div>
    </main>
  );
}

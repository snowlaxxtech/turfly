'use client';

import * as React from 'react';
import { useActionState } from 'react';
import Link from 'next/link';
import { requestOwnerPasswordReset, updateOwnerPassword } from '@/app/owner/auth-actions';
import { TurflyLogo } from '@/components/common/Chrome';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ArrowLeft, Check } from 'lucide-react';

function Shell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-[#F7F5F0] px-4 py-12 text-[#151817]">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center gap-3">
          <TurflyLogo />
          <div className="text-center">
            <h1 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#151817]">
              {title}
            </h1>
            <p className="mt-1 text-sm text-[#525C57]">{subtitle}</p>
          </div>
        </div>
        <div className="space-y-4 rounded-3xl border border-[#E4DFD5] bg-white p-6 shadow-[0_14px_38px_-24px_rgba(20,30,24,0.18)] sm:p-7">
          {children}
        </div>
      </div>
    </main>
  );
}

export function OwnerForgotPasswordForm() {
  const [state, action, pending] = useActionState(
    async (_: unknown, fd: FormData) => requestOwnerPasswordReset(null, fd),
    null as any,
  );

  return (
    <Shell
      title="Reset your owner password"
      subtitle="We'll email a secure recovery link if the account exists."
    >
      <form action={action as any} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email" className="text-xs font-semibold text-[#2E3632]">
            Owner email
          </Label>
          <Input
            id="email"
            name="email"
            type="email"
            required
            placeholder="you@venue.in"
            className="h-11 rounded-xl border-[#DDD7CC] bg-[#FAF8F4] text-[#151817] focus:border-[#14533C] focus:bg-white"
          />
        </div>

        {state?.error ? (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
            {state.error}
          </p>
        ) : null}

        {state?.ok ? (
          <p className="flex items-start gap-2 rounded-xl border border-[#C6DFD2] bg-[#EEF4F0] p-3 text-xs font-semibold text-[#14533C]">
            <Check className="mt-0.5 size-4 shrink-0" aria-hidden /> If the account exists, a recovery link is on its way.
          </p>
        ) : null}

        <Button
          type="submit"
          className="h-11 w-full rounded-full bg-[#14533C] text-sm font-bold text-[#FAF8F4] hover:bg-[#0F3F2D]"
          loading={pending}
        >
          Send reset link
        </Button>

        <Link
          href="/owner/login"
          className="flex min-h-11 items-center justify-center gap-1.5 text-xs font-semibold text-[#525C57] hover:text-[#14533C]"
        >
          <ArrowLeft className="size-3.5" aria-hidden /> Back to owner sign in
        </Link>
      </form>
    </Shell>
  );
}

export function OwnerResetPasswordForm() {
  const [state, action, pending] = useActionState(
    async (_: unknown, fd: FormData) => updateOwnerPassword(null, fd),
    null as any,
  );

  return (
    <Shell
      title="Choose a new password"
      subtitle="Use at least 8 characters. This updates your account password."
    >
      <form action={action as any} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="password" className="text-xs font-semibold text-[#2E3632]">
            New password
          </Label>
          <Input
            id="password"
            name="password"
            type="password"
            required
            className="h-11 rounded-xl border-[#DDD7CC] bg-[#FAF8F4] text-[#151817] focus:border-[#14533C] focus:bg-white"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm_password" className="text-xs font-semibold text-[#2E3632]">
            Confirm password
          </Label>
          <Input
            id="confirm_password"
            name="confirm_password"
            type="password"
            required
            className="h-11 rounded-xl border-[#DDD7CC] bg-[#FAF8F4] text-[#151817] focus:border-[#14533C] focus:bg-white"
          />
        </div>

        {state?.error ? (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
            {state.error}
          </p>
        ) : null}

        <Button
          type="submit"
          className="h-11 w-full rounded-full bg-[#14533C] text-sm font-bold text-[#FAF8F4] hover:bg-[#0F3F2D]"
          loading={pending}
        >
          Update password
        </Button>
      </form>
    </Shell>
  );
}

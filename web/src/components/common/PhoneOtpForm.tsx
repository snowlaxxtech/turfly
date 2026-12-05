'use client';

import * as React from 'react';
import { useActionState } from 'react';
import Link from 'next/link';
import { sendPhoneOtp, verifyPhoneOtp } from '@/app/auth/auth-actions';
import { TurflyLogo } from '@/components/common/Chrome';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ArrowLeft, Phone, ShieldCheck } from 'lucide-react';

export default function PhoneOtpForm() {
  const enabled = process.env.NEXT_PUBLIC_ENABLE_PHONE_OTP === 'true';
  const [sendState, sendAction, sending] = useActionState(
    async (_: unknown, fd: FormData) => sendPhoneOtp(null, fd),
    null as any,
  );
  const [verifyState, verifyAction, verifying] = useActionState(
    async (_: unknown, fd: FormData) => verifyPhoneOtp(null, fd),
    null as any,
  );
  const phone = sendState?.phone as string | undefined;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-[#F7F5F0] px-4 py-12 text-[#151817]">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center gap-3">
          <TurflyLogo />
          <div className="text-center">
            <h1 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#151817]">
              Mobile sign-in
            </h1>
            <p className="mt-1 text-sm text-[#525C57]">
              Optional SMS OTP for players who prefer a phone number.
            </p>
          </div>
          <div className="w-full rounded-2xl border border-[#E4DFD5] bg-white px-4 py-3 text-center text-xs font-medium text-[#525C57]">
            {enabled
              ? 'OTP delivery depends on the SMS provider configured in Supabase Auth.'
              : 'Phone OTP is currently disabled while SMS is not configured. Use email sign-in instead.'}
          </div>
        </div>

        <div className="space-y-4 rounded-3xl border border-[#E4DFD5] bg-white p-6 shadow-[0_14px_38px_-24px_rgba(20,30,24,0.18)] sm:p-7">
          <form action={sendAction as any} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="phone" className="text-xs font-semibold text-[#2E3632]">
                Mobile number
              </Label>
              <div className="relative">
                <Phone className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#66706A]" aria-hidden />
                <Input
                  id="phone"
                  name="phone"
                  inputMode="tel"
                  placeholder="98765 43210"
                  disabled={!enabled}
                  className="h-11 rounded-xl border-[#DDD7CC] bg-[#FAF8F4] pl-10 text-[#151817] focus:border-[#14533C] focus:bg-white"
                  required
                />
              </div>
            </div>

            {sendState?.error ? (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                {sendState.error}
              </p>
            ) : null}

            {sendState?.ok ? (
              <p className="rounded-xl border border-[#C6DFD2] bg-[#EEF4F0] px-3 py-2 text-xs font-semibold text-[#14533C]">
                If configured, a 6-digit code was sent to {phone}.
              </p>
            ) : null}

            <Button
              type="submit"
              className="h-11 w-full rounded-full bg-[#14533C] text-sm font-bold text-[#FAF8F4] hover:bg-[#0F3F2D]"
              loading={sending}
              disabled={!enabled}
            >
              Send code
            </Button>
          </form>

          {phone ? (
            <form action={verifyAction as any} className="space-y-3.5 border-t border-[#EFEBE2] pt-4">
              <input type="hidden" name="phone" value={phone} />
              <div className="space-y-1.5">
                <Label htmlFor="token" className="text-xs font-semibold text-[#2E3632]">
                  6-digit code
                </Label>
                <div className="relative">
                  <ShieldCheck className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#66706A]" aria-hidden />
                  <Input
                    id="token"
                    name="token"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="123456"
                    className="h-11 rounded-xl border-[#DDD7CC] bg-[#FAF8F4] pl-10 tracking-[0.28em] text-[#151817] focus:border-[#14533C] focus:bg-white"
                    required
                  />
                </div>
              </div>
              {verifyState?.error ? (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {verifyState.error}
                </p>
              ) : null}
              <Button
                type="submit"
                className="h-11 w-full rounded-full bg-[#14533C] text-sm font-bold text-[#FAF8F4] hover:bg-[#0F3F2D]"
                loading={verifying}
              >
                Verify &amp; continue
              </Button>
            </form>
          ) : null}

          <Link
            href="/login"
            className="flex min-h-11 items-center justify-center gap-1.5 text-xs font-semibold text-[#525C57] hover:text-[#14533C]"
          >
            <ArrowLeft className="size-3.5" aria-hidden /> Use email instead
          </Link>
        </div>
      </div>
    </main>
  );
}

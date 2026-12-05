import { TurflyLogo } from '@/components/common/Chrome';
import { EmailOtpVerifyForm } from '@/components/common/EmailOtpVerifyForm';
import { ButtonLink } from '@/components/ui/Button';
import { MailCheck } from 'lucide-react';

export const metadata = { robots: { index: false, follow: false }, title: 'Verify email' };
export const maxDuration = 30;

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const params = await searchParams;
  const email = typeof params.email === 'string' ? params.email : '';

  return (
    <main className="grid min-h-screen place-items-center bg-background px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-border bg-card p-6 text-center shadow-sm sm:p-8">
        <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
          <MailCheck className="size-5" aria-hidden />
        </div>
        <h1 className="mt-4 font-display text-2xl font-bold text-foreground">Check your email</h1>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          Open the verification link sent from{' '}
          <span className="font-semibold text-foreground">noreply@bookturfly.in</span>, or enter the
          6-digit verification OTP code below.
        </p>

        <EmailOtpVerifyForm defaultEmail={email} />

        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <ButtonLink href="/login" variant="outline" size="sm">Back to login</ButtonLink>
          <ButtonLink href="/" variant="ghost" size="sm">Home</ButtonLink>
        </div>
        <div className="mt-6 flex justify-center"><TurflyLogo /></div>
      </div>
    </main>
  );
}

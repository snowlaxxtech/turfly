import Link from 'next/link';
import { MailCheck } from 'lucide-react';
import { requireOwner } from '@/lib/auth/guards';
import ResendVerificationForm from '@/components/owner/ResendVerificationForm';
import { PublicNavbar, PublicFooter } from '@/components/common/Chrome';

export const metadata = { title: 'Verify email' };
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export default async function OwnerVerifyEmailPage() {
  const { user } = await requireOwner();
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicNavbar user={null} />
      <main className="grid flex-1 place-items-center px-4 py-12 sm:py-16">
        <div className="w-full max-w-md rounded-3xl border border-border bg-card p-6 text-center shadow-sm sm:p-8">
          <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
            <MailCheck className="size-5" aria-hidden />
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold text-foreground">Verify your email</h1>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            We sent a confirmation email from{' '}
            <span className="font-semibold text-foreground">noreply@bookturfly.in</span>
            {user?.email ? (
              <>
                {' '}to <span className="font-semibold text-foreground">{user.email}</span>
              </>
            ) : null}
            . Click the link in the email or enter the 6-digit OTP code below.
          </p>
          <div className="mt-5 flex flex-col items-center gap-3">
            <ResendVerificationForm />
            <Link href="/owner/onboarding" className="text-[11px] font-bold text-primary hover:underline">
              Back to onboarding
            </Link>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

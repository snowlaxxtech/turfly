import { Suspense } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PublicFooter, PublicNavbar } from '@/components/common/Chrome';
import { getGuardContext } from '@/lib/auth/guards';
import GuestLookup from '@/components/account/GuestLookup';

export const metadata = { title: 'Find your booking pass', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function BookingLookupPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const ctx = await getGuardContext();

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground">
      <PublicNavbar user={ctx.user} />
      <main id="main-content" className="flex-1">
        <div className="container-wide max-w-xl py-12 sm:py-16">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
            Booking pass recovery
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-[-0.02em] text-foreground sm:text-4xl">
            Find your booking pass
          </h1>
          <p className="mt-2.5 text-sm leading-6 text-muted-foreground">
            Paste the private pass token from your booking confirmation. A public booking code alone never exposes personal details.
          </p>

          <div className="mt-6 rounded-3xl border border-border bg-card p-6 shadow-sm">
            <Suspense fallback={<p className="text-sm text-muted-foreground">Loading booking lookup...</p>}>
              <GuestLookup initialToken={token} />
            </Suspense>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-4">
            <p className="text-xs text-muted-foreground">
              Booked with your account? All your passes are waiting inside your profile.
            </p>
            <Link
              href={ctx.user ? '/account/bookings' : '/login'}
              className="inline-flex min-h-11 items-center gap-1.5 text-xs font-bold text-primary hover:underline"
            >
              {ctx.user ? 'Open my bookings' : 'Sign in to view all bookings'}{' '}
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

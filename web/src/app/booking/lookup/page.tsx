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
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-[#F7F5F0] text-[#151817]">
      <PublicNavbar user={ctx.user} />
      <main id="main-content" className="flex-1">
        <div className="container-wide max-w-xl py-12 sm:py-16">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#14533C]">
            Booking pass recovery
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-[-0.02em] text-[#151817] sm:text-4xl">
            Find your booking pass
          </h1>
          <p className="mt-2.5 text-sm leading-6 text-[#525C57]">
            Paste the private pass token from your booking confirmation. A public booking code alone never exposes personal details.
          </p>

          <div className="mt-6 rounded-3xl border border-[#E4DFD5] bg-white p-6 shadow-[0_14px_38px_-24px_rgba(20,30,24,0.16)]">
            <Suspense fallback={<p className="text-sm text-[#525C57]">Loading booking lookup...</p>}>
              <GuestLookup initialToken={token} />
            </Suspense>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E4DFD5] bg-white px-5 py-4">
            <p className="text-xs text-[#525C57]">
              Booked with your account? All your passes are waiting inside your profile.
            </p>
            <Link
              href={ctx.user ? '/account/bookings' : '/login'}
              className="inline-flex min-h-11 items-center gap-1.5 text-xs font-bold text-[#14533C] hover:underline"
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

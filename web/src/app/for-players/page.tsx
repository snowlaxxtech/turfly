import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, CalendarCheck2, Link2, QrCode, ShieldCheck } from 'lucide-react';
import { PublicFooter, PublicNavbar } from '@/components/common/Chrome';
import { getGuardContext } from '@/lib/auth/guards';

const TITLE = 'For players';
const DESCRIPTION =
  'Every turf on BookTurfly has its own booking link. Open the link your turf shares, pick an open slot, pay via UPI or at the venue, and get your booking pass.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/for-players' },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: '/for-players',
    images: [{ url: '/brand/turfly-og.png', width: 1200, height: 630, alt: 'BookTurfly' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
    images: ['/brand/turfly-og.png'],
  },
  robots: { index: true, follow: true },
};

const STEPS = [
  {
    icon: Link2,
    title: 'Open your turf link',
    body: 'Every turf shares its own direct website link on Google Maps, Instagram bio, WhatsApp, or at the gate counter.',
  },
  {
    icon: CalendarCheck2,
    title: 'Pick a live slot',
    body: 'See real-time availability straight from the turf schedule. Your slot is held while you confirm so nobody else can book it.',
  },
  {
    icon: QrCode,
    title: 'Confirm & get your pass',
    body: 'Sign in quickly to pay via UPI or choose pay-at-venue where offered. Your confirmed pass stays inside your account.',
  },
];

export default async function ForPlayersPage() {
  const ctx = await getGuardContext();

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-[#F7F5F0] text-[#151817]">
      <PublicNavbar user={ctx.user} />

      <main id="main-content" className="flex-1">
        <section className="border-b border-[#E4DFD5] bg-[#F7F5F0] py-14 sm:py-20">
          <div className="container-wide max-w-4xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#14533C]">
              For players
            </p>
            <h1 className="mt-3 font-display text-4xl font-bold leading-[1.05] tracking-[-0.03em] text-[#151817] sm:text-5xl">
              Book straight from your turf&apos;s{' '}
              <span className="font-serif font-normal italic text-[#14533C]">own link.</span>
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-[#525C57]">
              BookTurfly powers direct booking websites for local turfs. Open the link your turf shares to view open slots immediately, then view or recover your booking passes here anytime.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href={ctx.user ? '/account/bookings' : '/login'}
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#14533C] px-6 text-sm font-bold text-[#FAF8F4] transition-colors hover:bg-[#0F3F2D]"
              >
                {ctx.user ? 'View my bookings' : 'Sign in to view bookings'}{' '}
                <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href="/booking/lookup"
                className="inline-flex min-h-12 items-center gap-2 rounded-full border border-[#D8D2C6] bg-white px-5 text-sm font-semibold text-[#151817] transition-colors hover:border-[#14533C]/40"
              >
                Find pass by link token
              </Link>
            </div>
          </div>
        </section>

        <section className="container-wide max-w-5xl py-12 sm:py-16">
          <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#151817] sm:text-3xl">
            From turf link to match pass in 3 steps
          </h2>

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {STEPS.map((step) => (
              <div
                key={step.title}
                className="rounded-3xl border border-[#E4DFD5] bg-white p-6"
              >
                <span className="grid size-11 place-items-center rounded-xl bg-[#EEF4F0] text-[#14533C]">
                  <step.icon className="size-5" aria-hidden />
                </span>
                <h3 className="mt-4 font-display text-lg font-bold text-[#151817]">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-[#525C57]">{step.body}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 flex items-start gap-3.5 rounded-2xl border border-[#C6DFD2] bg-[#EEF4F0] p-5">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-[#14533C]" aria-hidden />
            <div>
              <h3 className="text-sm font-bold text-[#151817]">Your details stay private</h3>
              <p className="mt-1 text-xs leading-6 text-[#3C4641]">
                Public slot availability never exposes player names or phone numbers. Every booking pass uses a private token or requires your signed-in account.
              </p>
            </div>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {[
              {
                href: ctx.user ? '/account/bookings' : '/login',
                title: 'My bookings & passes',
                detail: 'View upcoming matches, QR passes, and booking history in your account.',
              },
              {
                href: '/booking/lookup',
                title: 'Recover a pass',
                detail: 'Paste the private lookup token from your booking confirmation.',
              },
              {
                href: '/for-owners',
                title: 'Own or manage a turf?',
                detail: 'Get your own branded booking website at ₹1,499/month with 0% commission.',
              },
            ].map((item) => (
              <Link
                key={item.title}
                href={item.href}
                className="group flex flex-col justify-between rounded-2xl border border-[#E4DFD5] bg-white p-5 transition-colors hover:border-[#14533C]/40"
              >
                <div>
                  <p className="text-sm font-bold text-[#151817] group-hover:text-[#14533C]">
                    {item.title}
                  </p>
                  <p className="mt-1.5 text-xs leading-6 text-[#525C57]">{item.detail}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#14533C]">
                  Open <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </span>
              </Link>
            ))}
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}

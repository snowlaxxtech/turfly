import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Check, Mail, Phone } from 'lucide-react';
import { PublicNavbar, PublicFooter } from '@/components/common/Chrome';
import { getGuardContext } from '@/lib/auth/guards';
import { breadcrumbJsonLd } from '@/lib/seo';
import { businessEmailHref, businessPhoneHref, SITE_CONFIG } from '@/lib/site-config';

const TITLE = 'About BookTurfly';
const DESCRIPTION =
  'BookTurfly builds branded booking websites and one calm operations console for turf and sports venue owners in India.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/about' },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: '/about',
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

const AUDIENCES = [
  {
    title: 'Turf & venue owners',
    body: 'Publish a branded booking website, configure courts, weekday/weekend rates and staff roles, and collect direct UPI payments without giving up 15% per match.',
  },
  {
    title: 'Front-desk staff',
    body: 'Manage walk-ins, phone calls, online check-ins and daily cash closing from one phone-friendly schedule synced in real time.',
  },
  {
    title: 'Local players & captains',
    body: 'Open your turf link directly from Google Maps, Instagram or WhatsApp, see live slot prices, lock a slot for 10 minutes and get an instant pass.',
  },
];

const PRINCIPLES = [
  {
    title: 'Availability is enforced in Postgres',
    body: 'Holds, confirmed bookings and maintenance blocks share one database exclusion rule per court so overlapping bookings are impossible.',
  },
  {
    title: 'Approved venues, never scraped listings',
    body: 'Every public venue website belongs to a real operator who controls its photos, pricing, cancellation rules and customer list.',
  },
  {
    title: '0% BookTurfly Commission · Direct Bank Settlement',
    body: 'Connect your own Razorpay merchant account for direct bank payouts (standard 0.8% Razorpay gateway fee, 0% BookTurfly markup), or run with Pay at Venue anytime.',
  },
  {
    title: 'Private player data stays private',
    body: 'Public venue calendars never expose customer names, emails or phone numbers. Booking passes use private opaque links.',
  },
  {
    title: 'Server-resolved pricing',
    body: 'Peak, weekend and floodlight rates are always verified on the server so checkout matches your configured rules.',
  },
  {
    title: 'No lock-in and no hidden cuts',
    body: 'Flat monthly or annual software pricing. Export your booking records and customer list whenever you choose.',
  },
];

export default async function AboutPage() {
  const ctx = await getGuardContext();

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-[#F7F5F0] text-[#122019]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd('/about')).replace(/</g, '\\u003c'),
        }}
      />
      <PublicNavbar user={ctx.user} />

      <main id="main-content" className="flex-1">
        {/* Hero */}
        <section className="border-b border-[#122019]/10 bg-[#F7F5F0] py-12 sm:py-16 lg:py-20">
          <div className="container-wide grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
            <div>
              <h1 className="font-display text-4xl font-semibold leading-[1.05] tracking-[-0.035em] text-[#122019] sm:text-5xl">
                Built so turf owners own their{' '}
                <span className="font-serif font-normal italic text-[#14533C]">
                  direct bookings.
                </span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-[#4D5E55]">
                BookTurfly is a booking website and operations console built for Indian football
                turfs, box cricket arenas, pickleball courts and multi-sport venues.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/for-owners"
                  className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#14533C] px-6 text-sm font-semibold text-white hover:bg-[#104431]"
                >
                  For venue owners <ArrowRight className="size-4" aria-hidden />
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex min-h-12 items-center rounded-xl border border-[#122019]/15 bg-white px-5 text-sm font-semibold text-[#122019] hover:bg-[#FAF8F4]"
                >
                  Contact us
                </Link>
              </div>
            </div>

            <div className="rounded-2xl border border-[#122019]/10 bg-white p-6 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#14533C]">
                Platform leadership
              </p>
              <p className="mt-2 font-display text-xl font-semibold text-[#122019]">
                {SITE_CONFIG.founderName}
              </p>
              <p className="text-xs font-medium text-[#54645C]">
                {SITE_CONFIG.founderRole} · {SITE_CONFIG.brandName} ({SITE_CONFIG.brandDomain})
              </p>
              <div className="mt-4 space-y-2 border-t border-[#122019]/10 pt-4 text-xs">
                <a
                  href={businessPhoneHref()}
                  className="flex min-h-10 items-center gap-2 font-semibold tabular-nums text-[#122019] hover:text-[#14533C]"
                >
                  <Phone className="size-3.5 text-[#14533C]" aria-hidden />
                  {SITE_CONFIG.businessPhoneDisplay}
                </a>
                <a
                  href={businessEmailHref()}
                  className="flex min-h-10 items-center gap-2 break-all font-semibold text-[#122019] hover:text-[#14533C]"
                >
                  <Mail className="size-3.5 text-[#14533C]" aria-hidden />
                  {SITE_CONFIG.businessEmail}
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Who It Serves */}
        <section className="border-b border-[#122019]/10 bg-white py-16 sm:py-20">
          <div className="container-wide">
            <h2 className="max-w-2xl font-display text-3xl font-semibold tracking-[-0.03em] text-[#122019]">
              Built around the people who run and play the game.
            </h2>
            <div className="mt-10 grid gap-8 border-t border-[#122019]/10 pt-10 md:grid-cols-3">
              {AUDIENCES.map((item) => (
                <div key={item.title}>
                  <h3 className="font-display text-lg font-semibold text-[#122019]">{item.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-[#4D5E55]">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Product Principles */}
        <section className="border-b border-[#122019]/10 bg-[#F7F5F0] py-16 sm:py-20">
          <div className="container-wide">
            <h2 className="max-w-2xl font-display text-3xl font-semibold tracking-[-0.03em] text-[#122019]">
              The engineering rules we build on.
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-[#54645C]">
              Every booking engine decision is built around reliability during busy Friday-to-Sunday
              evenings.
            </p>

            <div className="mt-10 grid gap-x-10 gap-y-6 border-t border-[#122019]/10 pt-8 sm:grid-cols-2">
              {PRINCIPLES.map((principle) => (
                <div key={principle.title} className="flex items-start gap-3">
                  <Check className="mt-1 size-4 shrink-0 text-[#14533C]" aria-hidden />
                  <div>
                    <h3 className="text-sm font-semibold text-[#122019]">{principle.title}</h3>
                    <p className="mt-1 text-sm leading-6 text-[#4D5E55]">{principle.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Closing Links */}
        <section className="bg-white py-14 sm:py-16">
          <div className="container-wide flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#122019]">
                Want to see how it works for your venue?
              </h2>
              <p className="mt-1 text-sm text-[#54645C]">
                Test the live booking site builder or read how setup works step by step.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/#live-preview"
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#14533C] px-6 text-sm font-semibold text-white hover:bg-[#104431]"
              >
                Preview your turf site <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href="/how-it-works"
                className="inline-flex min-h-12 items-center rounded-xl border border-[#122019]/15 bg-[#F7F5F0] px-5 text-sm font-semibold text-[#122019] hover:bg-[#EFECE4]"
              >
                How it works
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}

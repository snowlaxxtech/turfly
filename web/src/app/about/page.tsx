import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Check, Mail, Phone } from 'lucide-react';
import { PublicNavbar, PublicFooter } from '@/components/common/Chrome';
import { getGuardContext } from '@/lib/auth/guards';
import { breadcrumbJsonLd } from '@/lib/seo';
import { businessEmailHref, businessPhoneHref, SITE_CONFIG } from '@/lib/site-config';

const TITLE = 'About BookTurfly Direct Turf Booking Platform';
const DESCRIPTION =
  'BookTurfly builds zero-commission turf booking websites and calm walk-in calendars for Indian box cricket, football, and multi-sport arenas.';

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
    body: 'Open your turf link directly from Google Maps, Instagram or WhatsApp, see live slot prices, lock a slot for 5 minutes and get an instant pass.',
  },
];

const PRINCIPLES = [
  {
    title: 'Zero double-bookings, guaranteed',
    body: 'Online holds, phone bookings, walk-ins, and maintenance blocks share one live schedule per court so two teams can never book the same hour.',
  },
  {
    title: 'Approved venues, never scraped listings',
    body: 'Every public venue website belongs to a real operator who controls its photos, pricing, cancellation rules and customer list.',
  },
  {
    title: 'Direct payouts to your bank',
    body: 'Connect your own Razorpay merchant account for direct UPI and card payouts (0% BookTurfly commission; negotiated 0.8% + GST Razorpay partner rate (vs 2.0% + GST published standard)), or run with Pay at Venue anytime.',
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
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd('/about')).replace(/</g, '\\u003c'),
        }}
      />
      <PublicNavbar user={ctx.user} />

      <main id="main-content" className="flex-1">
        {/* Hero */}
        <section className="border-b border-border bg-background py-12 sm:py-16 lg:py-20">
          <div className="container-wide grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
            <div>
              <h1 className="font-display text-4xl font-semibold leading-[1.05] tracking-[-0.035em] text-foreground sm:text-5xl">
                Built so turf owners own their{' '}
                <span className="font-serif font-normal italic text-primary">
                  direct bookings.
                </span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground">
                BookTurfly is a booking website and operations console built for Indian football
                turfs, box cricket arenas, pickleball courts and multi-sport venues.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/for-owners"
                  className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  For venue owners <ArrowRight className="size-4" aria-hidden />
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex min-h-12 items-center rounded-xl border border-border bg-card px-5 text-sm font-semibold text-foreground hover:bg-secondary"
                >
                  Contact us
                </Link>
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-primary">
                Platform leadership
              </p>
              <p className="mt-2 font-display text-xl font-semibold text-foreground">
                {SITE_CONFIG.founderName}
              </p>
              <p className="text-xs font-medium text-muted-foreground">
                {SITE_CONFIG.founderRole} · {SITE_CONFIG.brandName} ({SITE_CONFIG.brandDomain})
              </p>
              <div className="mt-4 space-y-2 border-t border-border pt-4 text-xs">
                <a
                  href={businessPhoneHref()}
                  className="flex min-h-10 items-center gap-2 font-semibold tabular-nums text-foreground hover:text-primary"
                >
                  <Phone className="size-3.5 text-primary" aria-hidden />
                  {SITE_CONFIG.businessPhoneDisplay}
                </a>
                <a
                  href={businessEmailHref()}
                  className="flex min-h-10 items-center gap-2 break-all font-semibold text-foreground hover:text-primary"
                >
                  <Mail className="size-3.5 text-primary" aria-hidden />
                  {SITE_CONFIG.businessEmail}
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Who It Serves */}
        <section className="border-b border-border bg-card py-16 sm:py-20">
          <div className="container-wide">
            <h2 className="max-w-2xl font-display text-3xl font-semibold tracking-[-0.03em] text-foreground">
              Built around the people who run and play the game.
            </h2>
            <div className="mt-10 grid gap-8 border-t border-border pt-10 md:grid-cols-3">
              {AUDIENCES.map((item) => (
                <div key={item.title}>
                  <h3 className="font-display text-lg font-semibold text-foreground">{item.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Product Principles */}
        <section className="border-b border-border bg-background py-16 sm:py-20">
          <div className="container-wide">
            <h2 className="max-w-2xl font-display text-3xl font-semibold tracking-[-0.03em] text-foreground">
              The engineering rules we build on.
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
              Every booking engine decision is built around reliability during busy Friday-to-Sunday
              evenings.
            </p>

            <div className="mt-10 grid gap-x-10 gap-y-6 border-t border-border pt-8 sm:grid-cols-2">
              {PRINCIPLES.map((principle) => (
                <div key={principle.title} className="flex items-start gap-3">
                  <Check className="mt-1 size-4 shrink-0 text-primary" aria-hidden />
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">{principle.title}</h3>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">{principle.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Closing Links */}
        <section className="bg-card py-14 sm:py-16">
          <div className="container-wide flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-foreground">
                Want to see how it works for your venue?
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Test the live booking site builder or read how setup works step by step.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/#live-preview"
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                Preview your turf site <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href="/how-it-works"
                className="inline-flex min-h-12 items-center rounded-xl border border-border bg-secondary px-5 text-sm font-semibold text-foreground hover:bg-secondary/80"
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

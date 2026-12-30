import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  Check,
  ChevronRight,
  Clock3,
  Globe,
  IndianRupee,
  MapPin,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { PublicFooter, PublicNavbar } from '@/components/common/Chrome';
import { resolveAppUrl } from '@/lib/app-url';
import {
  absoluteUrl,
  buildBreadcrumbJsonLd,
  buildSoftwareApplicationJsonLd,
  SITE_NAME,
} from '@/lib/seo';
import { CITY_HUBS, CITY_REGIONS } from '@/lib/seo/city-hubs';
import { BRAND_CONFIG } from '@/config/brand';
import { annualMonthlyEquivalent, formatInr, SITE_CONFIG } from '@/lib/site-config';

export const revalidate = 3600;

const PAGE_TITLE = 'Turf Booking Software Across India (0% Fee)';
const PAGE_DESCRIPTION = BRAND_CONFIG.showPublicPricing
  ? `Zero-commission turf booking software for 24 Indian cities. Live 5-min UPI holds, direct bank payouts, and flat ${formatInr(SITE_CONFIG.pricePerMonth)}/mo pricing.`
  : 'Zero-commission turf booking software for 24 Indian cities. Live 5-min UPI holds, direct bank payouts, and custom 0%-commission plans.';

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: '/turf-booking-software' },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  openGraph: {
    type: 'website',
    url: '/turf-booking-software',
    title: `${PAGE_TITLE} | ${SITE_NAME}`,
    description: PAGE_DESCRIPTION,
    images: [{ url: '/brand/turfly-og.png', width: 1200, height: 630, alt: 'BookTurfly turf booking software across India' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${PAGE_TITLE} | ${SITE_NAME}`,
    description: PAGE_DESCRIPTION,
    images: ['/brand/turfly-og.png'],
  },
};

const CORE_PILLARS = [
  {
    icon: IndianRupee,
    title: '0% booking commission, flat pricing',
    body: BRAND_CONFIG.showPublicPricing
      ? `Pay ${formatInr(SITE_CONFIG.pricePerMonth)}/month or ${formatInr(SITE_CONFIG.annualPrice)}/year (${SITE_CONFIG.annualFreeMonths} months free, ${formatInr(annualMonthlyEquivalent())}/month effective). Never lose 10% to 15% when repeat teams rebook.`
      : 'Flat custom plan discussed on onboarding with 0% booking commission. Never lose 10% to 15% when repeat teams rebook.',
  },
  {
    icon: ShieldCheck,
    title: 'Direct Razorpay bank payouts + Pay-at-Venue fallback',
    body: 'Connect your Razorpay merchant account so online UPI and card funds settle straight to your bank at 0% BookTurfly commission (custom partner rates discussed during onboarding), or start right away with Direct UPI ID and automatic Pay-at-Venue fallback.',
  },
  {
    icon: Clock3,
    title: '5-minute slot holds stop double bookings',
    body: 'Online slots, walk-in register bookings, and maintenance blocks share one live calendar so two squads never pay for the same prime hour.',
  },
  {
    icon: Globe,
    title: 'Your branded website live same-day',
    body: 'Publish on yourname.bookturfly.in or your own custom domain in 2-3 hours with Pay at Venue, connect Google Business Profile and Instagram links, and keep 100% of your customer list.',
  },
] as const;

const RESOURCE_LINKS = [
  {
    href: '/compare/commission-vs-flat-fee',
    icon: Calculator,
    label: 'Pricing comparison',
    title: 'Commission apps vs flat-fee calculator',
    description:
      'Plug in your monthly slots and average rate to see your exact break-even point and annual savings.',
  },
  {
    href: '/tools',
    icon: Wrench,
    label: 'Free owner tools',
    title: 'WhatsApp broadcast, pricing & QR tools',
    description:
      'Generate daily WhatsApp slot lists, calculate court break-even occupancy, and print Google review QR posters.',
  },
  {
    href: '/blog',
    icon: BookOpen,
    label: 'Owner playbooks',
    title: 'Direct booking & Google Maps guides',
    description:
      'Step-by-step articles on ranking #1 for "turf near me", turning Instagram into a booking desk, and eliminating register leakage.',
  },
  {
    href: '/#live-preview',
    icon: Globe,
    label: 'Interactive preview',
    title: 'Preview your branded turf website',
    description:
      'Enter your arena name and sport to see how your mobile-first booking page looks for players before you sign up.',
  },
] as const;

export default function TurfBookingSoftwarePillarPage() {
  const appUrl = resolveAppUrl();
  const pageUrl = absoluteUrl(appUrl, '/turf-booking-software');

  const breadcrumbs = buildBreadcrumbJsonLd(appUrl, [
    { name: 'Home', path: '/' },
    { name: 'Turf Booking Software', path: '/turf-booking-software' },
  ]);

  const softwareJsonLd = {
    ...buildSoftwareApplicationJsonLd(appUrl),
    url: pageUrl,
    name: `${SITE_NAME} - Turf Booking Software in India`,
    description: PAGE_DESCRIPTION,
    areaServed: CITY_HUBS.map((hub) => hub.name),
  };

  const itemListJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    '@id': `${pageUrl}#city-hubs`,
    name: 'BookTurfly Turf Booking Software City Guides',
    description:
      'Zero-commission turf booking software guides across India\'s 12 highest-demand box cricket and football turf markets.',
    numberOfItems: CITY_HUBS.length,
    itemListElement: CITY_HUBS.map((hub, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: `Turf Booking Software in ${hub.name}`,
      url: absoluteUrl(appUrl, `/turf-booking-software/${hub.slug}`),
      description: hub.metaDescription,
    })),
  };

  const hubsByRegion = CITY_REGIONS.map((region) => ({
    region,
    hubs: CITY_HUBS.filter((hub) => hub.region === region),
  })).filter((group) => group.hubs.length > 0);

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground">
      <PublicNavbar />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbs).replace(/</g, '\\u003c'),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(softwareJsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(itemListJsonLd).replace(/</g, '\\u003c'),
        }}
      />

      <main id="main-content" className="flex-1">
        {/* Editorial Hero */}
        <section className="border-b border-border bg-background py-12 sm:py-18">
          <div className="container-wide max-w-6xl">
            <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <Link href="/" className="inline-flex min-h-11 items-center hover:text-primary">
                Home
              </Link>
              <ChevronRight className="size-3.5 text-muted-foreground/70" aria-hidden />
              <span aria-current="page" className="text-foreground">
                Turf Booking Software
              </span>
            </nav>

            <div className="max-w-4xl">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                24 Indian turf markets / {SITE_CONFIG.commissionPercent}% booking commission
              </p>
              <h1 className="mt-3 font-display text-4xl font-bold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-5xl">
                Turf booking software built for{' '}
                <span className="font-serif font-normal italic text-primary">
                  India&apos;s top turf cities.
                </span>
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
                {BRAND_CONFIG.showPublicPricing
                  ? `Launch a branded box cricket, football, or pickleball booking website with live 5-minute UPI slot holds and direct bank settlement for a flat ${formatInr(SITE_CONFIG.pricePerMonth)}/month (${formatInr(SITE_CONFIG.annualPrice)}/year with ${SITE_CONFIG.annualFreeMonths} months free). Pick your city below for local micro-market pricing ranges, peak-hour notes, and commission savings math.`
                  : 'Launch a branded box cricket, football, or pickleball booking website with live 5-minute UPI slot holds and direct bank settlement at 0% booking commission (custom plans discussed on onboarding). Pick your city below for local micro-market insights, peak-hour notes, and commission savings math.'}
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/owner/signup"
                  className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  Launch your turf website <ArrowRight className="size-4" aria-hidden />
                </Link>
                <Link
                  href="/#live-preview"
                  className="inline-flex min-h-12 items-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-semibold text-foreground transition-colors hover:border-primary/40"
                >
                  Preview your turf site
                </Link>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-foreground/80">
                {[
                  BRAND_CONFIG.showPublicPricing
                    ? `${formatInr(SITE_CONFIG.pricePerMonth)}/month flat`
                    : 'Custom flat plan · no per-booking cut',
                  '0% BookTurfly booking commission',
                  'Direct Razorpay UPI & card payouts',
                  'Automatic Pay-at-Venue fallback',
                ].map((fact) => (
                  <span key={fact} className="inline-flex items-center gap-1.5">
                    <Check className="size-3.5 text-primary" aria-hidden />
                    {fact}
                  </span>
                ))}
              </div>
            </div>

            {/* Quick city jump pills */}
            <nav
              aria-label="Jump to city turf guides"
              className="no-scrollbar -mx-4 mt-8 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
            >
              {CITY_HUBS.map((hub) => (
                <Link
                  key={hub.slug}
                  href={`/turf-booking-software/${hub.slug}`}
                  className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-xs font-semibold text-foreground transition-colors hover:border-primary hover:bg-primary/10 hover:text-primary"
                >
                  <MapPin className="size-3.5 text-primary" aria-hidden />
                  {hub.name}
                </Link>
              ))}
            </nav>
          </div>
        </section>

        {/* Region-Grouped 12-City Directory */}
        <section className="container-wide max-w-6xl py-12 sm:py-16">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                Local market guides
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">
                Explore turf booking software by Indian city
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Each city guide covers local turf clusters, indicative daytime versus prime floodlight market ranges, seasonal peak patterns, and 100-slot monthly commission savings.
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              Rates shown are typical indicative market ranges per hour.
            </p>
          </div>

          <div className="mt-10 space-y-12">
            {hubsByRegion.map(({ region, hubs }) => (
              <div key={region}>
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <h3 className="font-display text-lg font-bold tracking-[-0.015em] text-foreground sm:text-xl">
                    {region} India
                  </h3>
                  <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
                    {hubs.length} {hubs.length === 1 ? 'market' : 'markets'}
                  </span>
                </div>

                <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {hubs.map((hub) => (
                    <article
                      key={hub.slug}
                      className="flex flex-col rounded-3xl border border-border bg-card p-6 transition-colors hover:border-primary/45"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h4 className="font-display text-xl font-bold tracking-[-0.02em] text-foreground">
                            <Link
                              href={`/turf-booking-software/${hub.slug}`}
                              className="hover:text-primary"
                            >
                              {hub.name}
                            </Link>
                          </h4>
                          <p className="mt-0.5 text-xs font-medium text-muted-foreground">{hub.state}.</p>
                        </div>
                        <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary">
                          0% commission.
                        </span>
                      </div>

                      <div className="mt-4 rounded-2xl border border-border bg-secondary/50 p-3.5">
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <span className="font-semibold text-muted-foreground">Prime hours:</span>
                          <span className="font-display text-sm font-bold text-foreground">
                            {hub.typicalPrimeRateInr}.
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-baseline justify-between gap-2 text-xs">
                          <span className="text-muted-foreground">Day hours:</span>
                          <span className="font-semibold text-muted-foreground">
                            {hub.typicalDayRateInr}.
                          </span>
                        </div>
                      </div>

                      <div className="mt-4">
                        <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
                          Key turf clusters
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {hub.microMarkets.map((area) => (
                            <span
                              key={area}
                              className="rounded-full border border-border bg-secondary/60 px-2.5 py-1 text-[11px] font-medium text-foreground/85"
                            >
                              {area}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {hub.topSports.slice(0, 3).map((sport) => (
                          <span
                            key={sport}
                            className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary"
                          >
                            {sport}
                          </span>
                        ))}
                      </div>

                      <div className="mt-auto pt-5">
                        <Link
                          href={`/turf-booking-software/${hub.slug}`}
                          className="inline-flex min-h-11 w-full items-center justify-between rounded-full border border-border bg-secondary/60 px-4 text-xs font-bold text-primary transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground"
                        >
                          <span>{hub.name} turf software guide</span>
                          <ArrowRight className="size-4" aria-hidden />
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 0% Commission Value Summary */}
        <section className="border-y border-border bg-card py-12 sm:py-16">
          <div className="container-wide max-w-6xl">
            <div className="max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                Built for direct revenue
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">
                Keep 100% of direct bookings in every Indian city
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Every arena gets the same flat pricing and direct UPI infrastructure regardless of slot volume or city rent.
              </p>
            </div>

            <div className="mt-8 grid gap-5 md:grid-cols-2">
              {CORE_PILLARS.map((pillar) => (
                <div
                  key={pillar.title}
                  className="rounded-3xl border border-border bg-background p-6"
                >
                  <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
                    <pillar.icon className="size-5" aria-hidden />
                  </span>
                  <h3 className="mt-4 font-display text-lg font-bold tracking-[-0.015em] text-foreground">
                    {pillar.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{pillar.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Helpful Resources & Internal Links */}
        <section className="container-wide max-w-6xl py-12 sm:py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
              Owner tools &amp; playbooks
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">
              Compare commission math and test your turf setup
            </h2>
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {RESOURCE_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group flex flex-col rounded-3xl border border-border bg-card p-5 transition-colors hover:border-primary/45"
              >
                <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                  <item.icon className="size-4" aria-hidden />
                </span>
                <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.1em] text-primary">
                  {item.label}
                </p>
                <h3 className="mt-1.5 font-display text-base font-bold leading-snug text-foreground group-hover:text-primary">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs leading-5 text-muted-foreground">{item.description}</p>
                <span className="mt-auto inline-flex min-h-11 items-center gap-1 pt-3 text-xs font-bold text-primary">
                  Open <ArrowRight className="size-3.5" aria-hidden />
                </span>
              </Link>
            ))}
          </div>

          {/* Stadium Navy CTA */}
          <div className="mt-12 rounded-3xl bg-[#0F172A] p-7 text-white sm:p-10">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#4ADE80]">
                  {BRAND_CONFIG.showPublicPricing
                    ? `${formatInr(SITE_CONFIG.pricePerMonth)}/month flat / ${formatInr(SITE_CONFIG.annualPrice)}/year (${SITE_CONFIG.annualFreeMonths} months free)`
                    : '0% booking commission · custom plan discussed on onboarding'}
                </p>
                <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-white sm:text-3xl">
                  Put your turf online at 0% commission in 2-3 hours.
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  Start with an unlimited free venue draft, configure your live courts and floodlight rates, and publish with direct UPI or Pay-at-Venue when ready.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/owner/signup"
                  className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  Start free venue draft <ArrowRight className="size-4" aria-hidden />
                </Link>
                <Link
                  href="/compare/commission-vs-flat-fee"
                  className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/25 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
                >
                  Compare commission math
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}

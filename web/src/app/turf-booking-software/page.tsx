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
import { getGuardContext } from '@/lib/auth/guards';
import {
  absoluteUrl,
  buildBreadcrumbJsonLd,
  buildSoftwareApplicationJsonLd,
  SITE_NAME,
} from '@/lib/seo';
import { CITY_HUBS, CITY_REGIONS } from '@/lib/seo/city-hubs';
import { annualMonthlyEquivalent, formatInr, SITE_CONFIG } from '@/lib/site-config';

const PAGE_TITLE = 'Turf Booking Software Across India - 0% Commission';
const PAGE_DESCRIPTION =
  'Compare zero-commission turf booking software across India\'s 12 highest-demand turf markets. Live slot holds, direct UPI settlement, and flat ₹1,499/month pricing.';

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
    body: `Pay ${formatInr(SITE_CONFIG.pricePerMonth)}/month or ${formatInr(SITE_CONFIG.annualPrice)}/year (${SITE_CONFIG.annualFreeMonths} months free, ${formatInr(annualMonthlyEquivalent())}/month effective). Never lose 10% to 15% when repeat teams rebook.`,
  },
  {
    icon: ShieldCheck,
    title: 'Direct Bank Settlement (T+1 / Instant) + Pay-at-Venue fallback',
    body: 'Connect your Razorpay merchant account via Technology Partner OAuth so online UPI and card funds settle straight to your bank at 0% BookTurfly commission (standard 0.8% Razorpay gateway fee), with automatic Pay-at-Venue fallback.',
  },
  {
    icon: Clock3,
    title: '10-minute Postgres holds stop double bookings',
    body: 'Online slots, walk-in register bookings, and maintenance blocks share one database schedule so two squads never pay for the same prime hour.',
  },
  {
    icon: Globe,
    title: 'Your branded website in 48 hours',
    body: 'Publish on yourname.bookturfly.in or your own custom domain, connect Google Business Profile and Instagram links, and keep 100% of your customer list.',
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

export default async function TurfBookingSoftwarePillarPage() {
  const ctx = await getGuardContext();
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
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-[#F7F5F0] text-[#151817]">
      <PublicNavbar user={ctx.user} />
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
        <section className="border-b border-[#E4DFD5] bg-[#F7F5F0] py-12 sm:py-18">
          <div className="container-wide max-w-6xl">
            <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#525C57]">
              <Link href="/" className="inline-flex min-h-11 items-center hover:text-[#14533C]">
                Home
              </Link>
              <ChevronRight className="size-3.5 text-[#8A948E]" aria-hidden />
              <span aria-current="page" className="text-[#151817]">
                Turf Booking Software
              </span>
            </nav>

            <div className="max-w-4xl">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#14533C]">
                12 Indian turf markets / {SITE_CONFIG.commissionPercent}% booking commission
              </p>
              <h1 className="mt-3 font-display text-4xl font-bold leading-[1.06] tracking-[-0.03em] text-[#151817] sm:text-5xl">
                Turf booking software built for{' '}
                <span className="font-serif font-normal italic text-[#14533C]">
                  India&apos;s top turf cities.
                </span>
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-7 text-[#525C57]">
                Launch a branded box cricket, football, or pickleball booking website with live 10-minute UPI slot holds and direct bank settlement for a flat {formatInr(SITE_CONFIG.pricePerMonth)}/month ({formatInr(SITE_CONFIG.annualPrice)}/year with {SITE_CONFIG.annualFreeMonths} months free). Pick your city below for local micro-market pricing ranges, peak-hour notes, and commission savings math.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/owner/signup"
                  className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#14533C] px-6 text-sm font-bold text-[#FAF8F4] transition-colors hover:bg-[#0F3F2D]"
                >
                  Launch your turf website <ArrowRight className="size-4" aria-hidden />
                </Link>
                <Link
                  href="/#live-preview"
                  className="inline-flex min-h-12 items-center gap-2 rounded-full border border-[#D8D2C6] bg-white px-5 text-sm font-semibold text-[#151817] transition-colors hover:border-[#14533C]/40"
                >
                  Preview your turf site
                </Link>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-[#3C4641]">
                {[
                  `${formatInr(SITE_CONFIG.pricePerMonth)}/month flat`,
                  '0% BookTurfly booking commission',
                  'Razorpay OAuth + PhonePe / Paytm UPI',
                  'Automatic Pay-at-Venue fallback',
                ].map((fact) => (
                  <span key={fact} className="inline-flex items-center gap-1.5">
                    <Check className="size-3.5 text-[#14533C]" aria-hidden />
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
                  className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-[#E4DFD5] bg-white px-4 text-xs font-semibold text-[#151817] transition-colors hover:border-[#14533C] hover:bg-[#EEF4F0] hover:text-[#14533C]"
                >
                  <MapPin className="size-3.5 text-[#14533C]" aria-hidden />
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
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#14533C]">
                Local market guides
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-[#151817] sm:text-3xl">
                Explore turf booking software by Indian city
              </h2>
              <p className="mt-2 text-sm leading-6 text-[#525C57]">
                Each city guide covers local turf clusters, indicative daytime versus prime floodlight market ranges, seasonal peak patterns, and 100-slot monthly commission savings.
              </p>
            </div>
            <p className="text-xs text-[#525C57]">
              Rates shown are typical indicative market ranges per hour.
            </p>
          </div>

          <div className="mt-10 space-y-12">
            {hubsByRegion.map(({ region, hubs }) => (
              <div key={region}>
                <div className="flex items-center justify-between border-b border-[#E4DFD5] pb-3">
                  <h3 className="font-display text-lg font-bold tracking-[-0.015em] text-[#151817] sm:text-xl">
                    {region} India
                  </h3>
                  <span className="rounded-full bg-[#EEF4F0] px-3 py-1 text-xs font-bold text-[#14533C]">
                    {hubs.length} {hubs.length === 1 ? 'market' : 'markets'}
                  </span>
                </div>

                <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {hubs.map((hub) => (
                    <article
                      key={hub.slug}
                      className="flex flex-col rounded-3xl border border-[#E4DFD5] bg-white p-6 transition-colors hover:border-[#14533C]/45"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h4 className="font-display text-xl font-bold tracking-[-0.02em] text-[#151817]">
                            <Link
                              href={`/turf-booking-software/${hub.slug}`}
                              className="hover:text-[#14533C]"
                            >
                              {hub.name}
                            </Link>
                          </h4>
                          <p className="mt-0.5 text-xs font-medium text-[#525C57]">{hub.state}</p>
                        </div>
                        <span className="rounded-full bg-[#EEF4F0] px-2.5 py-1 text-[11px] font-bold text-[#14533C]">
                          0% commission
                        </span>
                      </div>

                      <div className="mt-4 rounded-2xl border border-[#EFEBE2] bg-[#FAF8F4] p-3.5">
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#525C57]">Typical prime range</span>
                          <span className="font-display text-sm font-bold text-[#151817]">
                            {hub.typicalPrimeRateInr}
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-baseline justify-between gap-2 text-xs">
                          <span className="text-[#525C57]">Typical day range</span>
                          <span className="font-semibold text-[#525C57]">
                            {hub.typicalDayRateInr}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4">
                        <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#525C57]">
                          Key turf clusters
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {hub.microMarkets.map((area) => (
                            <span
                              key={area}
                              className="rounded-full border border-[#E4DFD5] bg-[#F7F5F0] px-2.5 py-1 text-[11px] font-medium text-[#2E3632]"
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
                            className="rounded-full bg-[#EEF4F0] px-2.5 py-0.5 text-[11px] font-semibold text-[#14533C]"
                          >
                            {sport}
                          </span>
                        ))}
                      </div>

                      <div className="mt-auto pt-5">
                        <Link
                          href={`/turf-booking-software/${hub.slug}`}
                          className="inline-flex min-h-11 w-full items-center justify-between rounded-full border border-[#E4DFD5] bg-[#F7F5F0] px-4 text-xs font-bold text-[#14533C] transition-colors hover:border-[#14533C] hover:bg-[#14533C] hover:text-[#FAF8F4]"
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
        <section className="border-y border-[#E4DFD5] bg-white py-12 sm:py-16">
          <div className="container-wide max-w-6xl">
            <div className="max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#14533C]">
                Built for direct revenue
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-[#151817] sm:text-3xl">
                Keep 100% of direct bookings in every Indian city
              </h2>
              <p className="mt-2 text-sm leading-6 text-[#525C57]">
                Every arena gets the same flat pricing and direct UPI infrastructure regardless of slot volume or city rent.
              </p>
            </div>

            <div className="mt-8 grid gap-5 md:grid-cols-2">
              {CORE_PILLARS.map((pillar) => (
                <div
                  key={pillar.title}
                  className="rounded-3xl border border-[#E4DFD5] bg-[#F7F5F0] p-6"
                >
                  <span className="grid size-11 place-items-center rounded-xl bg-[#EEF4F0] text-[#14533C]">
                    <pillar.icon className="size-5" aria-hidden />
                  </span>
                  <h3 className="mt-4 font-display text-lg font-bold tracking-[-0.015em] text-[#151817]">
                    {pillar.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-[#525C57]">{pillar.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Helpful Resources & Internal Links */}
        <section className="container-wide max-w-6xl py-12 sm:py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#14533C]">
              Owner tools &amp; playbooks
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-[#151817] sm:text-3xl">
              Compare commission math and test your turf setup
            </h2>
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {RESOURCE_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group flex flex-col rounded-3xl border border-[#E4DFD5] bg-white p-5 transition-colors hover:border-[#14533C]/45"
              >
                <span className="grid size-10 place-items-center rounded-xl bg-[#EEF4F0] text-[#14533C]">
                  <item.icon className="size-4" aria-hidden />
                </span>
                <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.1em] text-[#14533C]">
                  {item.label}
                </p>
                <h3 className="mt-1.5 font-display text-base font-bold leading-snug text-[#151817] group-hover:text-[#14533C]">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs leading-5 text-[#525C57]">{item.description}</p>
                <span className="mt-auto inline-flex min-h-11 items-center gap-1 pt-3 text-xs font-bold text-[#14533C]">
                  Open <ArrowRight className="size-3.5" aria-hidden />
                </span>
              </Link>
            ))}
          </div>

          {/* High-CTR Turf Green CTA */}
          <div className="mt-12 rounded-3xl bg-[#14533C] p-7 text-[#FAF8F4] sm:p-10">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#B7DFCB]">
                  {formatInr(SITE_CONFIG.pricePerMonth)}/month flat / {formatInr(SITE_CONFIG.annualPrice)}/year ({SITE_CONFIG.annualFreeMonths} months free)
                </p>
                <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] sm:text-3xl">
                  Put your turf online at 0% commission in 48 hours.
                </h2>
                <p className="mt-2 text-sm leading-6 text-[#FAF8F4]/85">
                  Start with an unlimited free venue draft, configure your live courts and floodlight rates, and publish with direct UPI or Pay-at-Venue when ready.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/owner/signup"
                  className="inline-flex min-h-12 items-center gap-2 rounded-full bg-white px-6 text-sm font-bold text-[#14533C] transition-colors hover:bg-[#FAF8F4]"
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

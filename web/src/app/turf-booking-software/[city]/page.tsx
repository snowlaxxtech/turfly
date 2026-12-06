import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calculator,
  Check,
  ChevronDown,
  ChevronRight,
  Clock3,
  IndianRupee,
  Landmark,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { PublicFooter, PublicNavbar } from '@/components/common/Chrome';
import { resolveAppUrl } from '@/lib/app-url';
import { getGuardContext } from '@/lib/auth/guards';
import {
  absoluteUrl,
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildSoftwareApplicationJsonLd,
  SITE_NAME,
} from '@/lib/seo';
import {
  CITY_HUB_SLUGS,
  getCityHub,
  getNearbyCityHubs,
} from '@/lib/seo/city-hubs';
import { annualMonthlyEquivalent, formatInr, SITE_CONFIG } from '@/lib/site-config';

export function generateStaticParams() {
  return CITY_HUB_SLUGS.map((city) => ({ city }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ city: string }>;
}): Promise<Metadata> {
  const { city } = await params;
  const hub = getCityHub(city);
  if (!hub) {
    return {
      title: 'City not found',
      robots: { index: false, follow: false },
    };
  }

  const canonicalPath = `/turf-booking-software/${hub.slug}`;

  return {
    title: hub.title,
    description: hub.metaDescription,
    keywords: [...hub.keywords],
    alternates: { canonical: canonicalPath },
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
      url: canonicalPath,
      title: `${hub.title} | ${SITE_NAME}`,
      description: hub.metaDescription,
      images: [
        {
          url: '/brand/turfly-og.png',
          width: 1200,
          height: 630,
          alt: `BookTurfly turf booking software in ${hub.name}`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${hub.title} | ${SITE_NAME}`,
      description: hub.metaDescription,
      images: ['/brand/turfly-og.png'],
    },
  };
}

function renderHeadlineWithItalic(headline: string, italicPhrase: string) {
  const index = headline.indexOf(italicPhrase);
  if (index === -1) return headline;
  const before = headline.slice(0, index);
  const after = headline.slice(index + italicPhrase.length);
  return (
    <>
      {before}
      <span className="font-serif font-normal italic text-[#14533C]">{italicPhrase}</span>
      {after}
    </>
  );
}

const OWNER_GUIDES_AND_TOOLS = [
  {
    href: '/blog/zero-commission-direct-bookings-indian-turfs',
    icon: BookOpen,
    tag: 'Owner guide',
    title: 'Get direct bookings without paying 15% commission',
    summary:
      'Step-by-step playbook to move repeat teams from listing apps onto your own turf booking link.',
  },
  {
    href: '/blog/rank-number-one-google-maps-turf-near-me',
    icon: MapPin,
    tag: 'Local SEO guide',
    title: 'Rank #1 on Google Maps for "turf near me"',
    summary:
      'Optimize your Google Business Profile categories, photos, reviews, and direct Book Online URL.',
  },
  {
    href: '/tools/whatsapp-slot-generator',
    icon: MessageCircle,
    tag: 'Free tool',
    title: 'WhatsApp slot broadcast generator',
    summary:
      'Format open daytime and floodlight slots into a clean WhatsApp message paired with your live booking link.',
  },
  {
    href: '/tools/turf-pricing-calculator',
    icon: Calculator,
    tag: 'Free tool',
    title: 'Turf pricing & break-even calculator',
    summary:
      'Model weekday daytime versus evening floodlight rates against your fixed rent and lighting bills.',
  },
] as const;

export default async function CityTurfBookingSoftwarePage({
  params,
}: {
  params: Promise<{ city: string }>;
}) {
  const { city } = await params;
  const hub = getCityHub(city);
  if (!hub) notFound();

  const ctx = await getGuardContext();
  const appUrl = resolveAppUrl();
  const canonicalPath = `/turf-booking-software/${hub.slug}`;
  const pageUrl = absoluteUrl(appUrl, canonicalPath);
  const signupHref = `/owner/signup?city=${encodeURIComponent(hub.name)}`;
  const nearbyCities = getNearbyCityHubs(hub.slug, 4);
  const savings = hub.commissionSavingsExample;

  const breadcrumbs = buildBreadcrumbJsonLd(appUrl, [
    { name: 'Home', path: '/' },
    { name: 'Turf Booking Software', path: '/turf-booking-software' },
    { name: hub.name, path: canonicalPath },
  ]);

  const softwareJsonLd = {
    ...buildSoftwareApplicationJsonLd(appUrl),
    url: pageUrl,
    name: `${SITE_NAME} - Turf Booking Software in ${hub.name}`,
    description: hub.metaDescription,
    areaServed: hub.name,
  };

  const faqJsonLd = buildFaqJsonLd([...hub.faqs]);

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
      {faqJsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(faqJsonLd).replace(/</g, '\\u003c'),
          }}
        />
      ) : null}

      <main id="main-content" className="flex-1">
        {/* Breadcrumbs + Hero */}
        <section className="border-b border-[#E4DFD5] bg-[#F7F5F0] py-12 sm:py-18">
          <div className="container-wide max-w-5xl">
            <nav
              aria-label="Breadcrumb"
              className="mb-6 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[#525C57]"
            >
              <Link href="/" className="inline-flex min-h-11 items-center hover:text-[#14533C]">
                Home
              </Link>
              <ChevronRight className="size-3.5 text-[#8A948E]" aria-hidden />
              <Link
                href="/turf-booking-software"
                className="inline-flex min-h-11 items-center hover:text-[#14533C]"
              >
                Turf Booking Software
              </Link>
              <ChevronRight className="size-3.5 text-[#8A948E]" aria-hidden />
              <span aria-current="page" className="text-[#151817]">
                {hub.name}
              </span>
            </nav>

            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#14533C]">
              {hub.name}, {hub.state} / {SITE_CONFIG.commissionPercent}% booking commission
            </p>
            <h1 className="mt-3 max-w-4xl font-display text-4xl font-bold leading-[1.06] tracking-[-0.03em] text-[#151817] sm:text-5xl">
              {renderHeadlineWithItalic(hub.heroHeadline, hub.heroItalicPhrase)}
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-[#525C57]">{hub.heroSummary}</p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href={signupHref}
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#14533C] px-6 text-sm font-bold text-[#FAF8F4] transition-colors hover:bg-[#0F3F2D]"
              >
                Launch your {hub.name} turf website <ArrowRight className="size-4" aria-hidden />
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
                `${formatInr(SITE_CONFIG.annualPrice)}/year (${SITE_CONFIG.annualFreeMonths} months free)`,
                'Direct UPI to your bank',
                '10-minute slot holds',
              ].map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <Check className="size-3.5 text-[#14533C]" aria-hidden />
                  {item}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Local Market Snapshot Card */}
        <section className="container-wide max-w-5xl py-12 sm:py-16">
          <div className="rounded-3xl border border-[#E4DFD5] bg-white p-6 sm:p-8">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#14533C]">
                  {hub.name} market snapshot
                </p>
                <h2 className="mt-1.5 font-display text-2xl font-bold tracking-[-0.02em] text-[#151817] sm:text-3xl">
                  Built around how {hub.name} players book turfs
                </h2>
              </div>
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#EEF4F0] px-3 py-1.5 text-xs font-bold text-[#14533C]">
                <MapPin className="size-3.5" aria-hidden />
                {hub.region} India
              </span>
            </div>

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <div className="rounded-2xl border border-[#E4DFD5] bg-[#FAF8F4] p-5">
                <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#525C57]">
                  Micro-markets served across {hub.name}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {hub.microMarkets.map((market) => (
                    <span
                      key={market}
                      className="rounded-full border border-[#E4DFD5] bg-white px-3 py-1 text-xs font-semibold text-[#151817]"
                    >
                      {market}
                    </span>
                  ))}
                </div>

                <p className="mt-5 text-xs font-bold uppercase tracking-[0.1em] text-[#525C57]">
                  Top turf sports in {hub.name}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {hub.topSports.map((sport) => (
                    <span
                      key={sport}
                      className="rounded-full bg-[#EEF4F0] px-3 py-1 text-xs font-bold text-[#14533C]"
                    >
                      {sport}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-[#E4DFD5] bg-[#FAF8F4] p-5">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#525C57]">
                    Typical {hub.name} hourly slot ranges (indicative market band)
                  </p>
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-[#E4DFD5] bg-white p-4">
                      <p className="text-[11px] font-semibold text-[#525C57]">
                        Typical daytime range
                      </p>
                      <p className="mt-1 font-display text-lg font-bold text-[#151817]">
                        {hub.typicalDayRateInr}
                      </p>
                    </div>
                    <div className="rounded-xl border border-[#14533C]/25 bg-[#EEF4F0] p-4">
                      <p className="text-[11px] font-semibold text-[#14533C]">
                        Typical prime floodlight range
                      </p>
                      <p className="mt-1 font-display text-lg font-bold text-[#14533C]">
                        {hub.typicalPrimeRateInr}
                      </p>
                    </div>
                  </div>
                </div>
                <p className="mt-4 text-[11px] leading-5 text-[#525C57]">
                  Indicative market ranges only; you set and update your own weekday, weekend, and floodlight prices inside BookTurfly anytime.
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-2xl border border-[#14533C]/15 bg-[#EEF4F0]/75 p-5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-[#14533C]">
                <Sparkles className="size-4 shrink-0" aria-hidden />
                Local peak demand insight
              </div>
              <p className="mt-2 text-sm leading-7 text-[#151817]">{hub.peakWindowNote}</p>
            </div>
          </div>
        </section>

        {/* 0% Commission Savings Comparison Block */}
        <section className="border-y border-[#E4DFD5] bg-white py-12 sm:py-16">
          <div className="container-wide max-w-5xl">
            <div className="max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#14533C]">
                0% commission savings math
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-[#151817] sm:text-3xl">
                What 100 monthly {hub.name} bookings cost on commission apps vs BookTurfly
              </h2>
              <p className="mt-2 text-sm leading-6 text-[#525C57]">{savings.summary}</p>
            </div>

            <div className="mt-7 grid gap-4 md:grid-cols-3">
              <div className="rounded-3xl border border-[#E4DFD5] bg-[#FAF8F4] p-6">
                <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#525C57]">
                  Commission apps ({savings.commissionLowPercent}% - {savings.commissionHighPercent}%)
                </p>
                <p className="mt-3 font-display text-2xl font-bold text-[#151817] sm:text-3xl">
                  {formatInr(savings.monthlyCommissionLowInr)} -{' '}
                  {formatInr(savings.monthlyCommissionHighInr)}
                </p>
                <p className="mt-1 text-xs font-medium text-[#525C57]">
                  lost per month at {savings.monthlySlots} slots ({formatInr(savings.assumedAvgSlotInr)} avg)
                </p>
                <p className="mt-4 border-t border-[#E4DFD5] pt-3 text-xs leading-5 text-[#525C57]">
                  Annual commission drain: {formatInr(savings.monthlyCommissionLowInr * 12)} to{' '}
                  {formatInr(savings.monthlyCommissionHighInr * 12)}/year, including repeat teams you already know.
                </p>
              </div>

              <div className="rounded-3xl border border-[#14533C]/30 bg-[#EEF4F0] p-6">
                <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#14533C]">
                  BookTurfly flat subscription
                </p>
                <p className="mt-3 font-display text-2xl font-bold text-[#14533C] sm:text-3xl">
                  {formatInr(SITE_CONFIG.pricePerMonth)}/month
                </p>
                <p className="mt-1 text-xs font-semibold text-[#14533C]">
                  or {formatInr(SITE_CONFIG.annualPrice)}/year ({SITE_CONFIG.annualFreeMonths} months free, {formatInr(annualMonthlyEquivalent())}/mo)
                </p>
                <p className="mt-4 border-t border-[#14533C]/15 pt-3 text-xs leading-5 text-[#151817]">
                  Break-even in {hub.name}: just{' '}
                  <strong>{savings.breakEvenSlotsAt10Percent} bookings/month</strong> at 10% commission.
                </p>
              </div>

              <div className="rounded-3xl bg-[#14533C] p-6 text-[#FAF8F4]">
                <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#B7DFCB]">
                  Kept in your bank account
                </p>
                <p className="mt-3 font-display text-2xl font-bold sm:text-3xl">
                  {formatInr(savings.monthlySavingsLowInr)} -{' '}
                  {formatInr(savings.monthlySavingsHighInr)}/mo
                </p>
                <p className="mt-1 text-xs font-medium text-[#FAF8F4]/85">
                  {formatInr(savings.annualSavingsLowInr)} to {formatInr(savings.annualSavingsHighInr)}/year saved (monthly billing)
                </p>
                <p className="mt-4 border-t border-white/15 pt-3 text-xs leading-5 text-[#FAF8F4]/85">
                  Annual plan saves up to {formatInr(savings.annualPlanSavingsLowInr)}/year against a 10% marketplace cut.
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E4DFD5] bg-[#FAF8F4] px-5 py-4">
              <p className="text-xs leading-5 text-[#525C57]">
                Illustrative calculation for {savings.monthlySlots} monthly bookings averaging{' '}
                {formatInr(savings.assumedAvgSlotInr)} ({formatInr(savings.monthlyGrossInr)} monthly gross). Adjust slot counts and prices in our interactive calculator.
              </p>
              <Link
                href="/compare/commission-vs-flat-fee"
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-[#14533C] px-5 text-xs font-bold text-[#FAF8F4] transition-colors hover:bg-[#0F3F2D]"
              >
                Open commission calculator <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </div>
          </div>
        </section>

        {/* Direct UPI Settlement & Double-Booking Protection */}
        <section className="container-wide max-w-5xl py-12 sm:py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#14533C]">
              Payments &amp; slot reliability
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-[#151817] sm:text-3xl">
              Direct UPI settlement and 10-minute slot holds for {hub.name} arenas
            </h2>
          </div>

          <div className="mt-7 grid gap-5 md:grid-cols-3">
            <div className="rounded-3xl border border-[#E4DFD5] bg-white p-6">
              <span className="grid size-11 place-items-center rounded-xl bg-[#EEF4F0] text-[#14533C]">
                <Landmark className="size-5" aria-hidden />
              </span>
              <h3 className="mt-4 font-display text-lg font-bold text-[#151817]">
                Razorpay Direct Bank Settlement
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#525C57]">
                Connect your own Razorpay merchant account via Technology Partner OAuth for UPI, cards, and netbanking (0% BookTurfly commission; standard 0.8% Razorpay gateway fee). Booking payments settle directly to your bank (T+1 / Instant), never an intermediary wallet.
              </p>
            </div>

            <div className="rounded-3xl border border-[#E4DFD5] bg-white p-6">
              <span className="grid size-11 place-items-center rounded-xl bg-[#EEF4F0] text-[#14533C]">
                <Clock3 className="size-5" aria-hidden />
              </span>
              <h3 className="mt-4 font-display text-lg font-bold text-[#151817]">
                10-minute Postgres holds
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#525C57]">
                When a player starts UPI checkout, Postgres locks that exact court and hour for 10 minutes. Online slots and caretaker walk-ins read one source of truth, eliminating double bookings.
              </p>
            </div>

            <div className="rounded-3xl border border-[#E4DFD5] bg-white p-6">
              <span className="grid size-11 place-items-center rounded-xl bg-[#EEF4F0] text-[#14533C]">
                <ShieldCheck className="size-5" aria-hidden />
              </span>
              <h3 className="mt-4 font-display text-lg font-bold text-[#151817]">
                Automatic Pay-at-Venue fallback
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#525C57]">
                Need to launch before gateway KYC finishes or keep cash-friendly daytime play open? Pay at Venue works out of the box and logs cleanly inside your caretaker closing register.
              </p>
            </div>
          </div>
        </section>

        {/* 3-Step 48-Hour Launch Checklist */}
        <section className="border-y border-[#E4DFD5] bg-white py-12 sm:py-16">
          <div className="container-wide max-w-5xl">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#14533C]">
                48-hour launch checklist
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-[#151817] sm:text-3xl">
                How {hub.name} turf owners go live in 3 steps
              </h2>
            </div>

            <ol className="mt-7 grid gap-5 md:grid-cols-3">
              {hub.launchSteps.map((step, index) => (
                <li
                  key={step.title}
                  className="flex flex-col rounded-3xl border border-[#E4DFD5] bg-[#F7F5F0] p-6"
                >
                  <span className="inline-flex size-10 items-center justify-center rounded-full bg-[#14533C] font-display text-sm font-bold text-[#FAF8F4]">
                    0{index + 1}
                  </span>
                  <h3 className="mt-4 font-display text-lg font-bold leading-snug text-[#151817]">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-[#525C57]">{step.detail}</p>
                </li>
              ))}
            </ol>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href={signupHref}
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#14533C] px-6 text-sm font-bold text-[#FAF8F4] transition-colors hover:bg-[#0F3F2D]"
              >
                Launch your {hub.name} turf website <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href="/how-it-works"
                className="inline-flex min-h-12 items-center gap-2 rounded-full border border-[#D8D2C6] bg-white px-5 text-sm font-semibold text-[#151817] transition-colors hover:border-[#14533C]/40"
              >
                See how player checkout works
              </Link>
            </div>
          </div>
        </section>

        {/* City FAQs Accordion */}
        <section className="container-wide max-w-4xl py-12 sm:py-16" aria-labelledby="city-faq-heading">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#14533C]">
            {hub.name} turf owner FAQ
          </p>
          <h2
            id="city-faq-heading"
            className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-[#151817] sm:text-3xl"
          >
            Common questions from {hub.name} turf owners
          </h2>

          <div className="mt-6 divide-y divide-[#E4DFD5] rounded-3xl border border-[#E4DFD5] bg-white px-5 sm:px-7">
            {hub.faqs.map((faq, idx) => (
              <details key={faq.question} className="group py-4" open={idx === 0}>
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-left text-sm font-bold text-[#151817] sm:text-base [&::-webkit-details-marker]:hidden">
                  <span>{faq.question}</span>
                  <ChevronDown
                    className="size-4 shrink-0 text-[#525C57] transition-transform group-open:rotate-180"
                    aria-hidden
                  />
                </summary>
                <p className="pb-1 pt-2 text-sm leading-7 text-[#525C57]">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Helpful Guides & Free Tools + Nearby Indian Cities */}
        <section className="border-t border-[#E4DFD5] bg-white py-12 sm:py-16">
          <div className="container-wide max-w-5xl">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#14533C]">
                Guides &amp; free owner tools
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-[#151817] sm:text-3xl">
                Resources to grow direct bookings in {hub.name}
              </h2>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {OWNER_GUIDES_AND_TOOLS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group flex flex-col rounded-2xl border border-[#E4DFD5] bg-[#FAF8F4] p-5 transition-colors hover:border-[#14533C]/45"
                >
                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.1em] text-[#14533C]">
                    <item.icon className="size-3.5" aria-hidden />
                    {item.tag}
                  </div>
                  <h3 className="mt-2 font-display text-base font-bold text-[#151817] group-hover:text-[#14533C]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-5 text-[#525C57]">{item.summary}</p>
                  <span className="mt-auto inline-flex min-h-11 items-center gap-1 pt-3 text-xs font-bold text-[#14533C]">
                    Read / Open <ArrowRight className="size-3.5" aria-hidden />
                  </span>
                </Link>
              ))}
            </div>

            {/* Nearby Indian Cities */}
            <div className="mt-12 border-t border-[#E4DFD5] pt-10">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#14533C]">
                    Nearby turf markets
                  </p>
                  <h2 className="mt-1 font-display text-xl font-bold tracking-[-0.02em] text-[#151817] sm:text-2xl">
                    Explore turf booking software in nearby Indian cities
                  </h2>
                </div>
                <Link
                  href="/turf-booking-software"
                  className="inline-flex min-h-11 items-center gap-1.5 text-xs font-bold text-[#14533C] hover:underline"
                >
                  <ArrowLeft className="size-3.5" aria-hidden /> All 12 Indian cities
                </Link>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {nearbyCities.map((nearby) => (
                  <Link
                    key={nearby.slug}
                    href={`/turf-booking-software/${nearby.slug}`}
                    className="group flex flex-col rounded-2xl border border-[#E4DFD5] bg-[#F7F5F0] p-4 transition-colors hover:border-[#14533C]/45 hover:bg-white"
                  >
                    <p className="font-display text-base font-bold text-[#151817] group-hover:text-[#14533C]">
                      {nearby.name}
                    </p>
                    <p className="text-[11px] font-medium text-[#525C57]">{nearby.state}</p>
                    <p className="mt-2.5 text-xs text-[#525C57]">
                      Prime range:{' '}
                      <strong className="font-semibold text-[#151817]">
                        {nearby.typicalPrimeRateInr}
                      </strong>
                    </p>
                    <span className="mt-auto inline-flex min-h-11 items-center gap-1 pt-2 text-xs font-bold text-[#14533C]">
                      View guide <ArrowRight className="size-3.5" aria-hidden />
                    </span>
                  </Link>
                ))}
              </div>
            </div>

            {/* Bottom Turf-Green CTA */}
            <div className="mt-12 rounded-3xl bg-[#14533C] p-7 text-[#FAF8F4] sm:p-10">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="max-w-2xl">
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-[#B7DFCB]">
                    <IndianRupee className="size-3.5" aria-hidden />
                    {formatInr(SITE_CONFIG.pricePerMonth)}/month flat / 0% booking commission
                  </p>
                  <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] sm:text-3xl">
                    Ready to launch your {hub.name} turf booking website?
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-[#FAF8F4]/85">
                    Create unlimited free venue drafts, set up weekday and floodlight pricing, and start taking direct UPI or Pay-at-Venue bookings in under 48 hours.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Link
                    href={signupHref}
                    className="inline-flex min-h-12 items-center gap-2 rounded-full bg-white px-6 text-sm font-bold text-[#14533C] transition-colors hover:bg-[#FAF8F4]"
                  >
                    Launch your {hub.name} turf website <ArrowRight className="size-4" aria-hidden />
                  </Link>
                  <Link
                    href="/#live-preview"
                    className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/25 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
                  >
                    Preview your turf site
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}

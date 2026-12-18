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
  const seoTitle =
    hub.title.length <= 46 ? hub.title : `Turf Booking Software in ${hub.name}`;
  const seoDescription =
    hub.metaDescription.length <= 155
      ? hub.metaDescription
      : `0% commission turf software in ${hub.name} for box cricket & football. Live 5-min UPI holds and direct payouts at ₹1,499/mo.`;

  return {
    title: seoTitle,
    description: seoDescription,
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
      title: `${seoTitle} | ${SITE_NAME}`,
      description: seoDescription,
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
      title: `${seoTitle} | ${SITE_NAME}`,
      description: seoDescription,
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
      <span className="font-serif font-normal italic text-primary">{italicPhrase}</span>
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
  const signupHref = '/owner/signup';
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
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground">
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
        <section className="border-b border-border bg-background py-12 sm:py-18">
          <div className="container-wide max-w-5xl">
            <nav
              aria-label="Breadcrumb"
              className="mb-6 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-muted-foreground"
            >
              <Link href="/" className="inline-flex min-h-11 items-center hover:text-primary">
                Home
              </Link>
              <ChevronRight className="size-3.5 text-muted-foreground/70" aria-hidden />
              <Link
                href="/turf-booking-software"
                className="inline-flex min-h-11 items-center hover:text-primary"
              >
                Turf Booking Software
              </Link>
              <ChevronRight className="size-3.5 text-muted-foreground/70" aria-hidden />
              <span aria-current="page" className="text-foreground">
                {hub.name}
              </span>
            </nav>

            <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
              {hub.name}, {hub.state} / {SITE_CONFIG.commissionPercent}% booking commission
            </p>
            <h1 className="mt-3 max-w-4xl font-display text-4xl font-bold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-5xl">
              {renderHeadlineWithItalic(hub.heroHeadline, hub.heroItalicPhrase)}
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">{hub.heroSummary}</p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href={signupHref}
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Launch your {hub.name} turf website <ArrowRight className="size-4" aria-hidden />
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
                `${formatInr(SITE_CONFIG.pricePerMonth)}/month flat`,
                `${formatInr(SITE_CONFIG.annualPrice)}/year (${SITE_CONFIG.annualFreeMonths} months free)`,
                'Direct UPI to your bank',
                '5-minute slot holds',
              ].map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <Check className="size-3.5 text-primary" aria-hidden />
                  {item}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Local Market Snapshot Card */}
        <section className="container-wide max-w-5xl py-12 sm:py-16">
          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                  {hub.name} market snapshot
                </p>
                <h2 className="mt-1.5 font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">
                  Built around how {hub.name} players book turfs
                </h2>
              </div>
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary">
                <MapPin className="size-3.5" aria-hidden />
                {hub.region} India
              </span>
            </div>

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <div className="rounded-2xl border border-border bg-secondary/45 p-5">
                <p className="text-xs font-bold uppercase tracking-[0.1em] text-muted-foreground">
                  Micro-markets served across {hub.name}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {hub.microMarkets.map((market) => (
                    <span
                      key={market}
                      className="rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold text-foreground"
                    >
                      {market}
                    </span>
                  ))}
                </div>

                <p className="mt-5 text-xs font-bold uppercase tracking-[0.1em] text-muted-foreground">
                  Top turf sports in {hub.name}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {hub.topSports.map((sport) => (
                    <span
                      key={sport}
                      className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary"
                    >
                      {sport}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-border bg-secondary/45 p-5">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.1em] text-muted-foreground">
                    Typical {hub.name} hourly slot ranges (indicative market band)
                  </p>
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-border bg-card p-4">
                      <p className="text-[11px] font-semibold text-muted-foreground">
                        Typical daytime range
                      </p>
                      <p className="mt-1 font-display text-lg font-bold text-foreground">
                        {hub.typicalDayRateInr}
                      </p>
                    </div>
                    <div className="rounded-xl border border-primary/25 bg-primary/10 p-4">
                      <p className="text-[11px] font-semibold text-primary">
                        Typical prime floodlight range
                      </p>
                      <p className="mt-1 font-display text-lg font-bold text-primary">
                        {hub.typicalPrimeRateInr}
                      </p>
                    </div>
                  </div>
                </div>
                <p className="mt-4 text-[11px] leading-5 text-muted-foreground">
                  Indicative market ranges only; you set and update your own weekday, weekend, and floodlight prices inside BookTurfly anytime.
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-2xl border border-primary/20 bg-primary/[0.07] p-5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-primary">
                <Sparkles className="size-4 shrink-0" aria-hidden />
                Local peak demand insight
              </div>
              <p className="mt-2 text-sm leading-7 text-foreground">{hub.peakWindowNote}</p>
            </div>
          </div>
        </section>

        {/* 0% Commission Savings Comparison Block */}
        <section className="border-y border-border bg-card py-12 sm:py-16">
          <div className="container-wide max-w-5xl">
            <div className="max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                0% commission savings math
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">
                {hub.name} 100-slot commission math
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{savings.summary}</p>
            </div>

            <div className="mt-7 grid gap-4 md:grid-cols-3">
              <div className="rounded-3xl border border-border bg-secondary/45 p-6">
                <p className="text-xs font-bold uppercase tracking-[0.1em] text-muted-foreground">
                  Commission apps ({savings.commissionLowPercent}% - {savings.commissionHighPercent}%)
                </p>
                <p className="mt-3 font-display text-2xl font-bold text-foreground sm:text-3xl">
                  {formatInr(savings.monthlyCommissionLowInr)} -{' '}
                  {formatInr(savings.monthlyCommissionHighInr)}
                </p>
                <p className="mt-1 text-xs font-medium text-muted-foreground">
                  lost per month at {savings.monthlySlots} slots ({formatInr(savings.assumedAvgSlotInr)} avg)
                </p>
                <p className="mt-4 border-t border-border pt-3 text-xs leading-5 text-muted-foreground">
                  Annual commission drain: {formatInr(savings.monthlyCommissionLowInr * 12)} to{' '}
                  {formatInr(savings.monthlyCommissionHighInr * 12)}/year, including repeat teams you already know.
                </p>
              </div>

              <div className="rounded-3xl border border-primary/30 bg-primary/10 p-6">
                <p className="text-xs font-bold uppercase tracking-[0.1em] text-primary">
                  BookTurfly flat subscription
                </p>
                <p className="mt-3 font-display text-2xl font-bold text-primary sm:text-3xl">
                  {formatInr(SITE_CONFIG.pricePerMonth)}/month
                </p>
                <p className="mt-1 text-xs font-semibold text-primary">
                  or {formatInr(SITE_CONFIG.annualPrice)}/year ({SITE_CONFIG.annualFreeMonths} months free, {formatInr(annualMonthlyEquivalent())}/mo)
                </p>
                <p className="mt-4 border-t border-primary/20 pt-3 text-xs leading-5 text-foreground">
                  Break-even in {hub.name}: just{' '}
                  <strong>{savings.breakEvenSlotsAt10Percent} bookings/month</strong> at 10% commission.
                </p>
              </div>

              <div className="rounded-3xl bg-[#0F172A] p-6 text-white">
                <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#4ADE80]">
                  Kept in your bank account
                </p>
                <p className="mt-3 font-display text-2xl font-bold sm:text-3xl">
                  {formatInr(savings.monthlySavingsLowInr)} -{' '}
                  {formatInr(savings.monthlySavingsHighInr)}/mo
                </p>
                <p className="mt-1 text-xs font-medium text-slate-300">
                  {formatInr(savings.annualSavingsLowInr)} to {formatInr(savings.annualSavingsHighInr)}/year saved (monthly billing)
                </p>
                <p className="mt-4 border-t border-white/15 pt-3 text-xs leading-5 text-slate-300">
                  Annual plan saves up to {formatInr(savings.annualPlanSavingsLowInr)}/year against a 10% marketplace cut.
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-secondary/45 px-5 py-4">
              <p className="text-xs leading-5 text-muted-foreground">
                Illustrative calculation for {savings.monthlySlots} monthly bookings averaging{' '}
                {formatInr(savings.assumedAvgSlotInr)} ({formatInr(savings.monthlyGrossInr)} monthly gross). Adjust slot counts and prices in our interactive calculator.
              </p>
              <Link
                href="/compare/commission-vs-flat-fee"
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-primary px-5 text-xs font-bold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Open commission calculator <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </div>
          </div>
        </section>

        {/* Direct UPI Settlement & Double-Booking Protection */}
        <section className="container-wide max-w-5xl py-12 sm:py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
              Payments &amp; slot reliability
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">
              Direct UPI payouts and 5-minute slot holds for {hub.name} arenas
            </h2>
          </div>

          <div className="mt-7 grid gap-5 md:grid-cols-3">
            <div className="rounded-3xl border border-border bg-card p-6">
              <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
                <Landmark className="size-5" aria-hidden />
              </span>
              <h3 className="mt-4 font-display text-lg font-bold text-foreground">
                Direct Razorpay bank payouts
              </h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Connect your own Razorpay merchant account for UPI, cards, and netbanking (0% BookTurfly commission; negotiated 0.8% + GST Razorpay partner rate (vs 2.0% + GST published standard)). Booking payments go straight to your bank, never an intermediary wallet.
              </p>
            </div>

            <div className="rounded-3xl border border-border bg-card p-6">
              <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
                <Clock3 className="size-5" aria-hidden />
              </span>
              <h3 className="mt-4 font-display text-lg font-bold text-foreground">
                5-minute Postgres holds
              </h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                When a player starts UPI checkout, Postgres locks that exact court and hour for 5 minutes. Online slots and caretaker walk-ins read one source of truth, eliminating double bookings.
              </p>
            </div>

            <div className="rounded-3xl border border-border bg-card p-6">
              <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
                <ShieldCheck className="size-5" aria-hidden />
              </span>
              <h3 className="mt-4 font-display text-lg font-bold text-foreground">
                Automatic Pay-at-Venue fallback
              </h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Need to launch before gateway KYC finishes or keep cash-friendly daytime play open? Pay at Venue works out of the box and logs cleanly inside your caretaker closing register.
              </p>
            </div>
          </div>
        </section>

        {/* 3-Step Same-Day 2-3 Hr Launch Checklist */}
        <section className="border-y border-border bg-card py-12 sm:py-16">
          <div className="container-wide max-w-5xl">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                same-day 2-3 hour launch checklist
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">
                How {hub.name} turf owners go live in 3 steps
              </h2>
            </div>

            <ol className="mt-7 grid gap-5 md:grid-cols-3">
              {hub.launchSteps.map((step, index) => (
                <li
                  key={step.title}
                  className="flex flex-col rounded-3xl border border-border bg-background p-6"
                >
                  <span className="inline-flex size-10 items-center justify-center rounded-full bg-primary font-display text-sm font-bold text-primary-foreground">
                    0{index + 1}
                  </span>
                  <h3 className="mt-4 font-display text-lg font-bold leading-snug text-foreground">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.detail}</p>
                </li>
              ))}
            </ol>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href={signupHref}
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Launch your {hub.name} turf website <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href="/how-it-works"
                className="inline-flex min-h-12 items-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-semibold text-foreground transition-colors hover:border-primary/40"
              >
                See how player checkout works
              </Link>
            </div>
          </div>
        </section>

        {/* City FAQs Accordion */}
        <section className="container-wide max-w-4xl py-12 sm:py-16" aria-labelledby="city-faq-heading">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
            {hub.name} turf owner FAQ
          </p>
          <h2
            id="city-faq-heading"
            className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl"
          >
            Common questions from {hub.name} turf owners
          </h2>

          <div className="mt-6 divide-y divide-border rounded-3xl border border-border bg-card px-5 sm:px-7">
            {hub.faqs.map((faq, idx) => (
              <details key={faq.question} className="group py-4" open={idx === 0}>
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-left text-sm font-bold text-foreground sm:text-base [&::-webkit-details-marker]:hidden">
                  <span>{faq.question}</span>
                  <ChevronDown
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                    aria-hidden
                  />
                </summary>
                <p className="pb-1 pt-2 text-sm leading-7 text-muted-foreground">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Helpful Guides & Free Tools + Nearby Indian Cities */}
        <section className="border-t border-border bg-card py-12 sm:py-16">
          <div className="container-wide max-w-5xl">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                Guides &amp; free owner tools
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">
                Resources to grow direct bookings in {hub.name}
              </h2>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {OWNER_GUIDES_AND_TOOLS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group flex flex-col rounded-2xl border border-border bg-secondary/45 p-5 transition-colors hover:border-primary/45"
                >
                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.1em] text-primary">
                    <item.icon className="size-3.5" aria-hidden />
                    {item.tag}
                  </div>
                  <h3 className="mt-2 font-display text-base font-bold text-foreground group-hover:text-primary">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-5 text-muted-foreground">{item.summary}</p>
                  <span className="mt-auto inline-flex min-h-11 items-center gap-1 pt-3 text-xs font-bold text-primary">
                    Read / Open <ArrowRight className="size-3.5" aria-hidden />
                  </span>
                </Link>
              ))}
            </div>

            {/* Nearby Indian Cities */}
            <div className="mt-12 border-t border-border pt-10">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                    Nearby turf markets
                  </p>
                  <h2 className="mt-1 font-display text-xl font-bold tracking-[-0.02em] text-foreground sm:text-2xl">
                    Turf software near {hub.name}
                  </h2>
                </div>
                <Link
                  href="/turf-booking-software"
                  className="inline-flex min-h-11 items-center gap-1.5 text-xs font-bold text-primary hover:underline"
                >
                  <ArrowLeft className="size-3.5" aria-hidden /> All 24 Indian cities
                </Link>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {nearbyCities.map((nearby) => (
                  <Link
                    key={nearby.slug}
                    href={`/turf-booking-software/${nearby.slug}`}
                    className="group flex flex-col rounded-2xl border border-border bg-background p-4 transition-colors hover:border-primary/45 hover:bg-card"
                  >
                    <p className="font-display text-base font-bold text-foreground group-hover:text-primary">
                      {nearby.name}
                    </p>
                    <p className="text-[11px] font-medium text-muted-foreground">{nearby.state}</p>
                    <p className="mt-2.5 text-xs text-muted-foreground">
                      Prime range:{' '}
                      <strong className="font-semibold text-foreground">
                        {nearby.typicalPrimeRateInr}
                      </strong>
                    </p>
                    <span className="mt-auto inline-flex min-h-11 items-center gap-1 pt-2 text-xs font-bold text-primary">
                      View guide <ArrowRight className="size-3.5" aria-hidden />
                    </span>
                  </Link>
                ))}
              </div>
            </div>

            {/* Bottom Stadium Navy CTA */}
            <div className="mt-12 rounded-3xl bg-[#0F172A] p-7 text-white sm:p-10">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                <div className="max-w-2xl">
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-[#4ADE80]">
                    <IndianRupee className="size-3.5" aria-hidden />
                    {formatInr(SITE_CONFIG.pricePerMonth)}/month flat / 0% booking commission
                  </p>
                  <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-white sm:text-3xl">
                    Ready to launch your {hub.name} turf booking website?
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-slate-300">
                    Create unlimited free venue drafts, set up weekday and floodlight pricing, and start taking direct UPI or Pay-at-Venue bookings in 2-3 hours.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Link
                    href={signupHref}
                    className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90"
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

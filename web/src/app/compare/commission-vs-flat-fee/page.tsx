import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Check, ChevronDown, Minus } from 'lucide-react';
import { PublicFooter, PublicNavbar } from '@/components/common/Chrome';
import { CommissionCalculator } from '@/components/marketing/CommissionCalculator';
import { getGuardContext } from '@/lib/auth/guards';
import { resolveAppUrl } from '@/lib/app-url';
import {
  breadcrumbJsonLd,
  buildFaqJsonLd,
  buildSoftwareApplicationJsonLd,
} from '@/lib/seo';
import { BRAND_CONFIG } from '@/config/brand';
import { formatInr, SITE_CONFIG } from '@/lib/site-config';

export const metadata: Metadata = {
  title: 'Commission Apps vs Flat-Fee Turf Software',
  description:
    'Compare 10% aggregator commissions against BookTurfly 0%-commission flat booking software. Calculate break-even bookings for your turf.',
  alternates: { canonical: '/compare/commission-vs-flat-fee' },
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    url: '/compare/commission-vs-flat-fee',
    title: 'Commission Apps vs Flat-Fee Turf Software | BookTurfly',
    description:
      'Compare 10% aggregator commissions against BookTurfly 0%-commission flat booking software. Calculate break-even bookings for your turf.',
    images: [
      {
        url: '/opengraph-image',
        width: 1200,
        height: 630,
        alt: 'Commission Apps vs Flat-Fee Turf Software | BookTurfly',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Commission Apps vs Flat-Fee Turf Software | BookTurfly',
    description:
      'Compare 10% aggregator commissions against BookTurfly 0%-commission flat booking software.',
    images: ['/opengraph-image'],
  },
};

const COMPARISON_ROWS = [
  {
    feature: 'Booking fee per slot',
    commission: '8% to 15% of every booking, including repeat teams',
    flatFee: '0% booking commission on every slot',
  },
  {
    feature: 'Monthly cost at 100 slots (₹1,000 avg)',
    commission: '₹10,000/month (at 10% commission)',
    flatFee: BRAND_CONFIG.showPublicPricing
      ? `${formatInr(SITE_CONFIG.pricePerMonth)}/month flat (${formatInr(Math.round(SITE_CONFIG.annualPrice / 12))}/month annual)`
      : 'Fixed flat monthly plan discussed on onboarding (0% commission)',
  },
  {
    feature: 'Break-even volume',
    commission: 'Keeps rising with every extra slot you sell',
    flatFee: '15 bookings/month at ₹1,000 average and 10% rate',
  },
  {
    feature: 'Who receives the UPI money',
    commission: 'Marketplace collects first and settles on a payout cycle',
    flatFee: 'Direct bank settlement (T+1 / Instant) via your connected Razorpay merchant account',
  },
  {
    feature: 'Your website & custom domain',
    commission: 'Shared listing page next to rival turfs in your area',
    flatFee: 'Branded yourname.bookturfly.in or your own domain like book.yourturf.in',
  },
  {
    feature: 'Double-booking protection',
    commission: 'Separate from your walk-in register unless manually synced',
    flatFee: '5-minute UPI slot holds + one live calendar for online and walk-ins',
  },
  {
    feature: 'Customer list ownership',
    commission: 'Marketplace owns the player relationship',
    flatFee: 'You own your customer phone numbers, booking sources, and CSV exports',
  },
];

const COMPARE_FAQS = [
  {
    question: 'Do I have to leave sports marketplaces to use BookTurfly?',
    answer:
      'No. Many turf owners keep marketplaces for unsold weekday off-peak hours while routing their Google Business Profile button, Instagram bio, and WhatsApp repeat groups through BookTurfly at 0% commission.',
  },
  {
    question: 'How is the 15-booking break-even calculated?',
    answer:
      'At an average slot price of ₹1,000 and a 10% marketplace commission, each booking costs ₹100 in commission. Fifteen bookings equals ₹1,500, which covers a typical flat 0%-commission subscription. Every booking after that saves ₹100 directly.',
  },
  {
    question: 'Are UPI or payment gateway fees included in the flat subscription?',
    answer:
      'BookTurfly takes 0% booking commission on every slot. Online UPI and card payments processed through your connected Razorpay merchant account carry custom partner rates discussed during onboarding (0% BookTurfly markup), settling directly to your bank on T+1 or instant settlement. Direct Manual UPI and Pay-at-Venue bookings carry zero gateway fee.',
  },
];

export default async function CommissionVsFlatFeePage() {
  const ctx = await getGuardContext();
  const appUrl = resolveAppUrl();
  const breadcrumbs = breadcrumbJsonLd('/compare/commission-vs-flat-fee', appUrl);
  const softwareJsonLd = buildSoftwareApplicationJsonLd(appUrl);
  const faqJsonLd = buildFaqJsonLd(COMPARE_FAQS);

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground">
      <PublicNavbar user={ctx.user} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs).replace(/</g, '\\u003c') }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareJsonLd).replace(/</g, '\\u003c') }}
      />
      {faqJsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, '\\u003c') }}
        />
      ) : null}

      <main id="main-content" className="flex-1">
        <section className="border-b border-border bg-background py-14 sm:py-20">
          <div className="container-wide max-w-4xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
              Pricing comparison
            </p>
            <h1 className="mt-3 font-display text-4xl font-bold leading-[1.05] tracking-[-0.03em] text-foreground sm:text-5xl">
              Commission apps vs a flat-fee{' '}
              <span className="font-serif font-normal italic text-primary">booking website.</span>
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
              Marketplaces take 8% to 15% on every slot, even when your own regular Friday-night captains rebook.{' '}
              {BRAND_CONFIG.showPublicPricing
                ? `BookTurfly gives you a branded booking site, live calendar, and direct UPI payouts for a flat ${formatInr(SITE_CONFIG.pricePerMonth)}/month.`
                : 'BookTurfly gives you a branded booking site, live calendar, and direct UPI payouts with 0% booking commission and a custom flat plan discussed during onboarding.'}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/owner/signup"
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Start at 0% commission <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href="/#live-preview"
                className="inline-flex min-h-12 items-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-semibold text-foreground transition-colors hover:border-primary/40"
              >
                Preview your turf site
              </Link>
            </div>
          </div>
        </section>

        <section className="container-wide max-w-5xl py-12 sm:py-16">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">
              Calculate your 15-booking break-even point
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Adjust your monthly bookings, average slot price, and current commission rate to see what stays in your bank account.
            </p>
          </div>
          <div className="mt-6">
            <CommissionCalculator />
          </div>
        </section>

        <section className="border-y border-border bg-card py-12 sm:py-16">
          <div className="container-wide max-w-5xl">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">
                Side-by-side comparison for Indian turf owners
              </h2>
            </div>

            {/* Mobile stacked cards for clean phone reading */}
            <div className="mt-6 grid gap-3 md:hidden">
              {COMPARISON_ROWS.map((row) => (
                <div key={row.feature} className="rounded-2xl border border-border bg-secondary/45 p-4">
                  <p className="text-sm font-bold text-foreground">{row.feature}</p>
                  <div className="mt-3 space-y-2.5 text-xs leading-5">
                    <div className="flex items-start gap-2 text-muted-foreground">
                      <Minus className="mt-0.5 size-3.5 shrink-0 text-muted-foreground/70" aria-hidden />
                      <span>
                        <strong className="font-semibold text-foreground">Commission apps:</strong> {row.commission}
                      </span>
                    </div>
                    <div className="flex items-start gap-2 rounded-xl bg-primary/10 p-2.5 font-medium text-foreground">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                      <span>
                        <strong className="font-bold text-primary">BookTurfly:</strong> {row.flatFee}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="mt-7 hidden overflow-hidden rounded-3xl border border-border bg-card md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-secondary/50">
                    <th className="p-4 text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">
                      What matters
                    </th>
                    <th className="p-4 text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">
                      Commission marketplaces
                    </th>
                    <th className="p-4 text-xs font-bold uppercase tracking-[0.08em] text-primary">
                      BookTurfly (Flat fee)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.feature}>
                      <th scope="row" className="p-4 font-semibold text-foreground">
                        {row.feature}
                      </th>
                      <td className="p-4 text-muted-foreground">
                        <span className="inline-flex items-start gap-2">
                          <Minus className="mt-1 size-3.5 shrink-0 text-muted-foreground/70" aria-hidden />
                          <span>{row.commission}</span>
                        </span>
                      </td>
                      <td className="bg-primary/[0.06] p-4 font-medium text-foreground">
                        <span className="inline-flex items-start gap-2">
                          <Check className="mt-1 size-4 shrink-0 text-primary" aria-hidden />
                          <span>{row.flatFee}</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="container-wide max-w-5xl py-12 sm:py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
              Platform breakdowns
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">
              Compare BookTurfly against specific booking platforms
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Playo and Hudle venue partner terms vary by city, sport, and negotiation. Explore our side-by-side breakdowns and cost calculators below.
            </p>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                href: '/vs/playo',
                tag: 'Comparison',
                title: 'BookTurfly vs Playo',
                summary: '0% commission direct site vs marketplace discovery, plus a 30-day hybrid guide.',
              },
              {
                href: '/playo-pricing',
                tag: 'Pricing guide',
                title: 'Playo pricing for turfs',
                summary: 'Model your negotiated Playo partner rate against 0%-commission flat.',
              },
              {
                href: '/vs/hudle',
                tag: 'Comparison',
                title: 'BookTurfly vs Hudle',
                summary: 'Side-by-side comparison of direct UPI payouts, custom domains, and slot holds.',
              },
              {
                href: '/hudle-pricing',
                tag: 'Pricing guide',
                title: 'Hudle pricing for turfs',
                summary: 'Interactive break-even math for negotiated Hudle venue fees vs flat software.',
              },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group flex flex-col rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary/45"
              >
                <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-primary">
                  {item.tag}
                </span>
                <h3 className="mt-2 font-display text-base font-bold text-foreground group-hover:text-primary">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs leading-5 text-muted-foreground">{item.summary}</p>
                <span className="mt-auto inline-flex min-h-11 items-center gap-1 pt-3 text-xs font-bold text-primary">
                  View breakdown <ArrowRight className="size-3.5" aria-hidden />
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="container-wide max-w-4xl pb-12 sm:pb-16">
          <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">
            Common questions about switching to a flat fee
          </h2>
          <div className="mt-6 divide-y divide-border rounded-3xl border border-border bg-card px-5 sm:px-7">
            {COMPARE_FAQS.map((faq, idx) => (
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

          <div className="mt-10 rounded-3xl bg-[#0F172A] p-7 text-white sm:p-9">
            <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-white sm:text-3xl">
              Keep 100% of your repeat team bookings.
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">
              {BRAND_CONFIG.showPublicPricing
                ? `Start free with your venue draft and go live on your own link in 2-3 hours at ${formatInr(SITE_CONFIG.pricePerMonth)}/month.`
                : 'Start free with your venue draft and go live on your own link in 2-3 hours with 0% booking commission.'}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/owner/signup"
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Get my turf online <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href="/tools/whatsapp-slot-generator"
                className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/25 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              >
                Try free WhatsApp tool
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}

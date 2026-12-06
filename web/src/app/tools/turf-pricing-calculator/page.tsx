import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicFooter, PublicNavbar } from '@/components/common/Chrome';
import { getGuardContext } from '@/lib/auth/guards';
import { Reveal } from '@/components/ui/Reveal';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/Button';
import { ArrowRight, Calculator, CheckCircle2, Info, QrCode, ShieldCheck } from 'lucide-react';
import { breadcrumbJsonLd } from '@/lib/seo';
import PricingCalculator from './PricingCalculator';

const TITLE = 'Turf pricing & break-even calculator';
const DESCRIPTION =
  'Estimate monthly gross potential, revenue at your own target occupancy and the occupancy needed to cover running costs. Free arithmetic tool for turf owners in India  -  no signup, no invented benchmarks.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    'turf pricing calculator',
    'turf break-even calculator',
    'turf revenue calculator India',
    'football turf business calculator',
    'turf occupancy calculator',
  ],
  alternates: { canonical: '/tools/turf-pricing-calculator' },
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    siteName: 'BookTurfly',
    title: TITLE,
    description: DESCRIPTION,
    url: '/tools/turf-pricing-calculator',
    images: [{ url: '/brand/turfly-og.png', width: 1200, height: 630, alt: 'BookTurfly' }],
  },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION, images: ['/brand/turfly-og.png'] },
};

const FAQS = [
  {
    question: 'Is this BookTurfly’s recommended turf pricing?',
    answer:
      'No. The calculator does not contain a recommended rate or a market average. It performs arithmetic on the courts, hours, days, price and occupancy you enter.',
  },
  {
    question: 'Does it use BookTurfly booking data or local market statistics?',
    answer:
      'No. It does not read live bookings or any BookTurfly data. Your inputs are the only source of numbers, and nothing is sent to a server.',
  },
  {
    question: 'How is the realistic revenue figure calculated?',
    answer:
      'Gross potential is courts × open hours per day × open days × price per hour. Revenue at your target is that gross potential multiplied by the occupancy percentage you choose.',
  },
  {
    question: 'What does break-even mean here?',
    answer:
      'Break-even hours are your monthly running costs divided by your hourly price. Break-even occupancy compares those hours with the total court-hours you make available. It excludes GST, payment-gateway fees, discounts and per-booking costs unless you add them to running costs.',
  },
  {
    question: 'Is my data saved?',
    answer:
      'No. The calculation runs in your browser and is not submitted or stored by BookTurfly.',
  },
];

const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebApplication',
      name: TITLE,
      url: `${appUrl}/tools/turf-pricing-calculator`,
      description: DESCRIPTION,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Any',
      browserRequirements: 'Requires JavaScript for live calculations',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
      featureList: [
        'Monthly gross potential from courts, open hours, open days and hourly price',
        'Revenue at the occupancy target you enter',
        'Break-even occupancy from optional monthly running costs',
      ],
    },
    {
      '@type': 'FAQPage',
      mainEntity: FAQS.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: { '@type': 'Answer', text: faq.answer },
      })),
    },
  ],
};

export default async function TurfPricingCalculatorPage() {
  const ctx = await getGuardContext();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd('/tools/turf-pricing-calculator')).replace(/</g, '\\u003c') }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <PublicNavbar user={ctx.user} />
      <main className="flex-1">
        <section className="border-b border-border bg-card/40">
          <div className="container-wide py-12 lg:py-16">
            <Reveal>
              <Badge variant="secondary">Free owner tool</Badge>
              <h1 className="mt-4 max-w-3xl font-display text-3xl font-bold leading-[1.06] tracking-tight text-foreground sm:text-5xl">
                What could your turf earn  -  on your numbers?
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                Estimate monthly gross potential, revenue at your own target occupancy and the occupancy
                needed to cover running costs. Change any field and the result updates. Nothing is saved,
                and no BookTurfly benchmark is applied.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-semibold text-muted-foreground">
                <span className="inline-flex items-center gap-1.5"><Calculator className="size-3.5 text-primary" /> Arithmetic, not a forecast</span>
                <span className="inline-flex items-center gap-1.5"><ShieldCheck className="size-3.5 text-primary" /> No signup</span>
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="size-3.5 text-primary" /> Runs in your browser</span>
              </div>
            </Reveal>
          </div>
        </section>

        <section className="container-wide py-10 sm:py-12 space-y-6">
          <PricingCalculator />
          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#14533C]/25 bg-[#14533C] p-5 text-white sm:flex-row sm:items-center sm:p-6">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B7DFCB]">
                0% BookTurfly Commission · Direct Bank Settlement
              </p>
              <p className="mt-1 font-display text-lg font-semibold leading-snug text-white sm:text-xl">
                Want these slot rates live with automated UPI slot booking? Launch your turf in 48 hours.
              </p>
            </div>
            <Link
              href="/owner/signup"
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 text-xs font-bold text-[#122019] transition-colors hover:bg-[#F7F5F0]"
            >
              Launch my turf <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </section>

        <section className="border-y border-border bg-card/40">
          <div className="container-wide grid gap-8 py-12 lg:grid-cols-[1fr_1.2fr] lg:gap-12">
            <Reveal>
              <Badge variant="secondary">Assumptions</Badge>
              <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-foreground">What the maths includes</h2>
              <div className="mt-4 space-y-3 text-xs leading-relaxed text-muted-foreground">
                <p><strong className="text-foreground">Available court-hours</strong> = courts × open hours per day × open days per month.</p>
                <p><strong className="text-foreground">Gross potential</strong> = available court-hours × your price per hour.</p>
                <p><strong className="text-foreground">Revenue at your target</strong> = gross potential × the occupancy percentage you enter.</p>
                <p><strong className="text-foreground">Break-even</strong> = monthly running costs ÷ price per hour, then compared with available court-hours.</p>
              </div>
            </Reveal>
            <Reveal delay={1}>
              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.06] p-5">
                <div className="flex items-center gap-2">
                  <Info className="size-4 text-amber-700 dark:text-amber-400" />
                  <h2 className="font-display text-sm font-bold text-foreground">What it leaves out</h2>
                </div>
                <ul className="mt-3 space-y-2 text-xs leading-relaxed text-muted-foreground">
                  <li>GST, payment-gateway fees and discounts.</li>
                  <li>Variable costs per booking, such as cleaning, floodlights or extra staff.</li>
                  <li>Rain, maintenance closures, seasonality and holidays.</li>
                  <li>Demand. Occupancy is an input you set, not a prediction from BookTurfly.</li>
                </ul>
                <p className="mt-4 text-[11px] font-semibold leading-relaxed text-foreground">
                  Use the result to test scenarios, then check it against your own booking history and accountant.
                </p>
              </div>
            </Reveal>
          </div>
        </section>

        <section className="container-wide py-12">
          <Reveal className="mx-auto max-w-2xl text-center">
            <Badge variant="secondary">Questions</Badge>
            <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-foreground">Straight answers</h2>
          </Reveal>
          <div className="mx-auto mt-6 max-w-3xl space-y-2">
            {FAQS.map((faq) => (
              <details key={faq.question} className="group rounded-2xl border border-border bg-card px-4 py-3 open:shadow-sm">
                <summary className="cursor-pointer list-none pr-6 font-display text-sm font-bold text-foreground marker:hidden">
                  {faq.question}
                </summary>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="container-wide pb-16">
          <Reveal>
            <div className="flex flex-col items-start justify-between gap-5 rounded-3xl border border-border bg-card p-7 sm:flex-row sm:items-center sm:p-9">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">Turn the numbers into a booking page.</h2>
                <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-muted-foreground">
                  BookTurfly gives your venue a public page, one collision-free calendar and pricing rules you control.
                  Plans are loaded from the database and shown on the owner page.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <ButtonLink href="/owner/signup" variant="premium" size="lg">Launch your turf in 48 hours <ArrowRight /></ButtonLink>
                <Link href="/tools/review-qr" className="inline-flex h-12 items-center gap-2 rounded-2xl border border-border px-5 text-[13px] font-bold text-foreground transition-colors hover:border-primary/50 hover:text-primary">
                  <QrCode className="size-4" /> Review QR tool
                </Link>
              </div>
            </div>
          </Reveal>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}

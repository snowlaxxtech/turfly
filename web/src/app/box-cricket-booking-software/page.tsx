import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Check, Clock, CloudRain, ShieldCheck, Smartphone, Wallet } from 'lucide-react';
import { PublicFooter, PublicNavbar } from '@/components/common/Chrome';
import { CommissionCalculator } from '@/components/marketing/CommissionCalculator';
import { WeeklySlotGrid } from '@/components/owner/WeeklySlotGrid';
import { TimeBlockPriceGrid } from '@/components/owner/TimeBlockPriceGrid';
import { breadcrumbJsonLd, SITE_NAME } from '@/lib/seo';
import { BRAND_CONFIG } from '@/config/brand';
import { SITE_CONFIG, formatInr } from '@/lib/site-config';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Box Cricket Booking Software (0% Commission)',
  description:
    'Box cricket turf software for India: late-night 2 AM slots, 5-min UPI holds, 35% advance, combined cages & cash desk with 0% commission.',
  keywords: [
    'box cricket booking software India',
    'box cricket turf website',
    'night box cricket slot booking app',
    'zero commission box cricket software',
    'box cricket tournament and slot manager',
  ],
  alternates: { canonical: '/box-cricket-booking-software' },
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
    url: '/box-cricket-booking-software',
    title: `Box Cricket Booking Software (0% Commission) | ${SITE_NAME}`,
    description:
      'Box cricket turf software for India: late-night 2 AM slots, 5-min UPI holds, 35% advance & cash tracking.',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'BookTurfly Box Cricket Booking Software' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `Box Cricket Booking Software (0% Commission) | ${SITE_NAME}`,
    description:
      'Box cricket turf software with 2 AM night-slot pricing, 5-min UPI holds, and caretaker cash handovers.',
    images: ['/opengraph-image'],
  },
};

const BOX_CRICKET_FEATURES = [
  {
    icon: Clock,
    title: 'Cross-midnight 11 PM to 2 AM scheduling',
    body: 'Box cricket peaks after dinner. BookTurfly treats 6 AM to 2 AM as one operating business day so late-night matches never split cash reports across two dates.',
  },
  {
    icon: ShieldCheck,
    title: '5-minute active UPI holds & 35% advance',
    body: 'Eliminate Friday-night verbal no-shows. Captains lock slots for 5 minutes and pay a 35% advance via GPay, PhonePe, or Paytm straight into your bank account.',
  },
  {
    icon: Wallet,
    title: 'Gate cash control & locked balance UPI QR',
    body: 'At check-in, your caretaker scans the player QR and displays an amount-locked UPI QR for the exact remaining 65% balance, paired with nightly shift cash handovers.',
  },
  {
    icon: CloudRain,
    title: '1-tap Monsoon Rain Credits',
    body: 'When rain hits an open cage, pause wet hours in one tap and issue 14-day reschedule credits automatically without bleeding cash refunds.',
  },
  {
    icon: Smartphone,
    title: 'Viral WhatsApp Squad IN/OUT Pass',
    body: 'Every confirmed captain shares a structured match pass with per-player ₹ split and IN/OUT RSVP right into their WhatsApp cricket group.',
  },
  {
    icon: Check,
    title: 'Combined cage locking (Box A + Box B)',
    body: 'Running two small box cricket cages that merge into one large turf? Smart combined-pitch locking automatically blocks overlapping slots.',
  },
];

const FAQS = [
  {
    question: 'How does BookTurfly handle late-night box cricket slots from 11 PM to 2 AM?',
    answer:
      'You configure cross-midnight operating hours (for example 6 AM to 2 AM) and set a custom late-night rate band in your Price Grid. Our 2 AM business-day cutoff keeps that entire night shift inside a single cash closing report.',
  },
  {
    question: 'What does BookTurfly cost for a box cricket turf?',
    answer: BRAND_CONFIG.showPublicPricing
      ? `Single Venue (1 venue, 1-3 courts) is ${formatInr(SITE_CONFIG.pricePerMonth)}/month (${formatInr(SITE_CONFIG.annualPrice)}/year, 2 months free) with 0% booking commission. Multi-court arenas with 4-9 courts are ₹2,499/month, and 10+ courts add ₹500/court above 9 (capped at ₹9,999/month).`
      : 'BookTurfly charges 0% booking commission on every online UPI or Pay-at-Venue slot, with custom flat monthly or annual software plans tailored to your court count during onboarding.',
  },
  {
    question: 'Can players pay a 35% advance online and the rest at the gate?',
    answer:
      'Yes. Connect Razorpay OAuth in 2 minutes (0% BookTurfly commission; custom partner rates discussed during onboarding) or your Manual UPI ID to collect a 35% online advance, then collect the remaining 65% via amount-locked UPI QR or logged desk cash at arrival.',
  },
];

export default function BoxCricketBookingSoftwarePage() {
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQS.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd('/box-cricket-booking-software')).replace(/</g, '\\u003c'),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqSchema).replace(/</g, '\\u003c'),
        }}
      />
      <PublicNavbar user={null} />

      <main id="main-content" className="flex-1">
        <section className="border-b border-border bg-background py-12 sm:py-16 lg:py-20">
          <div className="container-wide max-w-4xl">
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-primary">
              Built for Indian Box Cricket Arenas
            </p>
            <h1 className="mt-3 font-display text-4xl font-semibold leading-[1.05] tracking-[-0.035em] text-foreground sm:text-5xl">
              Box cricket booking software{' '}
              <span className="mt-1.5 block font-serif font-normal italic text-primary">
                for night floodlights.
              </span>
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
              Give your box cricket turf its own mobile booking website with 11 PM to 2 AM night
              slots, 5-minute UPI holds, 35% online advance, walk-in caretaker tracking, and free
              tournament bracket tools for a flat {formatInr(SITE_CONFIG.pricePerMonth)}/month.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/owner/signup"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                Launch your box cricket site <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href="/tools/tournament-bracket"
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-border bg-card px-5 text-sm font-semibold text-foreground hover:bg-secondary"
              >
                Free Tournament Bracket Tool
              </Link>
            </div>
          </div>
        </section>

        <section className="border-b border-border bg-card py-14 sm:py-20">
          <div className="container-wide grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {BOX_CRICKET_FEATURES.map((item) => {
              const Icon = item.icon;
              return (
                <article key={item.title} className="rounded-2xl border border-border bg-background p-5">
                  <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <h2 className="mt-3.5 font-display text-lg font-semibold text-foreground">{item.title}</h2>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.body}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section className="border-b border-border bg-[#070b08] py-16 text-white sm:py-20">
          <div className="container-wide grid gap-8 lg:grid-cols-2">
            <WeeklySlotGrid title="This week · Box Cricket Cage 1" interactiveDemo />
            <TimeBlockPriceGrid title="Price grid · Box Cricket Cage 1" includeLateNight />
          </div>
        </section>

        <section className="border-b border-border bg-background py-14 sm:py-20">
          <div className="container-wide max-w-4xl">
            <h2 className="font-display text-2xl font-semibold text-foreground sm:text-3xl">
              Calculate your monthly box cricket commission savings
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Slide to your typical monthly bookings and hourly rate to see how much stays in your bank.
            </p>
            <div className="mt-6">
              <CommissionCalculator />
            </div>
          </div>
        </section>

        <section className="bg-card py-14 sm:py-20">
          <div className="container-wide max-w-3xl space-y-4">
            <h2 className="font-display text-2xl font-semibold text-foreground sm:text-3xl">
              Box cricket software questions
            </h2>
            {FAQS.map((faq) => (
              <div key={faq.question} className="rounded-2xl border border-border bg-background p-5">
                <h3 className="font-display text-base font-semibold text-foreground">{faq.question}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{faq.answer}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}

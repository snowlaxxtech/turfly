import Link from 'next/link';
import { ArrowRight, Check, MessageCircle, Phone } from 'lucide-react';
import { PublicNavbar, PublicFooter } from '@/components/common/Chrome';
import { WhatsAppActionButton } from '@/components/common/WhatsAppAction';
import { OwnerConsolePeek } from '@/components/home/OwnerConsolePeek';
import { HomePricingSavings } from '@/components/home/HomePricingSavings';
import { WeeklySlotGrid } from '@/components/owner/WeeklySlotGrid';
import { TimeBlockPriceGrid } from '@/components/owner/TimeBlockPriceGrid';
import { BRAND_CONFIG } from '@/config/brand';
import { getGuardContext } from '@/lib/auth/guards';
import {
  businessPhoneHref,
  formatInr,
  PRICING_TIERS,
  SITE_CONFIG,
  whatsappHref,
} from '@/lib/site-config';
import { breadcrumbJsonLd } from '@/lib/seo';

export const metadata = {
  title: { absolute: 'Run Your Turf on BookTurfly — 0% Commission Booking OS' },
  description:
    'Launch a branded booking website, manage courts, pricing, staff and direct UPI payments. Zero booking commission.',
  alternates: { canonical: '/for-owners' },
  openGraph: {
    title: 'Run your turf on BookTurfly',
    description:
      'Launch a branded booking website, manage courts, pricing, staff and direct UPI payments.',
    url: '/for-owners',
    images: [{ url: '/brand/turfly-og.png', width: 1200, height: 630, alt: 'BookTurfly' }],
  },
  twitter: { card: 'summary_large_image', images: ['/brand/turfly-og.png'] },
  robots: { index: true, follow: true },
};

const CAPABILITIES = [
  {
    title: 'A branded website on your own domain',
    body: 'Start on yourname.bookturfly.in or connect book.yourturf.in anytime. Photos, sports, courts, hours and policies stay synced from one place.',
  },
  {
    title: 'One collision-free schedule',
    body: 'Online slots, phone reservations, walk-ins and maintenance blocks share the same database rules so two teams can never double-book.',
  },
  {
    title: 'Server-side pricing rules',
    body: 'Set weekday, weekend, floodlight and special-date rates once. The price players see is computed on the server at checkout.',
  },
  {
    title: 'Direct Razorpay payouts or Pay at Venue',
    body: 'Connect your Razorpay account for UPI, card, and netbanking payouts straight to your bank (0% BookTurfly commission; custom partner rates discussed during onboarding), or start right away with Direct UPI ID / Pay at Venue.',
  },
  {
    title: 'Traffic channel tracking built in',
    body: 'See inside your bookings screen whether each team booked from Google Maps, Instagram, WhatsApp, or web search.',
  },
  {
    title: 'Staff roles and day closing',
    body: 'Give front-desk staff check-in and walk-in permissions while keeping pricing, cash reports and settings under owner control.',
  },
];

const GUARANTEES = [
  {
    title: 'Founding-venue price lock',
    body: `The first ${SITE_CONFIG.foundingSlots} venues keep their subscription rate as long as they stay subscribed.`,
  },
  {
    title: 'Setup included',
    body: 'We help configure your venue draft, courts, pricing and Google Business booking link with no separate setup fee.',
  },
  {
    title: 'Zero booking commission',
    body: 'BookTurfly charges a flat subscription per venue, never a percentage cut of each match.',
  },
  {
    title: 'Cancel before the next cycle',
    body: 'No lock-in. Export your customer list and booking history anytime.',
  },
];

export default async function ForOwnersPage() {
  const ctx = await getGuardContext();
  const waUrl = whatsappHref('Hi BookTurfly, I want to set up my turf website.');

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd('/for-owners')).replace(/</g, '\\u003c'),
        }}
      />
      <PublicNavbar user={ctx.user} />

      <main id="main-content" className="flex-1">
        {/* Hero */}
        <section className="border-b border-border bg-background">
          <div className="container-wide grid items-center gap-12 py-12 sm:py-16 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14 lg:py-20">
            <div>
              <h1 className="font-display text-4xl font-semibold leading-[1.04] tracking-[-0.035em] text-foreground sm:text-5xl">
                Fill your turf directly.
                <span className="mt-1.5 block font-serif font-normal italic text-primary">
                  Keep 100% of repeat bookings.
                </span>
              </h1>
              <p className="mt-5 max-w-lg text-base leading-7 text-muted-foreground">
                BookTurfly gives your turf its own mobile booking website, one collision-free
                calendar and direct UPI payments straight to your bank.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <Link
                  href="/owner/signup"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  Register your turf <ArrowRight className="size-4" aria-hidden />
                </Link>
                <Link
                  href="/demo-website"
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-border bg-card px-5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary"
                >
                  Try interactive demo
                </Link>
              </div>

              <p className="mt-6 text-xs font-medium text-muted-foreground sm:text-sm">
                <span className="font-semibold text-foreground tabular-nums">
                  {formatInr(SITE_CONFIG.pricePerMonth)}/month
                </span>{' '}
                or {formatInr(SITE_CONFIG.annualPrice)}/year · Setup included · No lock-in
              </p>
            </div>

            <div>
              <OwnerConsolePeek />
            </div>
          </div>
        </section>

        {/* Interactive Calendar & Dynamic Price Grid Showcases */}
        <section className="border-b border-border bg-[#070b08] py-16 text-white sm:py-24">
          <div className="container-wide space-y-20">
            <div className="grid items-center gap-10 lg:grid-cols-[1.08fr_0.92fr] lg:gap-14">
              <WeeklySlotGrid title="This week · Ground 1" interactiveDemo />
              <div>
                <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#c9f16c]">
                  Walk-ins count
                </p>
                <h2 className="mt-3 font-display text-3xl font-bold leading-[1.06] tracking-[-0.03em] text-white sm:text-5xl">
                  Gate, phone or app. One calendar.
                </h2>
                <p className="mt-4 max-w-lg text-base leading-7 text-white/70">
                  Most of your bookings never touch an app. Add a walk-in or phone hold in two taps
                  and the live calendar locks the slot just like an online UPI booking.
                </p>
                <ul className="mt-6 space-y-3 text-sm font-medium text-white/85">
                  {[
                    'Walk-ins and phone bookings carry zero commission',
                    'Block hours for maintenance, rain pause, or tournaments',
                    'Open, booked, held, and blocked slots tracked per ground',
                  ].map((line) => (
                    <li key={line} className="flex items-start gap-2.5">
                      <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-[#c9f16c]/15 text-[#c9f16c]">
                        <Check className="size-3.5" aria-hidden />
                      </span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid items-center gap-10 border-t border-white/10 pt-16 lg:grid-cols-[0.92fr_1.08fr] lg:gap-14">
              <div className="order-2 lg:order-1">
                <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#c9f16c]">
                  Pricing you control
                </p>
                <h2 className="mt-3 font-display text-3xl font-bold leading-[1.06] tracking-[-0.03em] text-white sm:text-5xl">
                  Charge more at 8 PM. Less at 3 PM.
                </h2>
                <p className="mt-4 max-w-lg text-base leading-7 text-white/70">
                  Set a price for every slot by day and time, including late-night 11 PM to 2 AM box
                  cricket hours, and change it whenever you like. BookTurfly never changes it for
                  you. Players see one price, fixed the moment they book.
                </p>
              </div>
              <div className="order-1 lg:order-2">
                <TimeBlockPriceGrid title="Price grid · Ground 1" />
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities */}
        <section className="border-b border-border bg-card py-16 sm:py-24">
          <div className="container-wide">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-semibold tracking-[-0.03em] text-foreground sm:text-4xl">
                A calm console, not a notebook and WhatsApp scramble.
              </h2>
              <p className="mt-3 text-base leading-7 text-muted-foreground">
                Every screen works cleanly on iPhone, Android and desktop so you can run your turf
                from the pitch or away from the counter.
              </p>
            </div>

            <div className="mt-12 grid gap-x-10 gap-y-8 border-t border-border pt-10 sm:grid-cols-2 lg:grid-cols-3">
              {CAPABILITIES.map((item) => (
                <div key={item.title}>
                  <h3 className="font-display text-lg font-semibold tracking-[-0.02em] text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Savings & Pricing */}
        <section id="pricing" className="scroll-mt-20 border-b border-border bg-background py-16 sm:py-24">
          <div className="container-wide">
            <HomePricingSavings />

            <div className="mt-12 grid gap-6 border-t border-border pt-10 sm:grid-cols-2 lg:grid-cols-4">
              {GUARANTEES.map((item) => (
                <div key={item.title}>
                  <h3 className="text-sm font-semibold text-foreground">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-6 text-muted-foreground">{item.body}</p>
                </div>
              ))}
            </div>

            {BRAND_CONFIG.showPublicPricing ? (
              <div className="mt-10 rounded-3xl border border-border bg-card p-6 sm:p-8">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                      Transparent multi-court pricing ladder
                    </p>
                    <h3 className="mt-1 font-display text-2xl font-bold tracking-[-0.02em] text-foreground">
                      Scales cleanly from 1 court to a multi-city arena chain
                    </h3>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    0% booking commission on every tier · Founding Tier-2/3 Annual Lock ₹11,988/yr (₹999/mo)
                  </p>
                </div>
                <div className="mt-6 grid gap-5 lg:grid-cols-3">
                  {PRICING_TIERS.map((tier) => (
                    <div
                      key={tier.id}
                      className={`flex flex-col rounded-2xl border p-5 ${
                        tier.highlight
                          ? 'border-primary/40 bg-primary/[0.06]'
                          : 'border-border bg-background'
                      }`}
                    >
                      <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-primary">
                        {tier.capacityLabel}
                      </p>
                      <p className="mt-1.5 font-display text-lg font-bold text-foreground">
                        {tier.name}
                      </p>
                      <p className="mt-2 font-display text-3xl font-bold tabular-nums text-foreground">
                        {tier.id === 'enterprise'
                          ? `${formatInr(tier.monthlyPriceInr)}/mo+`
                          : `${formatInr(tier.monthlyPriceInr)}/mo`}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {tier.id === 'enterprise'
                          ? '₹2,499 + ₹500 per court above 9 · capped at ₹9,999/mo'
                          : tier.annualPriceInr
                            ? `or ${formatInr(tier.annualPriceInr)}/year (2 months free)`
                            : tier.tagline}
                      </p>
                      <ul className="mt-4 space-y-2 border-t border-border pt-4">
                        {tier.features.map((f) => (
                          <li
                            key={f}
                            className="flex items-start gap-2 text-xs leading-5 text-muted-foreground"
                          >
                            <Check className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </section>

        {/* Closing */}
        <section className="bg-[#0F172A] py-14 text-white sm:py-16">
          <div className="container-wide flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <h2 className="font-display text-3xl font-semibold tracking-[-0.03em] text-white">
                Ready to put your turf online?
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                Create your venue draft in minutes or call the {SITE_CONFIG.founderName} directly if you
                want a quick walkthrough.
              </p>
            </div>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
              <Link
                href="/owner/signup"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                Register your turf <ArrowRight className="size-4" aria-hidden />
              </Link>
              {waUrl ? (
                <WhatsAppActionButton
                  href={waUrl}
                  location="for_owners_closing"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/25 px-5 text-sm font-semibold text-white hover:bg-white/10"
                >
                  <MessageCircle className="size-4" aria-hidden /> WhatsApp
                </WhatsAppActionButton>
              ) : null}
              <a
                href={businessPhoneHref()}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/25 px-5 text-sm font-semibold tabular-nums text-white hover:bg-white/10"
              >
                <Phone className="size-4" aria-hidden /> {SITE_CONFIG.businessPhoneDisplay}
              </a>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}

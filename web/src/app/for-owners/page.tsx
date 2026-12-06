import Link from 'next/link';
import { ArrowRight, Check, MessageCircle, Phone } from 'lucide-react';
import { PublicNavbar, PublicFooter } from '@/components/common/Chrome';
import { OwnerConsolePeek } from '@/components/home/OwnerConsolePeek';
import { HomePricingSavings } from '@/components/home/HomePricingSavings';
import { getGuardContext } from '@/lib/auth/guards';
import { getEnv } from '@/lib/env-init';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import {
  businessPhoneHref,
  formatInr,
  SITE_CONFIG,
  whatsappHref,
} from '@/lib/site-config';
import { breadcrumbJsonLd } from '@/lib/seo';

export const metadata = {
  title: 'Run your turf on BookTurfly',
  description:
    'Launch a branded booking website, manage courts, pricing, staff and direct UPI payments. Flat monthly fee, zero booking commission.',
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
    title: 'Direct Bank Settlement via Razorpay',
    body: 'Connect your Razorpay account for UPI, card, and netbanking payouts straight to your bank (0% BookTurfly commission; standard 0.8% Razorpay gateway fee), or start immediately with Pay at Venue.',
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

type DisplayPlan = {
  code: string;
  name: string;
  tagline: string;
  features: string[];
};

export default async function ForOwnersPage() {
  const ctx = await getGuardContext();
  const { supabaseConfigured } = getEnv();
  const waUrl = whatsappHref('Hi BookTurfly, I want to set up my turf website.');

  const plans: DisplayPlan[] = supabaseConfigured
    ? await (async () => {
        const supabase = await supabaseServerReadClient();
        const { data } = await supabase
          .from('subscription_plans')
          .select('code, name, monthly_price_paise, max_courts, features')
          .eq('is_public', true)
          .eq('is_active', true)
          .order('sort_order');
        return ((data as any[]) || []).map((p) => ({
          code: p.code,
          name: p.name,
          tagline: p.features?.advanced_pricing
            ? 'Advanced pricing, reports and operations.'
            : 'Everything essential to run bookings.',
          features: [
            `${p.max_courts} bookable courts`,
            'Booking website + live calendar',
            'Online & manual bookings',
            p.features?.advanced_pricing ? 'Advanced price rules' : 'Core price rules',
            p.features?.expenses ? 'Expenses & partner reporting' : 'Basic reports',
          ],
        }));
      })()
    : [];

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-[#F7F5F0] text-[#122019]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd('/for-owners')).replace(/</g, '\\u003c'),
        }}
      />
      <PublicNavbar user={ctx.user} />

      <main id="main-content" className="flex-1">
        {/* Hero */}
        <section className="border-b border-[#122019]/10 bg-[#F7F5F0]">
          <div className="container-wide grid items-center gap-12 py-12 sm:py-16 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14 lg:py-20">
            <div>
              <h1 className="font-display text-4xl font-semibold leading-[1.04] tracking-[-0.035em] text-[#122019] sm:text-5xl">
                Fill your turf directly.
                <span className="mt-1.5 block font-serif font-normal italic text-[#14533C]">
                  Keep 100% of repeat bookings.
                </span>
              </h1>
              <p className="mt-5 max-w-lg text-base leading-7 text-[#4D5E55]">
                BookTurfly gives your turf its own mobile booking website, one collision-free
                calendar and direct UPI payments straight to your bank.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <Link
                  href="/owner/signup"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#14533C] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#104431]"
                >
                  Register your turf <ArrowRight className="size-4" aria-hidden />
                </Link>
                <Link
                  href="/demo-website"
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[#122019]/15 bg-white px-5 text-sm font-semibold text-[#122019] transition-colors hover:bg-[#FAF8F4]"
                >
                  Try interactive demo
                </Link>
              </div>

              <p className="mt-6 text-xs font-medium text-[#54645C] sm:text-sm">
                <span className="font-semibold text-[#122019] tabular-nums">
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

        {/* Capabilities */}
        <section className="border-b border-[#122019]/10 bg-white py-16 sm:py-24">
          <div className="container-wide">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-semibold tracking-[-0.03em] text-[#122019] sm:text-4xl">
                A calm console, not a notebook and WhatsApp scramble.
              </h2>
              <p className="mt-3 text-base leading-7 text-[#4D5E55]">
                Every screen works cleanly on iPhone, Android and desktop so you can run your turf
                from the pitch or away from the counter.
              </p>
            </div>

            <div className="mt-12 grid gap-x-10 gap-y-8 border-t border-[#122019]/10 pt-10 sm:grid-cols-2 lg:grid-cols-3">
              {CAPABILITIES.map((item) => (
                <div key={item.title}>
                  <h3 className="font-display text-lg font-semibold tracking-[-0.02em] text-[#122019]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-[#4D5E55]">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Savings & Pricing */}
        <section className="border-b border-[#122019]/10 bg-[#F7F5F0] py-16 sm:py-24">
          <div className="container-wide">
            <HomePricingSavings />

            <div className="mt-12 grid gap-6 border-t border-[#122019]/10 pt-10 sm:grid-cols-2 lg:grid-cols-4">
              {GUARANTEES.map((item) => (
                <div key={item.title}>
                  <h3 className="text-sm font-semibold text-[#122019]">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-6 text-[#54645C]">{item.body}</p>
                </div>
              ))}
            </div>

            {plans.length > 0 && (
              <div className="mt-10 rounded-2xl border border-[#122019]/10 bg-white p-6">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#54645C]">
                  Plan entitlements
                </p>
                <div className="mt-4 grid gap-6 sm:grid-cols-2">
                  {plans.map((p) => (
                    <div key={p.code} className="border-t border-[#122019]/10 pt-4">
                      <p className="text-base font-semibold text-[#122019]">{p.name}</p>
                      <p className="mt-0.5 text-xs text-[#54645C]">{p.tagline}</p>
                      <ul className="mt-3 space-y-1.5">
                        {p.features.map((f) => (
                          <li key={f} className="flex items-center gap-2 text-xs text-[#4D5E55]">
                            <Check className="size-3.5 shrink-0 text-[#14533C]" aria-hidden />
                            {f}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Closing */}
        <section className="bg-[#14533C] py-14 text-[#F7F5F0] sm:py-16">
          <div className="container-wide flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <h2 className="font-display text-3xl font-semibold tracking-[-0.03em] text-white">
                Ready to put your turf online?
              </h2>
              <p className="mt-2 text-sm leading-6 text-white/80">
                Create your venue draft in minutes or call the {SITE_CONFIG.founderName} directly if you
                want a quick walkthrough.
              </p>
            </div>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
              <Link
                href="/owner/signup"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 text-sm font-semibold text-[#122019] hover:bg-[#F7F5F0]"
              >
                Register your turf <ArrowRight className="size-4" aria-hidden />
              </Link>
              {waUrl ? (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/25 px-5 text-sm font-semibold text-white hover:bg-white/10"
                >
                  <MessageCircle className="size-4" aria-hidden /> WhatsApp
                </a>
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

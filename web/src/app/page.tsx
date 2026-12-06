import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, ChevronDown, MessageCircle, Phone } from 'lucide-react';
import { PublicFooter, PublicNavbar } from '@/components/common/Chrome';
import { TrackedCtaLink } from '@/components/home/HomeTrackers';
import { LiveTurfSitePreview } from '@/components/home/LiveTurfSitePreview';
import { OwnerConsolePeek } from '@/components/home/OwnerConsolePeek';
import { HomePricingSavings } from '@/components/home/HomePricingSavings';
import { getMarketingDictionary } from '@/i18n/server';
import { getGuardContext } from '@/lib/auth/guards';
import { buildFaqJsonLd } from '@/lib/seo';
import {
  businessEmailHref,
  businessPhoneHref,
  formatInr,
  SITE_CONFIG,
  whatsappHref,
} from '@/lib/site-config';
import { cn } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'BookTurfly - Your turf booking website',
  description:
    'A branded booking website, live calendar and direct UPI payments for Indian turf owners. Zero booking commission. ₹1,499/month or ₹14,999/year with two months free.',
  alternates: { canonical: '/' },
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    siteName: 'BookTurfly',
    url: '/',
    title: 'BookTurfly - Your turf booking website',
    description: 'Own your turf bookings. Zero booking commission. Branded booking site, 10-minute UPI holds, and direct bank settlement live in 48 hours.',
    images: [
      {
        url: '/opengraph-image',
        width: 1200,
        height: 630,
        type: 'image/png',
        alt: 'BookTurfly - 0% commission direct turf booking website',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'BookTurfly - Your turf booking website',
    description: 'Own your turf bookings. Zero booking commission. Live in 48 hours.',
    images: ['/opengraph-image'],
  },
};

const PILLARS = [
  {
    title: 'Direct bookings from Maps, Instagram and WhatsApp',
    body: 'Add your booking link to your Google Maps Book button, Instagram bio, and team WhatsApp groups. Your dashboard shows which channel brought each game.',
  },
  {
    title: 'One calendar for online slots and walk-ins',
    body: 'Every online checkout holds the slot for 10 minutes so two squads never double-book. Phone bookings and walk-ins stay synced on the same live grid.',
  },
  {
    title: 'Money goes straight to your bank',
    body: 'Connect your own Razorpay account for direct UPI and card payouts, or start right away with Pay at Venue. BookTurfly never takes a cut of your slot price.',
  },
];

const FREE_LINKS = [
  { href: '/tools/whatsapp-slot-generator', label: 'WhatsApp Slot Generator' },
  { href: '/tools/review-qr', label: 'Google Review QR Poster' },
  { href: '/tools/turf-pricing-calculator', label: 'Turf Pricing Calculator' },
  { href: '/blog', label: 'Owner Guides & Blog' },
];

const FAQS = [
  {
    q: 'Is BookTurfly really zero commission?',
    a: 'Yes. BookTurfly charges a flat monthly or annual subscription per venue. We never take a percentage cut from your bookings.',
  },
  {
    q: 'Who receives the booking money and what are the gateway fees?',
    a: "Your venue receives payouts directly into your bank account. BookTurfly takes 0% commission. Online UPI and card payments via your connected Razorpay account carry Razorpay's standard 0.8% gateway fee, while Pay at Venue has zero online fee.",
  },
  {
    q: 'Do I need payment gateway KYC before going live?',
    a: 'No. You can go live today with Pay at Venue and connect online UPI payments whenever your merchant account is ready.',
  },
  {
    q: 'Can I use my own domain like book.yourturf.in?',
    a: 'Yes. Your included yourname.bookturfly.in site works from day one, and you can connect your own custom domain from venue settings anytime.',
  },
  {
    q: 'How does BookTurfly help bring direct bookings?',
    a: 'Add your booking URL to your Google Business Profile Book button, Instagram bio and WhatsApp captain groups. You can also see inside your dashboard which bookings came from Google Maps, Instagram, WhatsApp or search.',
  },
  {
    q: 'What happens if I cancel?',
    a: 'Your customer list and booking history belong to you. Export your data anytime before closing your account, and confirmed bookings are never silently cancelled.',
  },
];

export default async function HomePage() {
  const ctx = await getGuardContext();
  const { locale, dictionary } = await getMarketingDictionary();
  const copy = dictionary.marketing;
  const monthlyPrice = formatInr(SITE_CONFIG.pricePerMonth);
  const waUrl = whatsappHref('Hi BookTurfly, I want to put my turf online.');
  const faqJsonLd = buildFaqJsonLd(FAQS.map((faq) => ({ question: faq.q, answer: faq.a })));

  return (
    <div
      lang={locale}
      className={cn(
        'min-h-dvh overflow-x-clip bg-background text-foreground',
        locale !== 'en' && 'lang-devanagari'
      )}
    >
      <PublicNavbar
        user={ctx.user}
        locale={locale}
        isPlatformAdmin={ctx.isPlatformAdmin}
        hasVenues={ctx.memberships.length > 0}
      />
      {faqJsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, '\\u003c') }}
        />
      ) : null}

      <main id="main-content">
        {/* 1. Crisp Matchday White Hero */}
        <section className="border-b border-border bg-background">
          <div className="container-wide py-12 sm:py-16 lg:py-20">
            <div className="mx-auto max-w-3xl text-center">
              <h1 className="font-display text-[2rem] font-semibold leading-[1.06] tracking-[-0.035em] text-foreground min-[375px]:text-[2.35rem] sm:text-5xl lg:text-[3.75rem]">
                {copy.hero.titleLine1} {copy.hero.titleLine2}
                <span className="mt-1.5 block font-serif font-normal italic text-primary">
                  {copy.hero.titleAccent}
                </span>
              </h1>

              <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
                Give your turf its own mobile booking website, accept UPI straight to your bank,
                and manage online and walk-in slots from one calm calendar.
              </p>

              <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
                <TrackedCtaLink
                  href="/owner/signup"
                  event="cta_get_turf_online"
                  location="hero_primary"
                  size="lg"
                  className="min-h-12 rounded-xl bg-primary px-7 text-primary-foreground hover:bg-primary/90"
                >
                  {copy.hero.primaryCta} <ArrowRight className="size-4" aria-hidden />
                </TrackedCtaLink>
                <a
                  href="#live-preview"
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-border bg-card px-6 text-sm font-semibold text-foreground transition-colors hover:bg-secondary"
                >
                  Preview your turf website
                </a>
              </div>

              <p className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-xs font-medium text-muted-foreground sm:text-sm">
                <span className="font-semibold text-foreground tabular-nums">{monthlyPrice}/month flat</span>
                <span aria-hidden>·</span>
                <span>No booking commissions</span>
                <span aria-hidden>·</span>
                <span>Go live in 48 hours</span>
              </p>
            </div>
          </div>
        </section>

        {/* 2. Signature Interactive Live Turf Website Preview */}
        <section id="live-preview" className="scroll-mt-20 border-b border-border bg-card py-14 sm:py-20">
          <div className="container-wide">
            <div className="mx-auto mb-10 max-w-2xl text-center sm:mb-12">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                Try it with your turf name
              </p>
              <h2 className="mt-2 font-display text-2xl font-semibold leading-tight tracking-[-0.03em] text-foreground sm:text-4xl">
                See how your turf&apos;s website looks to players.
              </h2>
              <p className="mt-2.5 text-sm leading-6 text-muted-foreground sm:text-base">
                Type your venue name, pick your sport, and try a layout. You can test booking a
                slot right inside the phone preview.
              </p>
            </div>

            <LiveTurfSitePreview />
          </div>
        </section>

        {/* 3. Plain Editorial Capabilities + Live Owner Console Peek */}
        <section className="border-b border-border bg-background py-16 sm:py-24">
          <div className="container-wide grid gap-12 lg:grid-cols-[1.02fr_0.98fr] lg:items-center lg:gap-14">
            <div>
              <h2 className="font-display text-3xl font-semibold leading-tight tracking-[-0.03em] text-foreground sm:text-4xl">
                Built for how Indian turfs actually run.
              </h2>
              <p className="mt-3 max-w-lg text-base leading-7 text-muted-foreground">
                Players get a fast booking site on your name. You get one phone console for
                walk-ins, traffic sources, and direct payouts.
              </p>

              <div className="mt-8 divide-y divide-border border-y border-border">
                {PILLARS.map((pillar) => (
                  <div key={pillar.title} className="py-5">
                    <h3 className="font-display text-base font-semibold leading-snug tracking-[-0.015em] text-foreground sm:text-lg">
                      {pillar.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{pillar.body}</p>
                  </div>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-semibold">
                <Link
                  href="/how-it-works"
                  className="inline-flex min-h-11 items-center gap-1.5 text-primary hover:underline"
                >
                  See how setup works <ArrowRight className="size-3.5" aria-hidden />
                </Link>
                <Link
                  href="/demo-website"
                  className="inline-flex min-h-11 items-center gap-1.5 text-muted-foreground hover:text-foreground hover:underline"
                >
                  Explore all 8 website templates
                </Link>
                <Link
                  href="/for-owners"
                  className="inline-flex min-h-11 items-center gap-1.5 text-muted-foreground hover:text-foreground hover:underline"
                >
                  Compare all features
                </Link>
              </div>

              <p className="mt-4 text-xs leading-6 text-muted-foreground">
                BookTurfly allows venue owners and sports players to sign in with their Google
                account to manage turf calendars, view booking history, and receive booking
                confirmations.{' '}
                <Link
                  href="/privacy"
                  className="font-semibold text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary"
                >
                  Privacy policy
                </Link>
                .
              </p>
            </div>

            <div>
              <OwnerConsolePeek />
            </div>
          </div>
        </section>

        {/* 4. Unified Interactive Commission Savings & Pricing */}
        <section id="pricing" className="scroll-mt-20 border-b border-border bg-card py-16 sm:py-24">
          <div className="container-wide">
            <HomePricingSavings />
          </div>
        </section>

        {/* 5. Quiet FAQ Accordion + Free Owner Tools */}
        <section className="bg-background py-16 sm:py-24">
          <div className="container-wide grid gap-12 lg:grid-cols-[0.82fr_1.18fr] lg:gap-16">
            <div>
              <h2 className="font-display text-3xl font-semibold leading-tight tracking-[-0.03em] text-foreground sm:text-4xl">
                Questions owners ask before switching.
              </h2>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                Plain answers on pricing, payouts, and owning your player data.
              </p>

              <div className="mt-8 border-t border-border pt-6">
                <p className="text-xs font-semibold text-foreground">Free tools for turf owners</p>
                <ul className="mt-2 space-y-1">
                  {FREE_LINKS.map((item) => (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                      >
                        {item.label} <ArrowRight className="size-3.5" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="divide-y divide-border border-y border-border">
              {FAQS.map((faq, index) => (
                <details key={faq.q} className="group py-4" open={index === 0}>
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-left text-base font-semibold text-foreground [&::-webkit-details-marker]:hidden">
                    <span>{faq.q}</span>
                    <ChevronDown
                      className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
                      aria-hidden
                    />
                  </summary>
                  <p className="pb-1 pt-2.5 text-sm leading-6 text-muted-foreground">{faq.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* 6. Stadium Navy Closing Invitation */}
        <section className="border-t border-border bg-[#0F172A] py-14 text-white sm:py-16">
          <div className="container-wide flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <h2 className="font-display text-3xl font-semibold leading-tight tracking-[-0.03em] text-white sm:text-4xl">
                Launch your turf&apos;s website before this weekend.
              </h2>
              <p className="mt-3 text-sm leading-6 text-slate-300">
                Have a question before signing up? Talk directly with the {SITE_CONFIG.founderName} at{' '}
                <a
                  href={businessEmailHref()}
                  className="font-semibold text-white underline decoration-white/40 underline-offset-4 hover:decoration-white"
                >
                  {SITE_CONFIG.businessEmail}
                </a>
                .
              </p>
            </div>

            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
              <TrackedCtaLink
                href="/owner/signup"
                event="cta_get_turf_online"
                location="footer_cta"
                size="lg"
                className="min-h-12 rounded-xl bg-primary px-6 text-primary-foreground hover:bg-primary/90"
              >
                {copy.hero.primaryCta} <ArrowRight className="size-4" aria-hidden />
              </TrackedCtaLink>

              {waUrl ? (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/25 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
                >
                  <MessageCircle className="size-4" aria-hidden /> WhatsApp
                </a>
              ) : null}

              <a
                href={businessPhoneHref()}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/25 px-5 text-sm font-semibold tabular-nums text-white transition-colors hover:bg-white/10"
              >
                <Phone className="size-4" aria-hidden /> {SITE_CONFIG.businessPhoneDisplay}
              </a>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter locale={locale} />
    </div>
  );
}

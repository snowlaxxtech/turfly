import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  CalendarCheck2,
  ChevronDown,
  IndianRupee,
  Landmark,
  MessageCircle,
  Phone,
} from 'lucide-react';
import { PublicFooter, PublicNavbar } from '@/components/common/Chrome';
import { WhatsAppActionButton } from '@/components/common/WhatsAppAction';
import { FloodlitParallaxHero } from '@/components/home/FloodlitParallaxHero';
import { HomeInteractiveShowcase } from '@/components/home/HomeInteractiveShowcase';
import { HomePricingSavings } from '@/components/home/HomePricingSavings';
import { TrackedCtaLink } from '@/components/home/HomeTrackers';
import { BRAND_CONFIG } from '@/config/brand';
import { getMarketingDictionary } from '@/i18n/server';
import { getGuardContext } from '@/lib/auth/guards';
import { buildFaqJsonLd, HOME_SEO_TITLE } from '@/lib/seo';
import {
  businessEmailHref,
  businessPhoneHref,
  formatInr,
  SITE_CONFIG,
  whatsappHref,
} from '@/lib/site-config';
import { cn } from '@/lib/utils';

export const metadata: Metadata = {
  title: {
    absolute: HOME_SEO_TITLE,
  },
  description:
    'Zero-commission turf booking software for Indian sports turfs. Branded website, 5-min UPI holds & cash desk with custom onboarding rates.',
  keywords: [
    'turf booking software India',
    'zero commission turf booking website',
    'box cricket booking portal India',
    'sports turf management software',
    'Playo alternative for turf owners',
    'Hudle alternative India',
  ],
  alternates: { canonical: '/' },
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    siteName: 'BookTurfly',
    url: '/',
    title: HOME_SEO_TITLE,
    description:
      'Zero-commission turf booking software for Indian sports turfs. Branded website, 5-min UPI holds & cash desk with custom onboarding rates.',
    images: [
      {
        url: '/opengraph-image',
        width: 1200,
        height: 630,
        type: 'image/png',
        alt: 'BookTurfly Zero-Commission Turf Booking Software',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: HOME_SEO_TITLE,
    description: 'Zero-commission turf booking software & website for Indian arenas. Custom onboarding rates.',
    images: ['/opengraph-image'],
  },
};

const VALUE_CARDS = [
  {
    icon: Landmark,
    kicker: 'Cash Control',
    title: 'Stop Caretaker Cash Leakage',
    body: 'Track online UPI advances, expected balance cash, and staff-marked cash every single night.',
  },
  {
    icon: CalendarCheck2,
    kicker: 'Live Sync',
    title: 'Zero Double-Bookings',
    body: 'Online 5-minute UPI holds, phone calls, and gate walk-ins share one unified court calendar.',
  },
  {
    icon: IndianRupee,
    kicker: '0% Commission',
    title: 'Own Your Repeat Players',
    body: 'Take direct bookings from Google Maps, Instagram, and WhatsApp while keeping 100% of your player list.',
  },
];

const FREE_LINKS = [
  { href: '/tools/whatsapp-slot-generator', label: 'WhatsApp Slot Generator' },
  { href: '/tools/review-qr', label: 'Google Review QR Poster' },
  { href: '/tools/turf-pricing-calculator', label: 'Turf Pricing Calculator' },
  { href: '/blog', label: 'Owner Guides' },
];

const FAQS = [
  {
    q: 'Is BookTurfly really zero commission?',
    a: 'Yes. BookTurfly takes 0% booking commission on every slot. Custom software plans are discussed during onboarding based on your courts and branches, with optional Growth Alerts and Done-For-You launch setup.',
  },
  {
    q: 'Who receives the booking money and what are the gateway fees?',
    a: 'Payments settle straight into your own bank account. BookTurfly takes 0% commission. Online UPI and card payments via your connected Razorpay account carry custom partner rates discussed during onboarding, while Direct UPI ID and Pay at Venue have ₹0 gateway fee.',
  },
  {
    q: 'How long are slots held during checkout?',
    a: 'Every online checkout locks the slot for 5 minutes while the captain completes UPI payment. If they abandon checkout, the slot reopens automatically.',
  },
  {
    q: 'Do I need payment gateway KYC before going live?',
    a: 'No. Launch immediately with Pay at Venue and connect direct UPI payouts whenever your merchant account is ready.',
  },
  {
    q: 'Can I use my own domain like book.yourturf.in?',
    a: 'Yes. Your included yourname.bookturfly.in site works from day one, and you can connect your own custom domain anytime.',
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
      {/* 1. Minimal Sticky Header */}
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

      <main id="main-content" className="pb-20 md:pb-0">
        {/* 2. Floodlit Parallax Zoom & Darken Hero */}
        <FloodlitParallaxHero
          titleLine1={copy.hero.titleLine1}
          titleLine2={copy.hero.titleLine2}
          titleAccent={copy.hero.titleAccent}
          monthlyPrice={monthlyPrice}
        />

        {/* 3. Unified Tab-Switched Interactive Demo (Player View vs Owner Console) */}
        <section
          id="live-preview"
          className="scroll-mt-20 border-b border-border bg-card py-12 sm:py-16 lg:py-20"
        >
          <div className="container-wide">
            <div className="mx-auto mb-6 max-w-2xl text-center sm:mb-8">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                Try it with your turf name
              </p>
              <h2 className="mt-1.5 font-display text-2xl font-semibold leading-tight tracking-[-0.03em] text-foreground sm:text-4xl">
                See both your player site and owner desk.
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground sm:text-base">
                Type your venue name, hold a sample slot, or flip to the Owner Console to test
                walk-ins and channel tracking.
              </p>
            </div>

            <HomeInteractiveShowcase />
          </div>
        </section>

        {/* 4. Compact 3-Card Value Strip (Horizontal Swipe on Mobile, 3-Col Grid on Desktop) */}
        <section className="border-b border-border bg-background py-12 sm:py-16">
          <div className="container-wide">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                  Why owners switch
                </p>
                <h2 className="mt-1 font-display text-2xl font-semibold tracking-[-0.03em] text-foreground sm:text-3xl">
                  Built for how Indian turfs run.
                </h2>
              </div>
              <span className="text-[11px] font-semibold text-muted-foreground md:hidden">
                Swipe →
              </span>
            </div>

            <div className="no-scrollbar -mx-4 mt-6 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-3 md:gap-5 md:overflow-visible md:px-0 md:pb-0">
              {VALUE_CARDS.map((card) => (
                <article
                  key={card.title}
                  className="flex w-[82vw] max-w-[310px] shrink-0 snap-center flex-col rounded-2xl border border-border bg-card p-5 shadow-xs md:w-auto md:max-w-none sm:p-6"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                      <card.icon className="size-5" aria-hidden />
                    </span>
                    <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
                      {card.kicker}
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-lg font-semibold leading-snug tracking-[-0.02em] text-foreground">
                    {card.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{card.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {BRAND_CONFIG.showPublicPricing ? (
          <section
            id="pricing"
            className="scroll-mt-20 border-b border-border bg-card py-12 sm:py-16 lg:py-20"
          >
            <div className="container-wide">
              <HomePricingSavings />
            </div>
          </section>
        ) : null}

        {/* 6. Tight FAQ Accordion (5 Core Questions, Collapsed by Default) + Free Owner Tools */}
        <section className="bg-background py-12 sm:py-16">
          <div className="container-wide grid gap-8 lg:grid-cols-[0.78fr_1.22fr] lg:gap-14">
            <div>
              <h2 className="font-display text-2xl font-semibold leading-tight tracking-[-0.03em] text-foreground sm:text-3xl">
                Questions before you launch.
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Plain answers on flat pricing, direct payouts, and owning your player list.
              </p>

              <div className="mt-6">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                  Free owner tools
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {FREE_LINKS.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="inline-flex min-h-10 items-center gap-1 rounded-full border border-border bg-card px-3.5 text-xs font-semibold text-foreground transition-colors hover:border-primary/45 hover:text-primary"
                    >
                      {item.label} <ArrowRight className="size-3 text-primary" aria-hidden />
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            <div className="divide-y divide-border border-y border-border">
              {FAQS.map((faq) => (
                <details key={faq.q} className="group py-3.5">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-left text-[15px] font-semibold text-foreground sm:text-base [&::-webkit-details-marker]:hidden">
                    <span>{faq.q}</span>
                    <ChevronDown
                      className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
                      aria-hidden
                    />
                  </summary>
                  <p className="pb-1 pt-2 text-sm leading-6 text-muted-foreground">{faq.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* 7. Stadium Navy Closing Invitation */}
        <section className="border-t border-border bg-[#0F172A] py-12 text-white sm:py-14">
          <div className="container-wide flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <h2 className="font-display text-2xl font-semibold leading-tight tracking-[-0.03em] text-white sm:text-3xl">
                Launch your turf&apos;s website before this weekend.
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                Questions before signing up? Reach the {SITE_CONFIG.founderName} at{' '}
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
                Create Your Turf Site <ArrowRight className="size-4" aria-hidden />
              </TrackedCtaLink>

              {waUrl ? (
                <WhatsAppActionButton
                  href={waUrl}
                  location="footer_cta"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/25 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
                >
                  <MessageCircle className="size-4" aria-hidden /> WhatsApp
                </WhatsAppActionButton>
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

      {/* Sticky Mobile Bottom CTA Bar (<768px) */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-background/95 px-3 py-2.5 backdrop-blur-md md:hidden">
        <div className="mx-auto flex max-w-md items-center gap-2">
          <TrackedCtaLink
            href="#live-demo"
            event="demo_website_opened"
            location="mobile_sticky_bar"
            size="default"
            className="min-h-11 flex-1 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground shadow-sm"
          >
            Try Your Turf Demo <ArrowRight className="size-3.5" aria-hidden />
          </TrackedCtaLink>
          {waUrl ? (
            <WhatsAppActionButton
              href={waUrl}
              location="mobile_sticky_bar"
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-4 text-xs font-bold text-foreground shadow-xs hover:bg-muted"
              aria-label="WhatsApp BookTurfly"
            >
              <MessageCircle className="size-4 text-primary" aria-hidden />
              WhatsApp Us
            </WhatsAppActionButton>
          ) : null}
        </div>
      </div>
    </div>
  );
}

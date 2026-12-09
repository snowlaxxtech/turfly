import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { PublicNavbar, PublicFooter } from '@/components/common/Chrome';
import { getGuardContext } from '@/lib/auth/guards';
import { breadcrumbJsonLd } from '@/lib/seo';
import { SITE_CONFIG } from '@/lib/site-config';

const TITLE = 'Frequently asked questions';
const DESCRIPTION =
  'Answers about live availability, 5-minute slot holds, Razorpay direct bank settlement (0% BookTurfly commission, negotiated 0.8% + GST Razorpay partner rate (vs 2.0% + GST published standard)), pay at venue, custom domains and owner support on BookTurfly.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/faq' },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: '/faq',
    images: [{ url: '/brand/turfly-og.png', width: 1200, height: 630, alt: 'BookTurfly' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
    images: ['/brand/turfly-og.png'],
  },
  robots: { index: true, follow: true },
};

type FaqItem = { question: string; answer: string };
type FaqGroup = { title: string; items: FaqItem[] };

const FAQ_GROUPS: FaqGroup[] = [
  {
    title: 'Availability and booking',
    items: [
      {
        question: 'How do I know a slot is really available?',
        answer:
          "Availability on a venue page is read directly from that venue's live Postgres schedule, including online bookings, phone and walk-in bookings recorded by staff, and maintenance blocks. When a player picks a slot, the hold step guarantees no one else can grab it.",
      },
      {
        question: 'What is a slot hold, and how long does it last?',
        answer:
          'When a player starts checkout, BookTurfly locks the slot in Postgres for 5 minutes (with one conditional +2 min extension when uncontested) while they complete UPI payment. If payment finishes, the slot confirms automatically; if abandoned, it releases automatically for other teams.',
      },
      {
        question: 'Do players need an account to browse or book?',
        answer:
          'Players can browse any turf website, check photos, prices and live slots without signing in. Quick one-tap Google or email sign-in is required only when confirming a booking so passes, receipts and cancellations stay tied safely to their account.',
      },
    ],
  },
  {
    title: 'Payments and zero commission',
    items: [
      {
        question: 'How does direct bank settlement and the 0.8% Razorpay fee work?',
        answer:
          'Turf owners connect their own Razorpay merchant account via Technology Partner OAuth inside Settings so player UPI, card, and netbanking payments settle directly into their bank (T+1 or Instant). BookTurfly charges 0% booking commission; only the negotiated 0.8% + GST Razorpay partner rate (vs 2.0% + GST published standard) applies on online transactions. Pay at Venue bookings have ₹0 gateway fee.',
      },
      {
        question: 'How does Pay at Venue work?',
        answer:
          'Owners can launch immediately with Pay at Venue before completing gateway KYC. Players reserve the live slot online and pay at the turf counter on arrival. If an owner gateway key ever breaks, checkout also falls back safely to Pay at Venue.',
      },
      {
        question: 'How can turf owners avoid 15% marketplace commissions?',
        answer:
          'BookTurfly charges transparent flat pricing with 0% booking commission: Single Venue (1 venue, 1-3 courts) is ₹1,499/month or ₹14,999/year (2 months free; Founding Tier-2/3 Annual Lock ₹11,988/yr); Multi-Venue / Growth (up to 3 venues, 4-9 courts) is ₹2,499/month or ₹24,990/year; Arena Chain / Enterprise (10+ courts or 4+ venues) is ₹2,499/month + ₹500 per court above 9, capped at ₹9,999/month.',
      },
    ],
  },
  {
    title: 'Changes and cancellations',
    items: [
      {
        question: 'Can a booking be cancelled, and how do refunds work?',
        answer:
          "Each venue sets its own cancellation window and refund percentage, shown clearly before checkout. Cancelling a Pay at Venue booking immediately reopens the slot. Approved refunds on online payments settle back through the venue's payment provider.",
      },
      {
        question: 'What happens if it rains or the turf closes?',
        answer:
          "Rain and closure handling follows the venue's published rain policy shown on its booking page. Contact the venue directly with your booking code first, or reach BookTurfly support if you need help.",
      },
    ],
  },
  {
    title: 'Custom websites and verification',
    items: [
      {
        question: 'How does my turf get its own booking website?',
        answer:
          'Sign up as an owner, add your courts, hours and weekday/weekend rates, pick a website template and submit for review. Once approved, your site goes live at yourname.bookturfly.in and you can connect a custom domain like book.yourturf.in anytime.',
      },
      {
        question: 'Can I see whether bookings came from Google Maps, Instagram or WhatsApp?',
        answer:
          'Yes. Every booking records its traffic source automatically so your owner dashboard shows exactly how many confirmed bookings and rupees came from Google Maps, WhatsApp, Instagram, Google Search or QR standees.',
      },
    ],
  },
  {
    title: 'Support and contact',
    items: [
      {
        question: 'How can I contact the BookTurfly team?',
        answer: `You can reach the ${SITE_CONFIG.founderName} (${SITE_CONFIG.founderRole}) directly by phone or WhatsApp at ${SITE_CONFIG.businessPhoneDisplay}, by email at ${SITE_CONFIG.businessEmail}, or via the Contact page. Signed-in players and owners can also open a ticket from Account > Support.`,
      },
    ],
  },
];

function sectionId(title: string) {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function buildFaqJsonLd(items: FaqItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}

const FAQ_JSON_LD = buildFaqJsonLd(FAQ_GROUPS.flatMap((group) => group.items));

export default async function FaqPage() {
  const ctx = await getGuardContext();

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd('/faq')).replace(/</g, '\\u003c'),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(FAQ_JSON_LD).replace(/</g, '\\u003c'),
        }}
      />
      <PublicNavbar user={ctx.user} />

      <main id="main-content" className="flex-1">
        <section className="border-b border-border bg-background py-12 sm:py-16">
          <div className="container-wide max-w-3xl">
            <h1 className="font-display text-4xl font-semibold leading-[1.05] tracking-[-0.035em] text-foreground sm:text-5xl">
              Questions,{' '}
              <span className="font-serif font-normal italic text-primary">
                answered plainly.
              </span>
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
              Straight answers on slot holds, direct Razorpay UPI payouts, custom domains,
              cancellations and support.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/owner/signup"
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                Get your turf online <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href="/contact"
                className="inline-flex min-h-12 items-center rounded-xl border border-border bg-card px-5 text-sm font-semibold text-foreground hover:bg-secondary"
              >
                Contact us
              </Link>
            </div>
          </div>
        </section>

        <section className="bg-card py-14 sm:py-20">
          <div className="container-wide grid gap-10 lg:grid-cols-[0.3fr_0.7fr] lg:gap-16">
            <div className="lg:sticky lg:top-24 lg:self-start">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-primary">
                Topics
              </p>
              <nav
                aria-label="FAQ sections"
                className="mt-4 flex flex-wrap gap-2 lg:flex-col lg:items-start lg:gap-1"
              >
                {FAQ_GROUPS.map((group) => (
                  <a
                    key={group.title}
                    href={`#${sectionId(group.title)}`}
                    className="inline-flex min-h-11 items-center rounded-full border border-border bg-secondary/50 px-3.5 text-xs font-semibold text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary lg:min-h-10 lg:rounded-none lg:border-0 lg:border-l lg:border-border lg:bg-transparent lg:px-3"
                  >
                    {group.title}
                  </a>
                ))}
              </nav>
            </div>

            <div className="space-y-12">
              {FAQ_GROUPS.map((group) => (
                <section key={group.title} id={sectionId(group.title)} className="scroll-mt-24">
                  <h2 className="font-display text-xl font-semibold tracking-[-0.02em] text-foreground">
                    {group.title}
                  </h2>
                  <div className="mt-4 divide-y divide-border border-y border-border">
                    {group.items.map((item) => (
                      <details key={item.question} className="group py-4">
                        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-left text-base font-semibold text-foreground [&::-webkit-details-marker]:hidden">
                          <span>{item.question}</span>
                          <ChevronDown
                            className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
                            aria-hidden
                          />
                        </summary>
                        <p className="pb-1 pt-2.5 text-sm leading-6 text-muted-foreground">{item.answer}</p>
                      </details>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-border bg-background py-14">
          <div className="container-wide flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-foreground">
                Still have a question?
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Call or WhatsApp {SITE_CONFIG.businessPhoneDisplay}, or email{' '}
                {SITE_CONFIG.businessEmail}.
              </p>
            </div>
            <Link
              href="/contact"
              className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              Go to Contact <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}

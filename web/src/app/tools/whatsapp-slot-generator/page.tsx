import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Calculator, CheckCircle2, MessageCircle, QrCode, ShieldCheck } from 'lucide-react';
import { PublicFooter, PublicNavbar } from '@/components/common/Chrome';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/Button';
import { Reveal } from '@/components/ui/Reveal';
import { resolveAppUrl } from '@/lib/app-url';
import { getGuardContext } from '@/lib/auth/guards';
import { breadcrumbJsonLd } from '@/lib/seo';
import WhatsAppSlotGenerator from './WhatsAppSlotGenerator';

const TITLE = 'WhatsApp turf slot availability message generator';
const DESCRIPTION =
  'Free WhatsApp slot availability broadcast generator for Indian turf owners. Pick open hours from 6 AM to 11 PM, set day and floodlight prices, and copy or share in one tap.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    'WhatsApp turf slot message generator',
    'turf availability WhatsApp template',
    'box cricket slot broadcast India',
    'turf owner free tools',
    'WhatsApp booking message for turf',
  ],
  alternates: { canonical: '/tools/whatsapp-slot-generator' },
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    siteName: 'BookTurfly',
    title: TITLE,
    description: DESCRIPTION,
    url: '/tools/whatsapp-slot-generator',
    images: [{ url: '/brand/turfly-og.png', width: 1200, height: 630, alt: 'BookTurfly' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
    images: ['/brand/turfly-og.png'],
  },
};

const FAQS = [
  {
    question: 'Do I need a BookTurfly account to use this generator?',
    answer:
      'No. Enter your turf name, area, open slots and any booking link (or leave the link blank). Everything runs locally in your browser with no signup.',
  },
  {
    question: 'Does this tool send messages automatically to WhatsApp?',
    answer:
      'No. You copy the formatted text or tap "Open in WhatsApp" to review and choose the exact group or broadcast list you want to message.',
  },
  {
    question: 'Can I set separate morning and floodlight prices?',
    answer:
      'Yes. Slots from 6:00 AM to 5:00 PM group under your day rate, and slots from 6:00 PM to 11:00 PM group under your floodlight rate.',
  },
  {
    question: 'How do I stop two captains from booking the same slot after I share this?',
    answer:
      'Include your live BookTurfly booking link at the bottom of the message. When a captain taps a slot, BookTurfly places a 10-minute UPI hold so no second team can book the same court.',
  },
];

export default async function WhatsAppSlotGeneratorPage() {
  const ctx = await getGuardContext();
  const appUrl = resolveAppUrl();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        name: TITLE,
        url: `${appUrl}/tools/whatsapp-slot-generator`,
        description: DESCRIPTION,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Any',
        browserRequirements: 'Requires JavaScript',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
        featureList: [
          'Toggle open hourly slots from 6 AM to 11 PM',
          'Separate day and evening floodlight pricing in INR',
          'One-tap copy or direct Open in WhatsApp link',
          'Runs locally in your browser with no account required',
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

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd('/tools/whatsapp-slot-generator', appUrl)).replace(/</g, '\\u003c'),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <PublicNavbar user={ctx.user} />

      <main id="main-content" className="flex-1">
        <section className="border-b border-border bg-card/40">
          <div className="container-wide py-12 lg:py-16">
            <Reveal>
              <Badge variant="secondary">Free owner tool</Badge>
              <h1 className="mt-4 max-w-3xl font-display text-3xl font-bold leading-[1.06] tracking-tight text-foreground sm:text-5xl">
                WhatsApp slot availability message generator.
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                Stop typing open slots by hand every afternoon. Pick your open hours from 6 AM to 11 PM, add your day and floodlight rates, and share a clean WhatsApp update to your captain groups in one tap.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-semibold text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <MessageCircle className="size-3.5 text-primary" aria-hidden /> 1-tap WhatsApp format
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="size-3.5 text-primary" aria-hidden /> Runs in your browser
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="size-3.5 text-primary" aria-hidden /> No signup
                </span>
              </div>
            </Reveal>
          </div>
        </section>

        <section className="container-wide py-10 sm:py-12 space-y-6">
          <WhatsAppSlotGenerator />
          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#14533C]/25 bg-[#14533C] p-5 text-white sm:flex-row sm:items-center sm:p-6">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B7DFCB]">
                0% BookTurfly Commission · 10-Minute UPI Holds
              </p>
              <p className="mt-1 font-display text-lg font-semibold leading-snug text-white sm:text-xl">
                Want this WhatsApp slot list linked to live UPI slot booking? Launch your turf in 48 hours.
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

        <section className="border-y border-border bg-card/40 py-12">
          <div className="container-wide">
            <div className="mx-auto max-w-2xl text-center">
              <Badge variant="secondary">Questions</Badge>
              <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-foreground">
                Straight answers
              </h2>
            </div>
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
          </div>
        </section>

        <section className="container-wide py-14 sm:py-16">
          <div className="flex flex-col items-start justify-between gap-5 rounded-3xl border border-border bg-card p-7 sm:flex-row sm:items-center sm:p-9">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">
                Let captains lock open slots themselves.
              </h2>
              <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-muted-foreground">
                Pair your WhatsApp updates with a live BookTurfly booking link so teams can pick a court, hold it for 10 minutes and pay via UPI with 0% commission.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <ButtonLink href="/owner/signup" variant="premium" size="lg">
                Get my turf online <ArrowRight className="size-4" aria-hidden />
              </ButtonLink>
              <Link
                href="/tools/review-qr"
                className="inline-flex h-12 items-center gap-2 rounded-2xl border border-border px-4 text-xs font-bold text-foreground transition-colors hover:border-primary/50 hover:text-primary"
              >
                <QrCode className="size-4" aria-hidden /> Review QR
              </Link>
              <Link
                href="/tools/turf-pricing-calculator"
                className="inline-flex h-12 items-center gap-2 rounded-2xl border border-border px-4 text-xs font-bold text-foreground transition-colors hover:border-primary/50 hover:text-primary"
              >
                <Calculator className="size-4" aria-hidden /> Pricing calculator
              </Link>
            </div>
          </div>
        </section>
      </main>
      <PublicFooter />
    </div>
  );
}

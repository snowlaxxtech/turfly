import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicFooter, PublicNavbar } from '@/components/common/Chrome';
import { getGuardContext } from '@/lib/auth/guards';
import { Reveal } from '@/components/ui/Reveal';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/Button';
import { ArrowRight, Calculator, CheckCircle2, MessageCircle, QrCode, ShieldCheck } from 'lucide-react';
import { breadcrumbJsonLd } from '@/lib/seo';
import ReviewQrTool from './ReviewQrTool';

const TITLE = 'Google review QR poster generator';
const DESCRIPTION =
  'Turn your Google review link or Place ID into a printable QR poster. Generated locally in your browser with no BookTurfly redirect, account, upload or stored link.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    'Google review QR code',
    'review QR poster',
    'Google review link QR',
    'turf Google reviews',
    'review QR generator India',
  ],
  alternates: { canonical: '/tools/review-qr' },
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    siteName: 'BookTurfly',
    title: TITLE,
    description: DESCRIPTION,
    url: '/tools/review-qr',
    images: [{ url: '/brand/turfly-og.png', width: 1200, height: 630, alt: 'BookTurfly' }],
  },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION, images: ['/brand/turfly-og.png'] },
};

const FAQS = [
  {
    question: 'Does this tool create or verify a Google review?',
    answer:
      'No. It only turns a review link you already have into a QR image. Scanning opens Google’s review form; Google decides whether a review can be posted and how it is published.',
  },
  {
    question: 'Is the QR generated on a BookTurfly server?',
    answer:
      'No. The link or Place ID stays in your browser and the PNG is generated locally. BookTurfly does not receive, log or store it.',
  },
  {
    question: 'What can I paste?',
    answer:
      'Either the HTTPS review link from Google Business Profile, or a Google Place ID. The tool accepts an allow-list of Google-owned hosts and rejects other links, HTTP links and custom URLs.',
  },
  {
    question: 'Can I print the QR on a poster?',
    answer:
      'Yes. Download the PNG and print it on a poster or table card, keeping the white quiet zone around the code. Test the final print with a phone before putting it up.',
  },
  {
    question: 'Does BookTurfly track scans or reviews?',
    answer:
      'No. The QR contains the exact Google URL you supplied, with no BookTurfly redirect. BookTurfly cannot see scans, reviews or review ratings from this tool.',
  },
];

const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebApplication',
      name: TITLE,
      url: `${appUrl}/tools/review-qr`,
      description: DESCRIPTION,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Any',
      browserRequirements: 'Requires JavaScript and a browser that supports downloading images',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
      featureList: [
        'Generate a QR code from an allow-listed Google review URL',
        'Generate a QR code from a Google Place ID',
        'Download the QR as a PNG',
        'Runs locally with no account or upload',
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

export default async function ReviewQrPage() {
  const ctx = await getGuardContext();

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd('/tools/review-qr')).replace(/</g, '\\u003c') }} />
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
                Print a Google review QR without a middleman.
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                Paste your Google review link or Place ID and download a QR that opens Google directly.
                No BookTurfly redirect, no account, no uploaded link and no tracking. What players do next is
                between them and Google.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-semibold text-muted-foreground">
                <span className="inline-flex items-center gap-1.5"><QrCode className="size-3.5 text-primary" /> Downloadable PNG</span>
                <span className="inline-flex items-center gap-1.5"><ShieldCheck className="size-3.5 text-primary" /> Generated in your browser</span>
                <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="size-3.5 text-primary" /> No signup</span>
              </div>
            </Reveal>
          </div>
        </section>

        <section className="container-wide py-10 sm:py-12 space-y-6">
          <ReviewQrTool />
          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#14533C]/25 bg-[#14533C] p-5 text-white sm:flex-row sm:items-center sm:p-6">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B7DFCB]">
                0% BookTurfly Commission · Direct Bank Settlement
              </p>
              <p className="mt-1 font-display text-lg font-semibold leading-snug text-white sm:text-xl">
                Want this QR poster linked to live UPI slot booking? Launch your turf in 48 hours.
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
          <div className="container-wide grid gap-8 py-12 lg:grid-cols-2 lg:gap-12">
            <Reveal>
              <Badge variant="secondary">Deliberately small</Badge>
              <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-foreground">What this tool will not do</h2>
              <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-muted-foreground">
                <li>It will not ask players for reviews, filter unhappy players or reward reviews.</li>
                <li>It cannot promise more reviews, a better rating or a higher Google ranking.</li>
                <li>It does not verify that a Place ID belongs to your business. Test the generated link before printing.</li>
                <li>It is not affiliated with or endorsed by Google. Review policies and link formats can change.</li>
              </ul>
            </Reveal>
            <Reveal delay={1}>
              <div className="rounded-2xl border border-border bg-card p-5">
                <div className="flex items-center gap-2">
                  <MessageCircle className="size-4 text-primary" />
                  <h2 className="font-display text-sm font-bold text-foreground">A fair review loop</h2>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  Ask every player the same way after they have actually played. Never gate the QR behind a
                  positive answer, and never offer a discount or prize in exchange for a review. Honest
                  requests are allowed; manipulation is not.
                </p>
                <p className="mt-3 text-[10px] font-semibold leading-relaxed text-muted-foreground">
                  BookTurfly&apos;s owner console can open a pre-filled WhatsApp request after an eligible booking.
                  It records only that the link was opened  -  never delivery or a review.
                </p>
                <Link href="/how-it-works" className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline">
                  See how BookTurfly handles reviews <ArrowRight className="size-3" />
                </Link>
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
                <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">Make the venue easier to find.</h2>
                <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-muted-foreground">
                  A public BookTurfly venue page gives players live slots, clear pricing and directions  -  and
                  gives you a place to send the review QR.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <ButtonLink href="/owner/signup" variant="premium" size="lg">Launch your turf in 48 hours <ArrowRight /></ButtonLink>
                <Link href="/tools/turf-pricing-calculator" className="inline-flex h-12 items-center gap-2 rounded-2xl border border-border px-5 text-[13px] font-bold text-foreground transition-colors hover:border-primary/50 hover:text-primary">
                  <Calculator className="size-4" /> Pricing calculator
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

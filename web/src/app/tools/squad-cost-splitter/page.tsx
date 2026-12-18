import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { PublicFooter, PublicNavbar } from '@/components/common/Chrome';
import { SquadCostSplitterTool } from '@/components/tools/SquadCostSplitterTool';
import { getGuardContext } from '@/lib/auth/guards';
import { breadcrumbJsonLd, buildFaqJsonLd, SITE_NAME } from '@/lib/seo';

export const dynamic = 'force-dynamic';

const TITLE = 'Turf Squad Cost Splitter & UPI Card';
const DESCRIPTION =
  'Split box cricket, 5v5 football, or pickleball turf fees across 2 to 24 players and copy a WhatsApp split card with captain UPI ID. Free.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/tools/squad-cost-splitter' },
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    url: '/tools/squad-cost-splitter',
    title: `${TITLE} | ${SITE_NAME}`,
    description: DESCRIPTION,
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Turf Squad Cost Splitter & UPI Card' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${TITLE} | ${SITE_NAME}`,
    description: DESCRIPTION,
    images: ['/opengraph-image'],
  },
};

const HOW_TO_STEPS = [
  {
    step: '1',
    title: 'Enter slot price & extras',
    body: 'Type your turf name, match time, hourly slot rate, and any extra cost for balls, drinking water, or bibs.',
  },
  {
    step: '2',
    title: 'Set squad size & captain UPI',
    body: 'Tap a quick preset (6, 10, 12, 14, or 16 players) or adjust with + / -. Optionally add the captain UPI ID so teammates know where to pay.',
  },
  {
    step: '3',
    title: 'Share directly to WhatsApp',
    body: 'Tap Share on WhatsApp or Copy message to paste the exact per-player share into your team group in one second.',
  },
];

const FAQS = [
  {
    q: 'Do I need to sign in or save my UPI ID?',
    a: 'No. Everything runs locally in your browser with zero login. Your UPI ID is only inserted into the text message you copy or share.',
  },
  {
    q: 'How is the per-player share rounded?',
    a: 'The total (slot + extras) is divided by your player count and rounded up to the nearest whole rupee so the captain is never short at the counter.',
  },
  {
    q: 'Can I use this for both box cricket and football?',
    a: 'Yes. It supports anywhere from 2 players (singles/doubles pickleball or badminton) up to 24 players for large 7v7 or box cricket squads.',
  },
];

export default async function SquadCostSplitterPage() {
  const ctx = await getGuardContext();
  const faqSchema = buildFaqJsonLd(FAQS.map((f) => ({ question: f.q, answer: f.a })));

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd('/tools/squad-cost-splitter')).replace(/</g, '\\u003c'),
        }}
      />
      {faqSchema ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(faqSchema).replace(/</g, '\\u003c'),
          }}
        />
      ) : null}
      <PublicNavbar user={ctx.user} />

      <main id="main-content" className="flex-1 py-8 sm:py-14">
        <div className="container-wide max-w-5xl space-y-8">
          <div className="space-y-4">
            <Link
              href="/tools"
              className="inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary"
            >
              <ArrowLeft className="size-3.5" aria-hidden /> All free turf tools
            </Link>
            <header className="max-w-3xl">
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-primary">
                Free Squad Tool · Zero Login
              </p>
              <h1 className="mt-2 font-display text-3xl font-bold tracking-[-0.03em] text-foreground sm:text-5xl">
                Turf squad cost splitter &amp; UPI card
              </h1>
              <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
                Enter the slot price, add ball or water extras, pick how many teammates showed up, and
                send one clean per-player WhatsApp split message.
              </p>
            </header>
          </div>

          <section aria-labelledby="how-to-split-heading" className="grid gap-3 sm:grid-cols-3">
            <h2 id="how-to-split-heading" className="sr-only">
              How to use the squad cost splitter
            </h2>
            {HOW_TO_STEPS.map((item) => (
              <div key={item.step} className="rounded-2xl border border-border bg-card p-4">
                <span className="inline-flex size-7 items-center justify-center rounded-full bg-primary/10 text-xs font-extrabold text-primary">
                  {item.step}
                </span>
                <h3 className="mt-2.5 font-display text-sm font-bold text-foreground">{item.title}</h3>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{item.body}</p>
              </div>
            ))}
          </section>

          <SquadCostSplitterTool />

          <section aria-labelledby="splitter-faq-heading" className="rounded-2xl border border-border bg-card p-5 sm:p-6">
            <h2 id="splitter-faq-heading" className="font-display text-lg font-bold text-foreground">
              Squad cost splitter questions
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              {FAQS.map((faq) => (
                <div key={faq.q} className="space-y-1.5">
                  <p className="flex items-start gap-1.5 text-xs font-bold text-foreground">
                    <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
                    <span>{faq.q}</span>
                  </p>
                  <p className="pl-5 text-xs leading-5 text-muted-foreground">{faq.a}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="flex flex-col items-start justify-between gap-4 rounded-3xl bg-[#0B3D2E] p-6 text-white sm:flex-row sm:items-center sm:p-8">
            <div>
              <h2 className="font-display text-xl font-bold sm:text-2xl">
                Own a turf? Give every captain this split card automatically.
              </h2>
              <p className="mt-1 text-sm text-white/80">
                Every BookTurfly booking pass includes built-in Squad IN/OUT RSVP and WhatsApp sharing at 0% commission.
              </p>
            </div>
            <Link
              href="/owner/signup"
              className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-xl bg-[#4ADE80] px-5 text-sm font-extrabold text-[#062118] hover:brightness-105"
            >
              Start your turf site <ArrowRight className="size-4" aria-hidden />
            </Link>
          </section>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}

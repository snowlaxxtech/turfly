import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { PublicFooter, PublicNavbar } from '@/components/common/Chrome';
import { TournamentBracketTool } from '@/components/tools/TournamentBracketTool';
import { getGuardContext } from '@/lib/auth/guards';
import { breadcrumbJsonLd, buildFaqJsonLd, SITE_NAME } from '@/lib/seo';

export const dynamic = 'force-dynamic';

const TITLE = 'Box Cricket Tournament Bracket Maker';
const DESCRIPTION =
  'Generate random 4, 8, or 16-team knockout brackets for box cricket and 5v5 turf tournaments. Print a poster or share fixtures on WhatsApp.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/tools/tournament-bracket' },
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    url: '/tools/tournament-bracket',
    title: `${TITLE} | ${SITE_NAME}`,
    description: DESCRIPTION,
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Box Cricket Tournament Bracket Maker' }],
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
    title: 'Choose 4, 8, or 16 teams',
    body: 'Enter your tournament title, turf name, entry fee per team, and replace the sample names with your registered squads.',
  },
  {
    step: '2',
    title: 'Shuffle a fair knockout draw',
    body: 'Tap Shuffle Draw to randomize Round 1 matchups live in front of captains. Quarter-finals, semi-finals, and the final update automatically.',
  },
  {
    step: '3',
    title: 'Print or share on WhatsApp',
    body: 'Tap Print / Save PDF to put the bracket up at your dugout, or tap WhatsApp Fixtures to post Round 1 pairings to your captains group.',
  },
];

const FAQS = [
  {
    q: 'Does this tool require login or save team data?',
    a: 'No. The bracket generator runs 100% locally in your browser with zero signup required.',
  },
  {
    q: 'Can I use it for 5v5 football or pickleball knockouts?',
    a: 'Yes. Any 4, 8, or 16-team knockout tournament works, including box cricket, 5v5 football, futsal, and badminton doubles.',
  },
  {
    q: 'How does the entry-fee pool calculation work?',
    a: 'It multiplies your per-team entry fee by the selected bracket size (4, 8, or 16 teams) so you can quickly plan winner prizes and turf slot costs.',
  },
];

export default async function TournamentBracketPage() {
  const ctx = await getGuardContext();
  const faqSchema = buildFaqJsonLd(FAQS.map((f) => ({ question: f.q, answer: f.a })));

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd('/tools/tournament-bracket')).replace(/</g, '\\u003c'),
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
                Free Turf Organizer Tool · Zero Login
              </p>
              <h1 className="mt-2 font-display text-3xl font-bold tracking-[-0.03em] text-foreground sm:text-5xl">
                Box cricket tournament bracket generator
              </h1>
              <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
                Randomize 4, 8, or 16 teams, calculate your entry-fee pool, print a matchday poster,
                or share Round 1 fixtures directly to captains on WhatsApp.
              </p>
            </header>
          </div>

          <section aria-labelledby="how-to-bracket-heading" className="grid gap-3 sm:grid-cols-3">
            <h2 id="how-to-bracket-heading" className="sr-only">
              How to use the tournament bracket generator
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

          <TournamentBracketTool />

          <section aria-labelledby="bracket-faq-heading" className="rounded-2xl border border-border bg-card p-5 sm:p-6">
            <h2 id="bracket-faq-heading" className="font-display text-lg font-bold text-foreground">
              Tournament bracket questions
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
                Running weekend tournaments at your turf?
              </h2>
              <p className="mt-1 text-sm text-white/80">
                Block tournament hours on one live calendar and accept direct 0% commission UPI slot bookings all week.
              </p>
            </div>
            <Link
              href="/owner/signup"
              className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-xl bg-[#4ADE80] px-5 text-sm font-extrabold text-[#062118] hover:brightness-105"
            >
              Launch your turf site <ArrowRight className="size-4" aria-hidden />
            </Link>
          </section>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}

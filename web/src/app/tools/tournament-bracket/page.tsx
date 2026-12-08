import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PublicFooter, PublicNavbar } from '@/components/common/Chrome';
import { TournamentBracketTool } from '@/components/tools/TournamentBracketTool';
import { breadcrumbJsonLd, SITE_NAME } from '@/lib/seo';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Free Box Cricket Tournament Bracket Generator (4, 8, 16 Teams)',
  description:
    'Generate random 4, 8, or 16-team knockout fixtures for box cricket and 5v5 turf tournaments in seconds. Free browser tool with WhatsApp share and print poster.',
  alternates: { canonical: '/tools/tournament-bracket' },
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    url: '/tools/tournament-bracket',
    title: `Free Box Cricket Tournament Bracket Generator | ${SITE_NAME}`,
    description: 'Create printable and WhatsApp-ready knockout brackets for Indian turf tournaments with zero signup.',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Box Cricket Tournament Bracket Generator' }],
  },
};

export default function TournamentBracketPage() {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd('/tools/tournament-bracket')).replace(/</g, '\\u003c'),
        }}
      />
      <PublicNavbar user={null} />

      <main id="main-content" className="flex-1 py-10 sm:py-14">
        <div className="container-wide max-w-5xl space-y-8">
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

          <TournamentBracketTool />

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

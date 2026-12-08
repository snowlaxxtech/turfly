import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PublicFooter, PublicNavbar } from '@/components/common/Chrome';
import { SquadCostSplitterTool } from '@/components/tools/SquadCostSplitterTool';
import { breadcrumbJsonLd, SITE_NAME } from '@/lib/seo';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Free Turf Squad Cost Splitter & WhatsApp UPI Calculator',
  description:
    'Split box cricket, 5v5 football, or pickleball turf slot costs per player in seconds. Copy a WhatsApp squad split card with optional captain UPI ID.',
  alternates: { canonical: '/tools/squad-cost-splitter' },
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    url: '/tools/squad-cost-splitter',
    title: `Free Turf Squad Cost Splitter | ${SITE_NAME}`,
    description: 'Split turf slot cost + extras across 2 to 24 players and share a ready-to-forward WhatsApp card.',
    images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: 'Turf Squad Cost Splitter' }],
  },
};

export default function SquadCostSplitterPage() {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd('/tools/squad-cost-splitter')).replace(/</g, '\\u003c'),
        }}
      />
      <PublicNavbar user={null} />

      <main id="main-content" className="flex-1 py-10 sm:py-14">
        <div className="container-wide max-w-5xl space-y-8">
          <header className="max-w-3xl">
            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-primary">
              Free Squad Tool · Zero Login
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-[-0.03em] text-foreground sm:text-5xl">
              Turf squad cost splitter
            </h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
              Enter the slot price, add ball or water extras, pick how many teammates showed up, and
              send one clean per-player WhatsApp split message.
            </p>
          </header>

          <SquadCostSplitterTool />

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

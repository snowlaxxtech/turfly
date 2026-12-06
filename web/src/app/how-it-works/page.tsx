import Link from 'next/link';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { PublicNavbar, PublicFooter } from '@/components/common/Chrome';
import { getGuardContext } from '@/lib/auth/guards';
import { HowItWorksFilm } from '@/components/marketing/HowItWorksFilm';
import { breadcrumbJsonLd } from '@/lib/seo';

export const metadata = {
  title: 'How BookTurfly works',
  description:
    'See how a venue shares its own booking link and how players open it, hold a slot, pay via UPI or at venue and get a pass. Owners run the schedule from one console.',
  alternates: { canonical: '/how-it-works' },
  openGraph: {
    title: 'How BookTurfly works',
    description:
      'How a venue shares its booking link, and how players book directly with that venue.',
    url: '/how-it-works',
    images: [{ url: '/brand/turfly-og.png', width: 1200, height: 630, alt: 'BookTurfly' }],
  },
  twitter: { card: 'summary_large_image', images: ['/brand/turfly-og.png'] },
  robots: { index: true, follow: true },
};

const PLAYER_STEPS = [
  {
    step: 'Step 1',
    title: 'Open the venue link',
    body: 'Players tap your link on Google Maps, Instagram or WhatsApp and land straight on your turf website with live courts, hours and rates.',
  },
  {
    step: 'Step 2',
    title: 'Hold a live slot for 10 minutes',
    body: 'Availability comes straight from Postgres. Picking a slot locks it for 10 minutes while the player confirms details with zero double bookings.',
  },
  {
    step: 'Step 3',
    title: 'Pay directly and receive a pass',
    body: 'Players pay via GPay, PhonePe or Paytm straight to your merchant account, or reserve with Pay at Venue. A booking pass is ready to share in seconds.',
  },
];

export default async function HowItWorksPage() {
  const ctx = await getGuardContext();

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbJsonLd('/how-it-works')).replace(/</g, '\\u003c'),
        }}
      />
      <PublicNavbar user={ctx.user} />

      <main id="main-content" className="flex-1">
        {/* Editorial Hero */}
        <section className="border-b border-border bg-background py-12 sm:py-16 lg:py-20">
          <div className="container-wide max-w-3xl">
            <h1 className="font-display text-4xl font-semibold leading-[1.05] tracking-[-0.035em] text-foreground sm:text-5xl">
              From a venue link to first whistle,
              <span className="mt-1.5 block font-serif font-normal italic text-primary">
                without a single phone call.
              </span>
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-muted-foreground">
              BookTurfly gives every turf its own mobile booking website and one live calendar. Here
              is exactly how it runs from setup to kickoff.
            </p>
          </div>
        </section>

        {/* Interactive Walkthrough Film */}
        <section className="border-b border-border bg-card py-14 sm:py-20">
          <div className="container-wide">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-semibold tracking-[-0.03em] text-foreground sm:text-3xl">
                Interactive owner walkthrough
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Play the sequence, jump between steps, or pause on the part that matters to your
                front desk.
              </p>
            </div>
            <div className="mt-7">
              <HowItWorksFilm />
            </div>
          </div>
        </section>

        {/* Player Booking Flow */}
        <section className="bg-background py-16 sm:py-20">
          <div className="container-wide">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-semibold tracking-[-0.03em] text-foreground sm:text-3xl">
                What happens when a player taps your link
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                No app download required. Fast on mobile data in Chrome, Safari and Instagram
                in-app browsers.
              </p>
            </div>

            <div className="mt-10 grid gap-8 border-t border-border pt-10 md:grid-cols-3">
              {PLAYER_STEPS.map((item) => (
                <div key={item.title}>
                  <p className="text-xs font-semibold text-primary">{item.step}</p>
                  <h3 className="mt-2 font-display text-lg font-semibold tracking-[-0.02em] text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.body}</p>
                </div>
              ))}
            </div>

            <div className="mt-12 flex items-start gap-3.5 rounded-2xl border border-primary/25 bg-card p-6">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
              <div>
                <h3 className="font-display text-base font-semibold text-foreground">
                  Why double-booking is blocked at the database level
                </h3>
                <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                  Every hold and confirmed booking lives in Postgres with a time-range exclusion
                  constraint per physical court. If two teams tap the 8:00 PM Friday slot at the
                  exact same millisecond, one succeeds and the other sees a clear slot-taken notice.
                </p>
              </div>
            </div>

            <div className="mt-12 flex flex-col items-start justify-between gap-6 rounded-3xl bg-[#0F172A] p-7 text-white sm:flex-row sm:items-center sm:p-9">
              <div>
                <h2 className="font-display text-2xl font-semibold tracking-[-0.02em]">
                  Ready to try it for your turf?
                </h2>
                <p className="mt-1.5 text-sm text-slate-300">
                  Test your turf name live or open your owner account in a couple of minutes.
                </p>
              </div>
              <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                <Link
                  href="/owner/signup"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  Get your turf online <ArrowRight className="size-4" aria-hidden />
                </Link>
                <Link
                  href="/#live-preview"
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/25 px-5 text-sm font-semibold text-white hover:bg-white/10"
                >
                  Preview your turf site
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}

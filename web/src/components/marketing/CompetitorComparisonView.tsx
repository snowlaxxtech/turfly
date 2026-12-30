import Link from 'next/link';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Info,
  Minus,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { PublicFooter, PublicNavbar } from '@/components/common/Chrome';
import { CommissionCalculator } from '@/components/marketing/CommissionCalculator';
import { resolveAppUrl } from '@/lib/app-url';
import {
  breadcrumbJsonLd,
  buildFaqJsonLd,
  buildSoftwareApplicationJsonLd,
} from '@/lib/seo';
import { getPeerCompetitors, type CompetitorProfile } from '@/lib/seo/competitors';
import { BRAND_CONFIG } from '@/config/brand';
import { annualMonthlyEquivalent, formatInr, SITE_CONFIG } from '@/lib/site-config';

export interface CompetitorComparisonViewProps {
  profile: CompetitorProfile;
}

export function CompetitorComparisonView({ profile }: CompetitorComparisonViewProps) {
  const appUrl = resolveAppUrl();
  const breadcrumbs = breadcrumbJsonLd(profile.vsPath, appUrl);
  const softwareJsonLd = {
    ...buildSoftwareApplicationJsonLd(appUrl),
    url: `${appUrl}${profile.vsPath}`,
  };
  const faqJsonLd = buildFaqJsonLd([...profile.vsFaqs]);
  const peers = getPeerCompetitors(profile.slug);

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground">
      <PublicNavbar user={null} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbs).replace(/</g, '\\u003c'),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(softwareJsonLd).replace(/</g, '\\u003c'),
        }}
      />
      {faqJsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(faqJsonLd).replace(/</g, '\\u003c'),
          }}
        />
      ) : null}

      <main id="main-content" className="flex-1">
        {/* Hero */}
        <section className="border-b border-border bg-background py-12 sm:py-18">
          <div className="container-wide max-w-5xl">
            <nav
              aria-label="Breadcrumb"
              className="mb-5 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-muted-foreground"
            >
              <Link href="/" className="inline-flex min-h-11 items-center hover:text-primary">
                Home
              </Link>
              <ChevronRight className="size-3.5 text-muted-foreground/70" aria-hidden />
              <Link
                href="/compare/commission-vs-flat-fee"
                className="inline-flex min-h-11 items-center hover:text-primary"
              >
                Compare
              </Link>
              <ChevronRight className="size-3.5 text-muted-foreground/70" aria-hidden />
              <span aria-current="page" className="text-foreground">
                BookTurfly vs {profile.name}
              </span>
            </nav>

            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-primary">
              <Scale className="size-3.5" aria-hidden />
              Fair comparison for Indian turf owners
            </p>
            <h1 className="mt-3 max-w-4xl font-display text-4xl font-bold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-5xl">
              {profile.vsHeadlinePrefix}
              <span className="font-serif font-normal italic text-primary">
                {profile.vsHeadlineItalic}
              </span>
            </h1>
            <p className="mt-4 max-w-3xl text-base leading-7 text-muted-foreground">
              {profile.vsHeroSummary}
            </p>

            {/* Accuracy disclosure */}
            <div className="mt-6 flex items-start gap-3 rounded-2xl border border-primary/25 bg-primary/[0.06] p-4 text-xs leading-6 text-foreground sm:text-[13px]">
              <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <p>{profile.termsDisclaimer}</p>
            </div>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/owner/signup"
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Create your 0% commission site <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href={profile.pricingPath}
                className="inline-flex min-h-12 items-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
              >
                See {profile.name} pricing breakdown
              </Link>
            </div>
          </div>
        </section>

        {/* Interactive break-even calculator */}
        <section className="container-wide max-w-5xl py-12 sm:py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
              Interactive fee math
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">
              Compare your exact {profile.name} partner rate against{' '}
              {BRAND_CONFIG.showPublicPricing
                ? `${formatInr(SITE_CONFIG.pricePerMonth)}/month`
                : '0%-commission direct booking'}
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Because {profile.name} partner commissions vary by venue contract, enter your negotiated percentage below to see your true monthly savings and break-even booking count.
            </p>
          </div>
          <div className="mt-6">
            <CommissionCalculator
              defaultBookings={profile.defaultBookings}
              defaultAverage={profile.defaultAverage}
              defaultCommission={profile.defaultCommission}
              competitorLabel={profile.name}
              rateHint={profile.calculatorHint}
            />
          </div>
        </section>

        {/* Side-by-side comparison */}
        <section className="border-y border-border bg-card py-12 sm:py-16">
          <div className="container-wide max-w-5xl">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                Feature-by-feature breakdown
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">
                BookTurfly vs {profile.name}: what changes for your venue
              </h2>
            </div>

            {/* Mobile stacked cards */}
            <div className="mt-6 grid gap-3 md:hidden">
              {profile.comparisonRows.map((row) => (
                <div
                  key={row.feature}
                  className="rounded-2xl border border-border bg-secondary/45 p-4"
                >
                  <p className="text-sm font-bold text-foreground">{row.feature}</p>
                  <div className="mt-3 space-y-2.5 text-xs leading-5">
                    <div className="flex items-start gap-2 text-muted-foreground">
                      <Minus
                        className="mt-0.5 size-3.5 shrink-0 text-muted-foreground/70"
                        aria-hidden
                      />
                      <span>
                        <strong className="font-semibold text-foreground">
                          {profile.name}:
                        </strong>{' '}
                        {row.competitor}
                      </span>
                    </div>
                    <div className="flex items-start gap-2 rounded-xl bg-primary/10 p-2.5 font-medium text-foreground">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                      <span>
                        <strong className="font-bold text-primary">BookTurfly:</strong>{' '}
                        {row.bookturfly}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="mt-7 hidden overflow-hidden rounded-3xl border border-border bg-card md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-secondary/50">
                    <th className="w-[24%] p-4 text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">
                      What matters
                    </th>
                    <th className="w-[36%] p-4 text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">
                      {profile.name}
                    </th>
                    <th className="w-[40%] p-4 text-xs font-bold uppercase tracking-[0.08em] text-primary">
                      BookTurfly (
                      {BRAND_CONFIG.showPublicPricing
                        ? `${formatInr(SITE_CONFIG.pricePerMonth)}/mo flat`
                        : '0% commission plan'}
                      )
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {profile.comparisonRows.map((row) => (
                    <tr key={row.feature}>
                      <th scope="row" className="p-4 align-top font-semibold text-foreground">
                        {row.feature}
                      </th>
                      <td className="p-4 align-top text-muted-foreground">
                        <span className="inline-flex items-start gap-2">
                          <Minus
                            className="mt-1 size-3.5 shrink-0 text-muted-foreground/70"
                            aria-hidden
                          />
                          <span>{row.competitor}</span>
                        </span>
                      </td>
                      <td className="bg-primary/[0.06] p-4 align-top font-medium text-foreground">
                        <span className="inline-flex items-start gap-2">
                          <Check className="mt-1 size-4 shrink-0 text-primary" aria-hidden />
                          <span>{row.bookturfly}</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Fair "When each fits" */}
        <section className="container-wide max-w-5xl py-12 sm:py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
              Honest recommendation
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">
              When {profile.name} makes sense vs when BookTurfly fits better
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Most profitable Indian turfs do not treat this as all-or-nothing. Use discovery channels strictly where they bring net-new players, and own every repeat booking directly.
            </p>
          </div>

          <div className="mt-7 grid gap-5 md:grid-cols-2">
            <div className="rounded-3xl border border-border bg-card p-6 sm:p-7">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
                Where {profile.name} fits well
              </p>
              <ul className="mt-4 space-y-3 text-sm leading-6 text-muted-foreground">
                {profile.whereCompetitorFits.map((point) => (
                  <li key={point} className="flex items-start gap-2.5">
                    <ShieldCheck
                      className="mt-1 size-4 shrink-0 text-muted-foreground"
                      aria-hidden
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-3xl border border-primary/30 bg-primary/[0.06] p-6 sm:p-7">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-primary">
                Where BookTurfly wins for your margins
              </p>
              <ul className="mt-4 space-y-3 text-sm leading-6 text-foreground">
                {profile.whereBookTurflyFits.map((point) => (
                  <li key={point} className="flex items-start gap-2.5">
                    <Check className="mt-1 size-4 shrink-0 text-primary" aria-hidden />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* 30-day hybrid migration plan */}
        <section className="border-y border-border bg-card py-12 sm:py-16">
          <div className="container-wide max-w-5xl">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                Zero-disruption switch
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">
                How turf owners move repeat bookings off {profile.name} in 30 days
              </h2>
            </div>

            <ol className="mt-7 grid gap-4 sm:grid-cols-2">
              {profile.migrationSteps.map((step, index) => (
                <li
                  key={step.title}
                  className="rounded-3xl border border-border bg-background p-6"
                >
                  <span className="inline-flex size-9 items-center justify-center rounded-full bg-primary font-display text-xs font-bold text-primary-foreground">
                    0{index + 1}
                  </span>
                  <h3 className="mt-4 font-display text-lg font-bold leading-snug text-foreground">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.detail}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* FAQs + Cross-links + CTA */}
        <section className="container-wide max-w-4xl py-12 sm:py-16">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
            Owner FAQ
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">
            Common questions about BookTurfly vs {profile.name}
          </h2>
          <div className="mt-6 divide-y divide-border rounded-3xl border border-border bg-card px-5 sm:px-7">
            {profile.vsFaqs.map((faq, idx) => (
              <details key={faq.question} className="group py-4" open={idx === 0}>
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-left text-sm font-bold text-foreground sm:text-base [&::-webkit-details-marker]:hidden">
                  <span>{faq.question}</span>
                  <ChevronDown
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                    aria-hidden
                  />
                </summary>
                <p className="pb-1 pt-2 text-sm leading-7 text-muted-foreground">{faq.answer}</p>
              </details>
            ))}
          </div>

          {/* Related comparison links */}
          <div className="mt-10 rounded-3xl border border-border bg-card p-6">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-primary">
              More pricing &amp; comparison guides
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <Link
                href={profile.pricingPath}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-background px-4 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
              >
                {profile.name} pricing breakdown <ArrowRight className="size-3.5" aria-hidden />
              </Link>
              {peers.map((peer) => (
                <Link
                  key={peer.vsPath}
                  href={peer.vsPath}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-background px-4 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                >
                  BookTurfly vs {peer.name} <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              ))}
              {peers.map((peer) => (
                <Link
                  key={peer.pricingPath}
                  href={peer.pricingPath}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-background px-4 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                >
                  {peer.name} pricing guide <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              ))}
              <Link
                href="/compare/commission-vs-flat-fee"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-background px-4 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
              >
                Commission vs flat fee overview <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </div>
          </div>

          {/* Closing CTA */}
          <div className="mt-10 rounded-3xl bg-[#0F172A] p-7 text-white sm:p-9">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#4ADE80]">
              {BRAND_CONFIG.showPublicPricing
                ? `0% BookTurfly commission · ${formatInr(SITE_CONFIG.pricePerMonth)}/mo or ${formatInr(annualMonthlyEquivalent())}/mo annual`
                : '0% BookTurfly commission · Custom onboarding plan'}
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-white sm:text-3xl">
              Switch from {profile.name} in 2-3 hours.
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">
              Create unlimited free venue drafts, test your live mobile calendar, and publish your branded booking site with direct Razorpay payouts or Pay at Venue.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/owner/signup"
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Get my turf online <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href="/#live-preview"
                className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/25 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              >
                Preview my turf site
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}

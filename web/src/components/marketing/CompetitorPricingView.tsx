import Link from 'next/link';
import {
  ArrowRight,
  Calculator,
  Check,
  ChevronDown,
  ChevronRight,
  Info,
  Minus,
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

export interface CompetitorPricingViewProps {
  profile: CompetitorProfile;
}

export function CompetitorPricingView({ profile }: CompetitorPricingViewProps) {
  const appUrl = resolveAppUrl();
  const breadcrumbs = breadcrumbJsonLd(profile.pricingPath, appUrl);
  const softwareJsonLd = {
    ...buildSoftwareApplicationJsonLd(appUrl),
    url: `${appUrl}${profile.pricingPath}`,
  };
  const faqJsonLd = buildFaqJsonLd([...profile.pricingFaqs]);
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
                {profile.name} pricing for turf owners
              </span>
            </nav>

            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-primary">
              <Calculator className="size-3.5" aria-hidden />
              2026 turf owner cost guide
            </p>
            <h1 className="mt-3 max-w-4xl font-display text-4xl font-bold leading-[1.06] tracking-[-0.03em] text-foreground sm:text-5xl">
              {profile.pricingHeadlinePrefix}
              <span className="font-serif font-normal italic text-primary">
                {profile.pricingHeadlineItalic}
              </span>
            </h1>
            <p className="mt-4 max-w-3xl text-base leading-7 text-muted-foreground">
              {profile.pricingHeroSummary}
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
                {BRAND_CONFIG.showPublicPricing
                  ? `Launch at ${formatInr(SITE_CONFIG.pricePerMonth)}/mo flat`
                  : 'Get my custom 0%-commission setup'}{' '}
                <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link
                href={profile.vsPath}
                className="inline-flex min-h-12 items-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
              >
                Read full BookTurfly vs {profile.name} comparison
              </Link>
            </div>
          </div>
        </section>

        {/* Interactive Calculator */}
        <section className="container-wide max-w-5xl py-12 sm:py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
              Enter your partner rate
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">
              Calculate your real monthly cost on {profile.name}
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Plug in your negotiated {profile.name} partner percentage, monthly slot volume, and average hourly price to see your annual difference against BookTurfly.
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

        {/* 4 Cost Components */}
        <section className="border-y border-border bg-card py-12 sm:py-16">
          <div className="container-wide max-w-5xl">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                Cost anatomy
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">
                {profile.name} cost factors for turf owners
              </h2>
            </div>

            <div className="mt-7 grid gap-4 sm:grid-cols-2">
              {profile.pricingComponents.map((item) => (
                <div
                  key={item.title}
                  className="rounded-3xl border border-border bg-background p-6"
                >
                  <span className="inline-flex rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-primary">
                    {item.tag}
                  </span>
                  <h3 className="mt-3.5 font-display text-lg font-bold text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Illustrative Volume Scenarios Table */}
        <section className="container-wide max-w-5xl py-12 sm:py-16">
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
              Illustrative annual scenarios
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">
              {BRAND_CONFIG.showPublicPricing
                ? `10%-15% ${profile.name} fees vs flat ${formatInr(SITE_CONFIG.pricePerMonth)}/mo`
                : `10%-15% ${profile.name} fees vs 0%-commission direct software`}
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Actual {profile.name} terms vary by venue negotiation. These examples illustrate how percentage fees compound as your turf occupancy grows while a flat plan stays fixed.
            </p>
          </div>

          {/* Mobile cards */}
          <div className="mt-6 grid gap-3 md:hidden">
            {profile.volumeScenarios.map((scenario) => {
              const gross = scenario.monthlySlots * scenario.avgSlotInr;
              const lowFee = Math.round((gross * scenario.lowRatePercent) / 100);
              const highFee = Math.round((gross * scenario.highRatePercent) / 100);
              const annualLowSave = (lowFee - SITE_CONFIG.pricePerMonth) * 12;
              const annualHighSave = (highFee - SITE_CONFIG.pricePerMonth) * 12;
              return (
                <div
                  key={scenario.label}
                  className="rounded-2xl border border-border bg-card p-4"
                >
                  <p className="font-display text-base font-bold text-foreground">
                    {scenario.label}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {scenario.monthlySlots} slots/mo at {formatInr(scenario.avgSlotInr)} avg (
                    {formatInr(gross)}/mo gross)
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl bg-secondary/50 p-3">
                      <p className="text-[11px] text-muted-foreground">
                        Illustrative {scenario.lowRatePercent}%-{scenario.highRatePercent}% fee
                      </p>
                      <p className="mt-1 font-bold tabular-nums text-foreground">
                        {formatInr(lowFee)} - {formatInr(highFee)}/mo
                      </p>
                    </div>
                    <div className="rounded-xl bg-primary/10 p-3">
                      <p className="text-[11px] text-primary">
                        {BRAND_CONFIG.showPublicPricing ? 'BookTurfly flat' : 'Illustrative flat'}
                      </p>
                      <p className="mt-1 font-bold tabular-nums text-primary">
                        {BRAND_CONFIG.showPublicPricing
                          ? `${formatInr(SITE_CONFIG.pricePerMonth)}/mo`
                          : '0% booking cut'}
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 text-xs font-bold text-foreground">
                    {BRAND_CONFIG.showPublicPricing ? 'Annual difference kept: ' : 'Commission drained annually: '}
                    <span className="tabular-nums text-primary">
                      {BRAND_CONFIG.showPublicPricing
                        ? `${formatInr(annualLowSave)} - ${formatInr(annualHighSave)}/year`
                        : `${formatInr(lowFee * 12)} - ${formatInr(highFee * 12)}/year`}
                    </span>
                  </p>
                </div>
              );
            })}
          </div>

          {/* Desktop table */}
          <div className="mt-7 hidden overflow-hidden rounded-3xl border border-border bg-card md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary/50">
                  <th className="p-4 text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">
                    Venue volume
                  </th>
                  <th className="p-4 text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">
                    Monthly gross
                  </th>
                  <th className="p-4 text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">
                    Illustrative 10%-15% fee
                  </th>
                  <th className="p-4 text-xs font-bold uppercase tracking-[0.08em] text-primary">
                    BookTurfly flat fee
                  </th>
                  <th className="p-4 text-xs font-bold uppercase tracking-[0.08em] text-primary">
                    Annual difference kept
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border tabular-nums">
                {profile.volumeScenarios.map((scenario) => {
                  const gross = scenario.monthlySlots * scenario.avgSlotInr;
                  const lowFee = Math.round((gross * scenario.lowRatePercent) / 100);
                  const highFee = Math.round((gross * scenario.highRatePercent) / 100);
                  const annualLowSave = (lowFee - SITE_CONFIG.pricePerMonth) * 12;
                  const annualHighSave = (highFee - SITE_CONFIG.pricePerMonth) * 12;
                  return (
                    <tr key={scenario.label}>
                      <th scope="row" className="p-4 font-semibold text-foreground">
                        {scenario.label}
                        <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                          {scenario.monthlySlots} slots/mo at {formatInr(scenario.avgSlotInr)} avg
                        </span>
                      </th>
                      <td className="p-4 text-muted-foreground">{formatInr(gross)}/mo</td>
                      <td className="p-4 text-muted-foreground">
                        {formatInr(lowFee)} - {formatInr(highFee)}/mo
                      </td>
                      <td className="bg-primary/[0.06] p-4 font-bold text-primary">
                        {BRAND_CONFIG.showPublicPricing
                          ? `${formatInr(SITE_CONFIG.pricePerMonth)}/mo`
                          : '0% booking cut'}
                      </td>
                      <td className="bg-primary/[0.06] p-4 font-bold text-foreground">
                        {BRAND_CONFIG.showPublicPricing
                          ? `${formatInr(annualLowSave)} - ${formatInr(annualHighSave)}/yr`
                          : `${formatInr(lowFee * 12)} - ${formatInr(highFee * 12)}/yr`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Published vs Negotiated Terms */}
        <section className="border-y border-border bg-card py-12 sm:py-16">
          <div className="container-wide max-w-5xl">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                Rate card clarity
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">
                {profile.name} quotes vs BookTurfly flat pricing
              </h2>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {profile.publishedVsNegotiated.map((item) => (
                <div
                  key={item.aspect}
                  className="rounded-2xl border border-border bg-background p-5"
                >
                  <p className="text-sm font-bold text-foreground">{item.aspect}</p>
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
                        {item.competitor}
                      </span>
                    </div>
                    <div className="flex items-start gap-2 rounded-xl bg-primary/10 p-2.5 font-medium text-foreground">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                      <span>
                        <strong className="font-bold text-primary">BookTurfly:</strong>{' '}
                        {item.bookturfly}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQs + Related Links + CTA */}
        <section className="container-wide max-w-4xl py-12 sm:py-16">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
            Pricing FAQ
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">
            Common questions on {profile.name} pricing and switching
          </h2>
          <div className="mt-6 divide-y divide-border rounded-3xl border border-border bg-card px-5 sm:px-7">
            {profile.pricingFaqs.map((faq, idx) => (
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

          <div className="mt-10 rounded-3xl border border-border bg-card p-6">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-primary">
              Continue comparing
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <Link
                href={profile.vsPath}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-background px-4 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
              >
                BookTurfly vs {profile.name} <ArrowRight className="size-3.5" aria-hidden />
              </Link>
              {peers.map((peer) => (
                <Link
                  key={peer.pricingPath}
                  href={peer.pricingPath}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-background px-4 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                >
                  {peer.name} pricing guide <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              ))}
              {peers.map((peer) => (
                <Link
                  key={peer.vsPath}
                  href={peer.vsPath}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-background px-4 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                >
                  BookTurfly vs {peer.name} <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              ))}
              <Link
                href="/compare/commission-vs-flat-fee"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-background px-4 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
              >
                Commission vs flat fee <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </div>
          </div>

          <div className="mt-10 rounded-3xl bg-[#0F172A] p-7 text-white sm:p-9">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#4ADE80]">
              {BRAND_CONFIG.showPublicPricing
                ? `Flat ${formatInr(SITE_CONFIG.pricePerMonth)}/mo · ${formatInr(SITE_CONFIG.annualPrice)}/yr (${formatInr(annualMonthlyEquivalent())}/mo)`
                : '0% booking commission · Custom flat onboarding quote'}
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-[-0.02em] text-white sm:text-3xl">
              Keep 100% of repeat bookings outside {profile.name}.
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">
              Start free with unlimited venue drafts and launch your branded booking site with 5-minute UPI holds and direct Razorpay payouts in 2-3 hours.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/owner/signup"
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Create your turf website <ArrowRight className="size-4" aria-hidden />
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

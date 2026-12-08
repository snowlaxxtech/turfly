'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { TrackedCtaLink } from '@/components/home/HomeTrackers';
import {
  annualMonthlyEquivalent,
  annualSaving,
  calculatePlanMonthlyInr,
  formatInr,
  PRICING_TIERS,
  SITE_CONFIG,
} from '@/lib/site-config';
import { cn } from '@/lib/utils';

const SLOT_RATES = [1000, 1200, 1500] as const;

const PLAN_FEATURES = [
  '1 venue · 1-3 courts (scales cleanly to 4-9 courts at ₹2,499/mo)',
  'Branded booking website + 360 tour & Google Maps embed',
  '5-minute active UPI holds & 35% advance / Pay at Venue',
  'Online, phone and walk-in bookings in one weekly grid',
  'Same-day launch (2-3 hours) & full data export anytime',
];

export function HomePricingSavings() {
  const [monthlyBookings, setMonthlyBookings] = React.useState(160);
  const [slotRate, setSlotRate] = React.useState<(typeof SLOT_RATES)[number]>(1000);
  const [billing, setBilling] = React.useState<'monthly' | 'annual'>('monthly');

  const monthlyGmv = monthlyBookings * slotRate;
  const commissionCost = Math.round(monthlyGmv * 0.15);
  const effectiveTurflyMonthly =
    billing === 'annual' ? annualMonthlyEquivalent() : SITE_CONFIG.pricePerMonth;
  const monthlySaved = Math.max(0, commissionCost - effectiveTurflyMonthly);
  const yearlySaved = monthlySaved * 12;

  const isAnnual = billing === 'annual';

  return (
    <div className="grid gap-10 lg:grid-cols-[1.08fr_0.92fr] lg:items-start lg:gap-14">
      {/* Left: Calm interactive commission ledger */}
      <div>
        <h2 className="font-display text-3xl font-semibold leading-tight tracking-[-0.03em] text-foreground sm:text-4xl">
          Stop paying 15% on teams who already know your turf.
        </h2>
        <p className="mt-3 max-w-lg text-base leading-7 text-muted-foreground">
          Adjust your monthly slots to compare what a marketplace commission takes versus a flat BookTurfly plan.
        </p>

        <div className="mt-8 rounded-2xl border border-border bg-secondary/45 p-5 sm:p-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label htmlFor="monthly-slots-slider" className="text-sm font-semibold text-foreground">
              Monthly bookings
            </label>
            <span className="font-display text-2xl font-semibold tabular-nums text-primary">
              {monthlyBookings} slots
            </span>
          </div>

          <input
            id="monthly-slots-slider"
            type="range"
            min={40}
            max={300}
            step={10}
            value={monthlyBookings}
            onChange={(event) => setMonthlyBookings(Number(event.target.value))}
            className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-full bg-border accent-primary"
          />
          <div className="mt-1.5 flex justify-between text-[11px] tabular-nums text-muted-foreground">
            <span>40 / mo</span>
            <span>160 / mo</span>
            <span>300 / mo</span>
          </div>

          <div className="mt-5 flex flex-col gap-2.5 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs font-medium text-muted-foreground">Average hourly rate</span>
            <div className="grid w-full grid-cols-3 rounded-lg border border-border bg-background p-0.5 sm:inline-flex sm:w-auto">
              {SLOT_RATES.map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => setSlotRate(rate)}
                  className={cn(
                    'min-h-11 rounded-md px-3 text-xs font-semibold tabular-nums transition-colors sm:min-h-9',
                    slotRate === rate
                      ? 'bg-card text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {formatInr(rate)}
                </button>
              ))}
            </div>
          </div>

          <dl className="mt-6 space-y-3 border-t border-border pt-5 text-sm">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-muted-foreground">15% booking commission</dt>
              <dd className="font-semibold tabular-nums text-destructive">
                {formatInr(commissionCost)} / mo
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-muted-foreground">
                BookTurfly flat fee {isAnnual ? '(annual avg)' : ''}
              </dt>
              <dd className="font-semibold tabular-nums text-primary">
                {formatInr(effectiveTurflyMonthly)} / mo
              </dd>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-border pt-3.5">
              <dt className="font-semibold text-foreground">
                You save every month
                <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                  Plan costs {formatInr(effectiveTurflyMonthly)}/mo
                </span>
              </dt>
              <dd className="text-right">
                <span className="block font-display text-2xl font-semibold tracking-[-0.03em] tabular-nums text-primary">
                  {formatInr(monthlySaved)}/mo
                </span>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {formatInr(yearlySaved)} saved per year
                </span>
              </dd>
            </div>
          </dl>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-5 text-xs font-semibold text-primary">
          <Link href="/compare/commission-vs-flat-fee" className="inline-flex min-h-11 items-center gap-1 hover:underline">
            Full commission breakdown <ArrowRight className="size-3.5" aria-hidden />
          </Link>
          <Link href="/tools/turf-pricing-calculator" className="inline-flex min-h-11 items-center gap-1 text-muted-foreground hover:text-foreground hover:underline">
            Open pricing calculator
          </Link>
        </div>
      </div>

      {/* Right: Single clean pricing card with Monthly / Annual toggle */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-md sm:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <h3 className="font-display text-xl font-semibold text-foreground">One simple plan</h3>
          <div
            role="tablist"
            aria-label="Billing interval"
            className="grid w-full grid-cols-2 rounded-xl border border-border bg-secondary p-1 sm:inline-flex sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isAnnual}
              onClick={() => setBilling('monthly')}
              className={cn(
                'min-h-11 rounded-lg px-3 text-xs font-semibold transition-colors sm:min-h-9',
                !isAnnual ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Monthly
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isAnnual}
              onClick={() => setBilling('annual')}
              className={cn(
                'min-h-11 rounded-lg px-3 text-xs font-semibold transition-colors sm:min-h-9',
                isAnnual ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Annual · 2 mo free
            </button>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-baseline gap-2">
          <span className="font-display text-4xl font-semibold tracking-[-0.04em] tabular-nums text-foreground sm:text-5xl">
            {isAnnual ? formatInr(SITE_CONFIG.annualPrice) : formatInr(SITE_CONFIG.pricePerMonth)}
          </span>
          <span className="text-sm text-muted-foreground">
            {isAnnual ? '/ venue / year' : '/ venue / month'}
          </span>
          {isAnnual ? (
            <span className="text-sm tabular-nums text-muted-foreground/70 line-through">
              {formatInr(SITE_CONFIG.annualListPrice)}
            </span>
          ) : null}
        </div>

        <p className="mt-2 text-sm text-muted-foreground">
          {isAnnual
            ? `Works out to ${formatInr(annualMonthlyEquivalent())}/month. Save ${formatInr(annualSaving())} every year.`
            : 'Billed monthly. Cancel anytime before the next billing cycle.'}
        </p>

        <TrackedCtaLink
          href={isAnnual ? '/owner/signup?plan=annual' : '/owner/signup?plan=monthly'}
          event={isAnnual ? 'cta_start_annual' : 'cta_start_monthly'}
          location={isAnnual ? 'pricing_annual' : 'pricing_monthly'}
          size="lg"
          className="mt-6 min-h-12 w-full rounded-xl bg-primary text-primary-foreground hover:bg-primary/90"
        >
          {isAnnual ? `Start annual and save ${formatInr(annualSaving())}` : 'Start monthly'}{' '}
          <ArrowRight className="size-4" aria-hidden />
        </TrackedCtaLink>

        <ul className="mt-6 space-y-3 border-t border-border pt-6 text-sm text-foreground/90">
          {PLAN_FEATURES.map((feature) => (
            <li key={feature} className="flex items-start gap-2.5">
              <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <span>{feature}</span>
            </li>
          ))}
        </ul>

        <p className="mt-5 text-xs leading-5 text-muted-foreground">
          {SITE_CONFIG.showGstNote ? 'GST extra where applicable. ' : ''}
          BookTurfly takes 0% commission. Online UPI/card payments via your connected Razorpay merchant account carry the negotiated 0.8% + GST partner rate (vs 2.0% + GST published standard; effectively ~0.33% of full GMV on 35% advance bookings); Pay at Venue is free.
        </p>

        {/* Monotonic 3-Tier Strip */}
        <div className="mt-5 border-t border-border pt-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            Multi-court &amp; chain plans (0% commission on all tiers)
          </p>
          <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
            {PRICING_TIERS.map((tier) => {
              const sample10 = calculatePlanMonthlyInr(10, 4).monthlyInr;
              return (
                <div
                  key={tier.id}
                  className={cn(
                    'rounded-xl border p-2.5 text-xs',
                    tier.highlight
                      ? 'border-primary/35 bg-primary/[0.06]'
                      : 'border-border bg-secondary/40'
                  )}
                >
                  <p className="font-bold text-foreground">{tier.capacityLabel}</p>
                  <p className="mt-1 font-display text-sm font-bold tabular-nums text-primary">
                    {tier.id === 'enterprise'
                      ? `${formatInr(sample10)}/mo+`
                      : `${formatInr(tier.monthlyPriceInr)}/mo`}
                  </p>
                  <p className="mt-0.5 text-[10px] leading-4 text-muted-foreground">
                    {tier.id === 'enterprise'
                      ? `+₹${tier.extraCourtPriceInr}/court above 9 · capped ₹9,999`
                      : tier.annualPriceInr
                        ? `${formatInr(tier.annualPriceInr)}/yr (2 mo free)`
                        : ''}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

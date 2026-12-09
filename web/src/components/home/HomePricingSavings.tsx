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
  type PricingTier,
} from '@/lib/site-config';
import { cn } from '@/lib/utils';

const SLOT_RATES = [1000, 1200, 1500] as const;

export function HomePricingSavings() {
  const [monthlyBookings, setMonthlyBookings] = React.useState(160);
  const [slotRate, setSlotRate] = React.useState<(typeof SLOT_RATES)[number]>(1000);
  const [billing, setBilling] = React.useState<'monthly' | 'annual'>('monthly');
  const [selectedTierId, setSelectedTierId] = React.useState<PricingTier['id']>('core');

  const activeTier = PRICING_TIERS.find((t) => t.id === selectedTierId) ?? PRICING_TIERS[0];
  const isAnnual = billing === 'annual';

  const activeMonthlyPrice =
    activeTier.id === 'enterprise'
      ? calculatePlanMonthlyInr(10, 4).monthlyInr
      : activeTier.monthlyPriceInr;

  const activeAnnualPrice =
    activeTier.annualPriceInr ?? Math.round(activeMonthlyPrice * 12 * 0.85);

  const effectiveTurflyMonthly = isAnnual
    ? activeTier.id === 'core'
      ? annualMonthlyEquivalent()
      : Math.round(activeAnnualPrice / 12)
    : activeMonthlyPrice;

  const monthlyGmv = monthlyBookings * slotRate;
  const commissionCost = Math.round(monthlyGmv * 0.15);
  const monthlySaved = Math.max(0, commissionCost - effectiveTurflyMonthly);
  const yearlySaved = monthlySaved * 12;
  const annualPlanSaving =
    activeTier.id === 'core'
      ? annualSaving()
      : Math.max(0, activeMonthlyPrice * 12 - activeAnnualPrice);

  return (
    <div className="grid gap-10 lg:grid-cols-[1.06fr_0.94fr] lg:items-start lg:gap-14">
      {/* Left: Interactive Commission Savings Calculator */}
      <div>
        <h2 className="font-display text-3xl font-semibold leading-tight tracking-[-0.03em] text-foreground sm:text-4xl">
          Stop paying 15% on teams who already know your turf.
        </h2>
        <p className="mt-3 max-w-lg text-base leading-7 text-muted-foreground">
          Adjust your monthly slots and pick your court tier to compare 15% marketplace fees against
          a flat BookTurfly plan.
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
                BookTurfly ({activeTier.name}) {isAnnual ? '(annual avg)' : ''}
              </dt>
              <dd className="font-semibold tabular-nums text-primary">
                {formatInr(effectiveTurflyMonthly)} / mo
              </dd>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-border pt-3.5">
              <dt className="font-semibold text-foreground">
                You save every month
                <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                  {activeTier.capacityLabel} · {formatInr(effectiveTurflyMonthly)}/mo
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

      {/* Right: Unified 3-Tier Monotonic Pricing Card */}
      <div className="rounded-2xl border border-border bg-card p-5 shadow-md sm:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-primary">
              0% Commission · Transparent Tiers
            </p>
            <h3 className="mt-0.5 font-display text-xl font-semibold text-foreground">
              {activeTier.name}
            </h3>
          </div>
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

        {/* Interactive 3-Tier Selector */}
        <div className="mt-4 grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Select venue tier">
          {PRICING_TIERS.map((tier) => {
            const selected = tier.id === activeTier.id;
            const labelShort =
              tier.id === 'core' ? '1-3 Courts' : tier.id === 'growth' ? '4-9 Courts' : '10+ Courts';
            const rateShort =
              tier.id === 'enterprise'
                ? `${formatInr(calculatePlanMonthlyInr(10, 4).monthlyInr)}+`
                : formatInr(tier.monthlyPriceInr);
            return (
              <button
                key={tier.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setSelectedTierId(tier.id)}
                className={cn(
                  'flex min-h-14 flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition-all',
                  selected
                    ? 'border-2 border-primary bg-primary/10 text-foreground shadow-xs'
                    : 'border-border bg-secondary/40 text-muted-foreground hover:border-primary/40 hover:text-foreground'
                )}
              >
                <span className="text-[11px] font-bold leading-tight">{labelShort}</span>
                <span className="mt-0.5 font-display text-xs font-extrabold tabular-nums text-primary">
                  {rateShort}/mo
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-baseline gap-2">
          <span className="font-display text-4xl font-semibold tracking-[-0.04em] tabular-nums text-foreground sm:text-5xl">
            {isAnnual ? formatInr(activeAnnualPrice) : formatInr(activeMonthlyPrice)}
          </span>
          <span className="text-sm text-muted-foreground">
            {activeTier.id === 'enterprise'
              ? isAnnual
                ? '/ year (from 10 courts)'
                : '/ month (from 10 courts)'
              : isAnnual
                ? '/ year'
                : '/ month'}
          </span>
        </div>

        <p className="mt-1.5 text-xs font-semibold text-primary">
          {activeTier.capacityLabel}
          {activeTier.id === 'enterprise'
            ? ' · ₹2,499 + ₹500/court above 9 (capped ₹9,999/mo)'
            : activeTier.id === 'core'
              ? ' · Founding Tier-2/3 Lock: ₹11,988/yr (₹999/mo)'
              : ''}
        </p>

        <p className="mt-1.5 text-sm text-muted-foreground">
          {isAnnual
            ? `Works out to ${formatInr(effectiveTurflyMonthly)}/month. Save ${formatInr(annualPlanSaving)} every year.`
            : 'Billed monthly. Cancel anytime before the next billing cycle.'}
        </p>

        <TrackedCtaLink
          href={
            activeTier.id === 'enterprise'
              ? '/contact'
              : isAnnual
                ? `/owner/signup?plan=annual&tier=${activeTier.code}`
                : `/owner/signup?plan=monthly&tier=${activeTier.code}`
          }
          event={isAnnual ? 'cta_start_annual' : 'cta_start_monthly'}
          location={isAnnual ? 'pricing_annual' : 'pricing_monthly'}
          size="lg"
          className="mt-5 min-h-12 w-full rounded-xl bg-primary text-primary-foreground hover:bg-primary/90"
        >
          {activeTier.id === 'enterprise'
            ? 'Talk to Founder Desk'
            : isAnnual
              ? `Start ${activeTier.name.split(' ')[0]} Annual & save ${formatInr(annualPlanSaving)}`
              : `Start ${activeTier.name.split(' ')[0]} Monthly`}{' '}
          <ArrowRight className="size-4" aria-hidden />
        </TrackedCtaLink>

        <ul className="mt-5 space-y-2.5 border-t border-border pt-5 text-sm text-foreground/90">
          {activeTier.features.map((feature) => (
            <li key={feature} className="flex items-start gap-2.5">
              <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <span>{feature}</span>
            </li>
          ))}
        </ul>

        <p className="mt-5 text-xs leading-5 text-muted-foreground">
          {SITE_CONFIG.showGstNote ? 'GST extra where applicable. ' : ''}
          BookTurfly takes 0% commission. Online UPI/card payments via your connected Razorpay merchant
          account carry the negotiated 0.8% + GST partner rate (vs 2.0% + GST published standard;
          effectively ~0.33% of full GMV on 35% advance bookings); Pay at Venue is free.
        </p>
      </div>
    </div>
  );
}

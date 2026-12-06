'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { TrackedCtaLink } from '@/components/home/HomeTrackers';
import { annualMonthlyEquivalent, annualSaving, formatInr, SITE_CONFIG } from '@/lib/site-config';
import { cn } from '@/lib/utils';

const SLOT_RATES = [1000, 1200, 1500] as const;

const PLAN_FEATURES = [
  'Branded booking website on your own domain',
  'Unlimited courts with 10-minute UPI slot holds',
  'Direct bank settlement via Razorpay (0.8% PG fee) or Pay at Venue',
  'Online, phone and walk-in bookings in one calendar',
  'Setup included, export your data anytime',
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
        <h2 className="font-display text-3xl font-semibold leading-tight tracking-[-0.03em] text-[#122019] sm:text-4xl">
          Stop paying 15% on teams who already know your turf.
        </h2>
        <p className="mt-3 max-w-lg text-base leading-7 text-[#4D5E55]">
          Adjust your monthly slots to compare what a marketplace commission takes versus a flat BookTurfly plan.
        </p>

        <div className="mt-8 rounded-2xl border border-[#122019]/10 bg-[#FAF9F6] p-5 sm:p-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <label htmlFor="monthly-slots-slider" className="text-sm font-semibold text-[#122019]">
              Monthly bookings
            </label>
            <span className="font-display text-2xl font-semibold tabular-nums text-[#14533C]">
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
            className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-full bg-[#E5E0D5] accent-[#14533C]"
          />
          <div className="mt-1.5 flex justify-between text-[11px] tabular-nums text-[#6B7B73]">
            <span>40 / mo</span>
            <span>160 / mo</span>
            <span>300 / mo</span>
          </div>

          <div className="mt-5 flex flex-col gap-2.5 border-t border-[#122019]/8 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs font-medium text-[#54645C]">Average hourly rate</span>
            <div className="grid w-full grid-cols-3 rounded-lg border border-[#122019]/12 bg-[#FAF8F4] p-0.5 sm:inline-flex sm:w-auto">
              {SLOT_RATES.map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => setSlotRate(rate)}
                  className={cn(
                    'min-h-11 rounded-md px-3 text-xs font-semibold tabular-nums transition-colors sm:min-h-9',
                    slotRate === rate
                      ? 'bg-white text-[#122019] shadow-sm'
                      : 'text-[#54645C] hover:text-[#122019]'
                  )}
                >
                  {formatInr(rate)}
                </button>
              ))}
            </div>
          </div>

          <dl className="mt-6 space-y-3 border-t border-[#122019]/10 pt-5 text-sm">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-[#54645C]">15% booking commission</dt>
              <dd className="font-semibold tabular-nums text-[#8C3B2B]">
                {formatInr(commissionCost)} / mo
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-[#54645C]">
                BookTurfly flat fee {isAnnual ? '(annual avg)' : ''}
              </dt>
              <dd className="font-semibold tabular-nums text-[#14533C]">
                {formatInr(effectiveTurflyMonthly)} / mo
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 border-t border-[#122019]/10 pt-3.5">
              <dt className="font-semibold text-[#122019]">You keep every month</dt>
              <dd className="text-right">
                <span className="block font-display text-2xl font-semibold tracking-[-0.03em] tabular-nums text-[#14533C]">
                  {formatInr(monthlySaved)}
                </span>
                <span className="text-xs tabular-nums text-[#54645C]">
                  {formatInr(yearlySaved)} saved per year
                </span>
              </dd>
            </div>
          </dl>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-5 text-xs font-semibold text-[#14533C]">
          <Link href="/compare/commission-vs-flat-fee" className="inline-flex min-h-11 items-center gap-1 hover:underline">
            Full commission breakdown <ArrowRight className="size-3.5" aria-hidden />
          </Link>
          <Link href="/tools/turf-pricing-calculator" className="inline-flex min-h-11 items-center gap-1 text-[#4D5E55] hover:text-[#122019] hover:underline">
            Open pricing calculator
          </Link>
        </div>
      </div>

      {/* Right: Single clean pricing card with Monthly / Annual toggle */}
      <div className="rounded-2xl border border-[#122019]/12 bg-white p-6 shadow-[0_18px_48px_-28px_rgba(18,32,25,0.2)] sm:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <h3 className="font-display text-xl font-semibold text-[#122019]">One simple plan</h3>
          <div
            role="tablist"
            aria-label="Billing interval"
            className="grid w-full grid-cols-2 rounded-xl border border-[#122019]/12 bg-[#FAF8F4] p-1 sm:inline-flex sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isAnnual}
              onClick={() => setBilling('monthly')}
              className={cn(
                'min-h-11 rounded-lg px-3 text-xs font-semibold transition-colors sm:min-h-9',
                !isAnnual ? 'bg-white text-[#122019] shadow-sm' : 'text-[#54645C] hover:text-[#122019]'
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
                isAnnual ? 'bg-[#14533C] text-white shadow-sm' : 'text-[#54645C] hover:text-[#122019]'
              )}
            >
              Annual · 2 mo free
            </button>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-baseline gap-2">
          <span className="font-display text-4xl font-semibold tracking-[-0.04em] tabular-nums text-[#122019] sm:text-5xl">
            {isAnnual ? formatInr(SITE_CONFIG.annualPrice) : formatInr(SITE_CONFIG.pricePerMonth)}
          </span>
          <span className="text-sm text-[#54645C]">
            {isAnnual ? '/ venue / year' : '/ venue / month'}
          </span>
          {isAnnual ? (
            <span className="text-sm tabular-nums text-[#8B9790] line-through">
              {formatInr(SITE_CONFIG.annualListPrice)}
            </span>
          ) : null}
        </div>

        <p className="mt-2 text-sm text-[#4D5E55]">
          {isAnnual
            ? `Works out to ${formatInr(annualMonthlyEquivalent())}/month. Save ${formatInr(annualSaving())} every year.`
            : 'Billed monthly. Cancel before the next cycle. 0% booking commission.'}
        </p>

        <TrackedCtaLink
          href={isAnnual ? '/owner/signup?plan=annual' : '/owner/signup?plan=monthly'}
          event={isAnnual ? 'cta_start_annual' : 'cta_start_monthly'}
          location={isAnnual ? 'pricing_annual' : 'pricing_monthly'}
          size="lg"
          className="mt-6 min-h-12 w-full rounded-xl bg-[#14533C] text-white hover:bg-[#104431]"
        >
          {isAnnual ? `Start annual and save ${formatInr(annualSaving())}` : 'Start monthly'}{' '}
          <ArrowRight className="size-4" aria-hidden />
        </TrackedCtaLink>

        <ul className="mt-6 space-y-3 border-t border-[#122019]/10 pt-6 text-sm text-[#2A3B34]">
          {PLAN_FEATURES.map((feature) => (
            <li key={feature} className="flex items-start gap-2.5">
              <Check className="mt-0.5 size-4 shrink-0 text-[#14533C]" aria-hidden />
              <span>{feature}</span>
            </li>
          ))}
        </ul>

        <p className="mt-5 text-xs leading-5 text-[#6B7B73]">
          {SITE_CONFIG.showGstNote ? 'GST extra where applicable. ' : ''}
          0% BookTurfly commission. Standard 0.8% Razorpay gateway fee applies on online payments; Pay at Venue is free.
        </p>
      </div>
    </div>
  );
}

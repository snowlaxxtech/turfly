'use client';

import * as React from 'react';
import { Calculator } from 'lucide-react';
import { BRAND_CONFIG } from '@/config/brand';
import { formatInr, SITE_CONFIG } from '@/lib/site-config';

export interface CommissionCalculatorProps {
  defaultBookings?: number;
  defaultAverage?: number;
  defaultCommission?: number;
  competitorLabel?: string;
  rateHint?: string;
}

export function CommissionCalculator({
  defaultBookings = 60,
  defaultAverage = 1000,
  defaultCommission = 10,
  competitorLabel = 'Commission apps',
  rateHint,
}: CommissionCalculatorProps = {}) {
  const [bookings, setBookings] = React.useState(defaultBookings);
  const [average, setAverage] = React.useState(defaultAverage);
  const [commission, setCommission] = React.useState(defaultCommission);
  const [illustrativeFlat, setIllustrativeFlat] = React.useState(1500);

  const turnover = Math.max(0, bookings) * Math.max(0, average);
  const commissionRate = Math.min(50, Math.max(0, commission));
  const commissionCost = Math.round((turnover * commissionRate) / 100);
  const flat = BRAND_CONFIG.showPublicPricing
    ? SITE_CONFIG.pricePerMonth
    : Math.max(0, Number(illustrativeFlat) || 0);
  const saving = commissionCost - flat;
  const breakEven = average > 0 && commissionRate > 0 ? Math.ceil(flat / ((average * commissionRate) / 100)) : 0;

  return (
    <div className="grid gap-5 rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-7 lg:grid-cols-[1.08fr_0.92fr]">
      <div>
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <Calculator className="size-4" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-bold text-foreground">
              BookTurfly flat fee vs {competitorLabel}
            </p>
            <p className="text-xs text-muted-foreground">
              {rateHint || 'Enter your monthly slots and partner rate to see your exact break-even point.'}
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
              Bookings / month
            </span>
            <input
              type="number"
              min={0}
              max={10000}
              value={bookings}
              onChange={(event) => setBookings(Number(event.target.value))}
              className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-bold tabular-nums text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
              Average booking
            </span>
            <div className="mt-1.5 flex h-11 items-center rounded-xl border border-input bg-background px-3 transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
              <span className="mr-1 text-sm font-bold text-muted-foreground">{'\u20b9'}</span>
              <input
                type="number"
                min={0}
                max={100000}
                value={average}
                onChange={(event) => setAverage(Number(event.target.value))}
                className="h-full min-w-0 flex-1 bg-transparent text-sm font-bold tabular-nums text-foreground outline-none"
              />
            </div>
          </label>
          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
              Partner rate %
            </span>
            <input
              type="number"
              min={0}
              max={50}
              value={commission}
              onChange={(event) => setCommission(Number(event.target.value))}
              className="mt-1.5 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-bold tabular-nums text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </label>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <div className="rounded-2xl border border-border bg-secondary/50 p-3.5">
            <p className="text-[11px] font-semibold text-muted-foreground">Monthly turnover</p>
            <p className="mt-1 font-display text-lg font-bold tabular-nums text-foreground">
              {formatInr(turnover)}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-secondary/50 p-3.5">
            <p className="text-[11px] font-semibold text-muted-foreground">{competitorLabel} fee</p>
            <p className="mt-1 font-display text-lg font-bold tabular-nums text-foreground">
              {formatInr(commissionCost)}
            </p>
          </div>
          <div className="col-span-2 rounded-2xl border border-primary/25 bg-primary/10 p-3.5 sm:col-span-1">
            <p className="text-[11px] font-semibold text-primary">
              {BRAND_CONFIG.showPublicPricing ? 'BookTurfly flat fee' : 'Sample flat fee'}
            </p>
            {BRAND_CONFIG.showPublicPricing ? (
              <p className="mt-1 font-display text-lg font-bold tabular-nums text-primary">
                {formatInr(flat)}
              </p>
            ) : (
              <div className="mt-1 flex items-center gap-1">
                <span className="text-sm font-bold text-primary">{'\u20b9'}</span>
                <input
                  type="number"
                  aria-label="Sample flat monthly fee"
                  min={0}
                  max={50000}
                  value={illustrativeFlat}
                  onChange={(event) => setIllustrativeFlat(Number(event.target.value))}
                  className="h-7 w-full min-w-0 rounded border border-primary/30 bg-background/80 px-1.5 font-display text-sm font-bold tabular-nums text-primary outline-none"
                />
              </div>
            )}
          </div>
        </div>

        <p className="mt-3 text-xs font-medium text-muted-foreground">
          {BRAND_CONFIG.showPublicPricing ? (
            <>
              Annual plan {formatInr(SITE_CONFIG.annualPrice)} (2 months free) works out to{' '}
              <span className="font-semibold text-foreground">
                {formatInr(Math.round(SITE_CONFIG.annualPrice / 12))}/month
              </span>
              .
            </>
          ) : (
            '0% booking commission · Custom flat software quote finalized on onboarding call.'
          )}
        </p>
      </div>

      <div className="flex flex-col justify-between rounded-2xl bg-[#0F172A] p-6 text-white">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#4ADE80]">
            At this volume
          </p>
          <p className="mt-2 font-display text-2xl font-bold leading-tight tracking-[-0.02em]">
            {saving >= 0
              ? `You keep ${formatInr(saving)} more every month.`
              : 'Percentage pricing costs less at this volume.'}
          </p>
          <p className="mt-2.5 text-sm leading-6 text-slate-300">
            {saving >= 0
              ? `An illustrative ${commissionRate}% rate on ${competitorLabel} costs ${formatInr(commissionCost)}/month. With an illustrative ${formatInr(flat)}/month flat plan, you keep ${formatInr(saving * 12)}/year.`
              : `At ${bookings} bookings/month, an illustrative ${commissionRate}% fee totals ${formatInr(commissionCost)} compared to an illustrative ${formatInr(flat)}/month flat subscription.`}
          </p>
        </div>

        <div className="mt-6 border-t border-white/15 pt-4">
          <p className="text-xs font-medium text-slate-300">Break-even point</p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums">
            {breakEven || 0}{' '}
            <span className="text-sm font-normal text-slate-300">bookings / month</span>
          </p>
          <p className="mt-2.5 text-[11px] leading-5 text-slate-400">
            BookTurfly always takes 0% booking commission. Online UPI and card payments via your connected Razorpay account carry custom partner rates discussed during onboarding (0% BookTurfly markup); Manual Direct UPI and Pay at Venue have ₹0 gateway fee.
          </p>
        </div>
      </div>
    </div>
  );
}

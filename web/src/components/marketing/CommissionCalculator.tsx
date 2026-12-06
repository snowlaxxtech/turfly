'use client';

import * as React from 'react';
import { Calculator } from 'lucide-react';
import { formatInr, SITE_CONFIG } from '@/lib/site-config';

export function CommissionCalculator() {
  const [bookings, setBookings] = React.useState(60);
  const [average, setAverage] = React.useState(1000);
  const [commission, setCommission] = React.useState(10);

  const turnover = Math.max(0, bookings) * Math.max(0, average);
  const commissionRate = Math.min(50, Math.max(0, commission));
  const commissionCost = Math.round((turnover * commissionRate) / 100);
  const flat = SITE_CONFIG.pricePerMonth;
  const saving = commissionCost - flat;
  const breakEven = average > 0 && commissionRate > 0 ? Math.ceil(flat / ((average * commissionRate) / 100)) : 0;

  return (
    <div className="grid gap-5 rounded-3xl border border-[#E4DFD5] bg-white p-5 shadow-[0_14px_38px_-24px_rgba(20,30,24,0.16)] sm:p-7 lg:grid-cols-[1.08fr_0.92fr]">
      <div>
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#EEF4F0] text-[#14533C]">
            <Calculator className="size-4" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-bold text-[#151817]">Flat fee vs commission</p>
            <p className="text-xs text-[#525C57]">Enter your monthly slots to see your exact break-even point.</p>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#525C57]">
              Bookings / month
            </span>
            <input
              type="number"
              min={0}
              max={10000}
              value={bookings}
              onChange={(event) => setBookings(Number(event.target.value))}
              className="mt-1.5 h-11 w-full rounded-xl border border-[#DDD7CC] bg-[#FAF8F4] px-3 text-sm font-bold tabular-nums text-[#151817] outline-none transition-colors focus:border-[#14533C] focus:bg-white focus:ring-2 focus:ring-[#14533C]/15"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#525C57]">
              Average booking
            </span>
            <div className="mt-1.5 flex h-11 items-center rounded-xl border border-[#DDD7CC] bg-[#FAF8F4] px-3 transition-colors focus-within:border-[#14533C] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#14533C]/15">
              <span className="mr-1 text-sm font-bold text-[#525C57]">{'\u20b9'}</span>
              <input
                type="number"
                min={0}
                max={100000}
                value={average}
                onChange={(event) => setAverage(Number(event.target.value))}
                className="h-full min-w-0 flex-1 bg-transparent text-sm font-bold tabular-nums text-[#151817] outline-none"
              />
            </div>
          </label>
          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#525C57]">
              Commission %
            </span>
            <input
              type="number"
              min={0}
              max={50}
              value={commission}
              onChange={(event) => setCommission(Number(event.target.value))}
              className="mt-1.5 h-11 w-full rounded-xl border border-[#DDD7CC] bg-[#FAF8F4] px-3 text-sm font-bold tabular-nums text-[#151817] outline-none transition-colors focus:border-[#14533C] focus:bg-white focus:ring-2 focus:ring-[#14533C]/15"
            />
          </label>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#EBE6DC] bg-[#FAF8F4] p-3.5">
            <p className="text-[11px] font-semibold text-[#525C57]">Monthly turnover</p>
            <p className="mt-1 font-display text-lg font-bold tabular-nums text-[#151817]">
              {formatInr(turnover)}
            </p>
          </div>
          <div className="rounded-2xl border border-[#EBE6DC] bg-[#FAF8F4] p-3.5">
            <p className="text-[11px] font-semibold text-[#525C57]">Commission cost</p>
            <p className="mt-1 font-display text-lg font-bold tabular-nums text-[#151817]">
              {formatInr(commissionCost)}
            </p>
          </div>
          <div className="col-span-2 rounded-2xl border border-[#C6DFD2] bg-[#EEF4F0] p-3.5 sm:col-span-1">
            <p className="text-[11px] font-semibold text-[#14533C]">BookTurfly flat fee</p>
            <p className="mt-1 font-display text-lg font-bold tabular-nums text-[#14533C]">
              {formatInr(flat)}
            </p>
          </div>
        </div>

        <p className="mt-3 text-xs font-medium text-[#525C57]">
          Annual plan {formatInr(SITE_CONFIG.annualPrice)} (2 months free) works out to{' '}
          <span className="font-semibold text-[#151817]">
            {formatInr(Math.round(SITE_CONFIG.annualPrice / 12))}/month
          </span>
          .
        </p>
      </div>

      <div className="flex flex-col justify-between rounded-2xl bg-[#14533C] p-6 text-[#FAF8F4]">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B7DFCB]">
            At this volume
          </p>
          <p className="mt-2 font-display text-2xl font-bold leading-tight tracking-[-0.02em]">
            {saving >= 0
              ? `You keep ${formatInr(saving)} more every month.`
              : 'Commission costs less at this volume.'}
          </p>
          <p className="mt-2.5 text-sm leading-6 text-[#FAF8F4]/80">
            {saving >= 0
              ? `A ${commissionRate}% marketplace cut takes ${formatInr(commissionCost)}/month. BookTurfly is a flat ${formatInr(flat)}/month, saving ${formatInr(saving * 12)}/year.`
              : `At ${bookings} bookings/month, commission totals ${formatInr(commissionCost)} compared to BookTurfly's flat ${formatInr(flat)}/month subscription.`}
          </p>
        </div>

        <div className="mt-6 border-t border-white/15 pt-4">
          <p className="text-xs font-medium text-[#FAF8F4]/70">Break-even point</p>
          <p className="mt-1 font-display text-3xl font-bold tabular-nums">
            {breakEven || 0}{' '}
            <span className="text-sm font-normal text-[#FAF8F4]/70">bookings / month</span>
          </p>
          <p className="mt-2.5 text-[11px] leading-5 text-[#FAF8F4]/65">
            BookTurfly always takes 0% booking commission. Online UPI and card payments via your connected Razorpay account carry only the standard 0.8% Razorpay gateway fee; Pay at Venue carries ₹0 fee.
          </p>
        </div>
      </div>
    </div>
  );
}

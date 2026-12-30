'use client';

import * as React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AlertCircle, Calculator, FileText, IndianRupee } from 'lucide-react';
import { calculateTurfPricing, TURF_PRICING_LIMITS } from '@/components/growth/turf-pricing';
import { Button } from '@/components/ui/Button';
import { CheckmarkDraw } from '@/components/ui/CheckmarkDraw';
import { NumberOdometer } from '@/components/ui/NumberOdometer';
import { useToolLeadGate } from '@/components/tools/ToolLeadGateModal';
import { escapeHtml, openWatermarkedPdfPrint } from '@/components/tools/WatermarkedPdfSheet';

const INITIAL_FORM = {
  courts: '2',
  hoursPerDay: '10',
  daysPerMonth: '26',
  occupancyPercent: '40',
  pricePerHourRupees: '800',
  monthlyRunningCostRupees: '',
};

type FormKey = keyof typeof INITIAL_FORM;

const rupeeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const decimalFormatter = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });

function formatRupees(value: number): string {
  return rupeeFormatter.format(value);
}

function formatHours(value: number): string {
  return `${decimalFormatter.format(value)} ${value === 1 ? 'hour' : 'hours'}`;
}

function toNumber(value: string): number {
  if (value.trim() === '') return Number.NaN;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

export default function PricingCalculator() {
  const [form, setForm] = React.useState(INITIAL_FORM);
  const { requireLeadThen, modal } = useToolLeadGate('turf-pricing-calculator');

  const setField = (key: FormKey, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const projection = React.useMemo(() => {
    const monthlyRunningCost = form.monthlyRunningCostRupees.trim() === ''
      ? undefined
      : toNumber(form.monthlyRunningCostRupees);

    return calculateTurfPricing({
      courts: toNumber(form.courts),
      hoursPerDay: toNumber(form.hoursPerDay),
      daysPerMonth: toNumber(form.daysPerMonth),
      occupancyPercent: toNumber(form.occupancyPercent),
      pricePerHourRupees: toNumber(form.pricePerHourRupees),
      monthlyRunningCostRupees: monthlyRunningCost,
    });
  }, [form]);

  function exportPdfReport() {
    if (!projection) return;
    requireLeadThen(() => {
      const beLine = projection.breakEven
        ? `${decimalFormatter.format(projection.breakEven.breakEvenOccupancyPercent)}% occupancy (${formatHours(projection.breakEven.breakEvenHours)} needed to cover ${formatRupees(projection.breakEven.monthlyRunningCostRupees)})`
        : 'Not entered';
      openWatermarkedPdfPrint({
        title: 'Turf Pricing & Break-Even Report',
        subtitle: `${form.courts} court(s) · ${form.hoursPerDay} hrs/day · ${form.daysPerMonth} days/mo · ${formatRupees(Number(form.pricePerHourRupees) || 0)}/hr`,
        bodyHtml: `
          <div class="grid-2">
            <div class="card"><p class="label">Monthly Gross Potential</p><p class="value">${escapeHtml(formatRupees(projection.monthlyGrossPotentialRupees))}</p><p class="muted">At 100% occupancy across ${escapeHtml(formatHours(projection.potentialHoursPerMonth))}.</p></div>
            <div class="card"><p class="label">Target Revenue (${escapeHtml(form.occupancyPercent)}%)</p><p class="value">${escapeHtml(formatRupees(projection.revenueAtTargetRupees))}</p><p class="muted">${escapeHtml(formatHours(projection.bookedHoursAtTarget))} sold per month.</p></div>
            <div class="card" style="grid-column:span 2;"><p class="label">Break-Even Summary</p><p class="value" style="font-size:15px;">${escapeHtml(beLine)}</p></div>
          </div>
        `,
      });
    }, 'download PDF report');
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[0.95fr_1.05fr] lg:items-start">
      <div className="rounded-2xl border border-border bg-card p-4 shadow-sm min-[375px]:p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-foreground">
              <Calculator className="size-4 text-primary" /> Your numbers
            </h2>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
              The fields start with example values. Replace every one with your venue&apos;s real numbers.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field
            id="courts"
            label="Bookable courts"
            hint="Separately bookable pitches or courts."
            value={form.courts}
            onChange={(value) => setField('courts', value)}
            min={TURF_PRICING_LIMITS.courtsMin}
            max={TURF_PRICING_LIMITS.courtsMax}
            step={1}
          />
          <Field
            id="hours"
            label="Open hours per day"
            hint="Per court, including morning and evening."
            value={form.hoursPerDay}
            onChange={(value) => setField('hoursPerDay', value)}
            min={TURF_PRICING_LIMITS.hoursPerDayMin}
            max={TURF_PRICING_LIMITS.hoursPerDayMax}
            step={0.5}
          />
          <Field
            id="days"
            label="Open days per month"
            hint="Use the days you actually take bookings."
            value={form.daysPerMonth}
            onChange={(value) => setField('daysPerMonth', value)}
            min={TURF_PRICING_LIMITS.daysPerMonthMin}
            max={TURF_PRICING_LIMITS.daysPerMonthMax}
            step={1}
          />
          <Field
            id="occupancy"
            label="Target occupancy (%)"
            hint="Your own goal, not a BookTurfly benchmark."
            value={form.occupancyPercent}
            onChange={(value) => setField('occupancyPercent', value)}
            min={TURF_PRICING_LIMITS.occupancyMin}
            max={TURF_PRICING_LIMITS.occupancyMax}
            step={1}
          />
          <Field
            id="price"
            label="Price per hour (₹)"
            hint="The rate you charge for one court-hour."
            value={form.pricePerHourRupees}
            onChange={(value) => setField('pricePerHourRupees', value)}
            min={1}
            max={TURF_PRICING_LIMITS.pricePerHourMaxRupees}
            step={1}
            prefix={<IndianRupee className="size-3.5" />}
          />
          <Field
            id="running-cost"
            label="Monthly running costs (₹)"
            hint="Optional. Rent, staff, power, maintenance."
            value={form.monthlyRunningCostRupees}
            onChange={(value) => setField('monthlyRunningCostRupees', value)}
            min={0}
            step={100}
            placeholder="e.g. 60000"
          />
        </div>

        <p className="mt-4 text-[10px] leading-relaxed text-muted-foreground">
          Nothing is sent to a server or saved. The arithmetic runs in your browser.
        </p>

        {!projection && (
          <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-[11px] font-semibold leading-relaxed text-destructive">
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
            Check the fields: courts, days and hours must be positive; occupancy must be between 0 and 100; the hourly price must be greater than zero; running costs cannot be negative.
          </p>
        )}
      </div>

      <div className="space-y-4" aria-live="polite">
        <div className="grid gap-3 sm:grid-cols-2">
          <ResultCard
            label="Gross potential"
            value={projection ? formatRupees(projection.monthlyGrossPotentialRupees) : ' - '}
            detail="If every open court-hour sold at your price."
          />
          <ResultCard
            label="Revenue at your target"
            value={projection ? formatRupees(projection.revenueAtTargetRupees) : ' - '}
            detail={projection ? `${form.occupancyPercent}% target occupancy` : 'Based on your occupancy input.'}
            highlight
          />
          <ResultCard
            label="Booked court-hours"
            value={projection ? formatHours(projection.bookedHoursAtTarget) : ' - '}
            detail={projection ? `Out of ${formatHours(projection.potentialHoursPerMonth)} available.` : 'Available hours × your target.'}
          />
          <ResultCard
            label="Break-even"
            value={projection ? (projection.breakEven ? `${decimalFormatter.format(projection.breakEven.breakEvenOccupancyPercent)}% occupancy` : 'Add costs') : ' - '}
            detail={
              projection
                ? projection.breakEven
                  ? `${formatHours(projection.breakEven.breakEvenHours)} must be sold to cover ${formatRupees(projection.breakEven.monthlyRunningCostRupees)}.`
                  : 'Enter monthly running costs to calculate it.'
                : 'Fix the fields to see a break-even estimate.'
            }
          />
        </div>

        {projection?.breakEven && (
          <div className={`rounded-2xl border p-5 ${projection.breakEven.targetCoversRunningCosts ? 'border-primary/25 bg-primary/[0.05]' : 'border-amber-500/30 bg-amber-500/[0.06]'}`}>
            <div className="flex items-start gap-2.5">
              <span className={`grid size-7 shrink-0 place-items-center rounded-full ${projection.breakEven.targetCoversRunningCosts ? 'bg-primary/15 text-primary' : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'}`}>
                {projection.breakEven.targetCoversRunningCosts ? <CheckmarkDraw size={16} tone="primary" /> : <AlertCircle className="size-4" />}
              </span>
              <div>
                <p className="font-display text-sm font-bold text-foreground">
                  {projection.breakEven.targetCoversRunningCosts
                    ? `At your target, running costs are covered by ${formatRupees(projection.breakEven.differenceAtTargetRupees)}.`
                    : `At your target, you are ${formatRupees(Math.abs(projection.breakEven.differenceAtTargetRupees))} short of running costs.`}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  Break-even needs {formatHours(projection.breakEven.breakEvenHours)} of sold court-time
                  ({decimalFormatter.format(projection.breakEven.breakEvenOccupancyPercent)}% of your open hours).
                  {projection.breakEven.breakEvenOccupancyPercent > 100
                    ? ' That is above 100%, so this price and schedule cannot cover the running costs you entered, even at full occupancy.'
                    : ' This is an arithmetic comparison, not a forecast.'}
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="rounded-2xl border border-border bg-muted/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[10px] font-black uppercase tracking-[0.14em] text-muted-foreground">Export &amp; notes</p>
            <Button type="button" size="sm" variant="outline" onClick={exportPdfReport} disabled={!projection} className="min-h-10">
              <FileText className="size-3.5" aria-hidden /> Download PDF Report
            </Button>
          </div>
          <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-muted-foreground">
            <li>Gross potential assumes every open court-hour is sold. Real schedules have gaps.</li>
            <li>Revenue at your target is gross potential × the occupancy you typed.</li>
            <li>Break-even compares monthly running costs with revenue. It excludes GST, gateway fees, discounts and per-booking costs unless you include them in running costs.</li>
            <li>No BookTurfly data, market average or recommendation is used.</li>
          </ul>
        </div>
      </div>
      {modal}
    </div>
  );
}

function Field({
  id,
  label,
  hint,
  value,
  onChange,
  min,
  max,
  step,
  placeholder,
  prefix,
}: {
  id: string;
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  min: number;
  max?: number;
  step: number;
  placeholder?: string;
  prefix?: React.ReactNode;
}) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <div className="relative mt-1.5">
        {prefix && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
            {prefix}
          </span>
        )}
        <Input
          id={id}
          type="number"
          inputMode="decimal"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          min={min}
          max={max}
          step={step}
          placeholder={placeholder}
          className={prefix ? 'pl-8' : undefined}
        />
      </div>
      <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">{hint}</p>
    </div>
  );
}

function ResultCard({
  label,
  value,
  detail,
  highlight = false,
}: {
  label: string;
  value: string;
  detail: string;
  highlight?: boolean;
}) {
  return (
    <div className={`rounded-2xl border p-4 ${highlight ? 'border-primary/30 bg-primary/[0.05]' : 'border-border bg-card'}`}>
      <p className="text-[9px] font-black uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <p className="mt-1.5 break-words font-display text-xl font-bold tabular-nums text-foreground">
        <NumberOdometer value={value} />
      </p>
      <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">{detail}</p>
    </div>
  );
}

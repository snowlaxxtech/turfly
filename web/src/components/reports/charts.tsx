import { cn } from '@/lib/utils';
import { formatCount, formatInr, formatMinutes, formatPercent } from './report-format';
import { EmptyState, TableShell } from './report-ui';
import type { MixRow, OccupancyResult, PeakHoursResult, TrendResult } from './owner-report-data';
import type { FunnelStep, WeeklyBookingBucket } from './platform-report-data';

/* ------------------------------------------------------------------ */
/* Shared bar primitives                                               */
/* ------------------------------------------------------------------ */

function BarSeries({
  label,
  bars,
  ariaLabel,
  valueText,
}: {
  label: string;
  bars: { key: string; label: string; value: number; display: string }[];
  ariaLabel: string;
  valueText: string;
}) {
  const max = Math.max(1, ...bars.map((bar) => bar.value));
  const first = bars[0]?.label;
  const middle = bars[Math.floor(bars.length / 2)]?.label;
  const last = bars[bars.length - 1]?.label;

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-[10px] font-black uppercase tracking-[0.14em] text-muted-foreground">{label}</h3>
        <p className="text-[10px] font-semibold text-muted-foreground">{valueText}</p>
      </div>
      <div
        role="img"
        aria-label={ariaLabel}
        className="mt-3 flex h-32 items-end gap-[2px] rounded-lg border border-border/60 bg-muted/20 px-2 pb-1 pt-2 sm:h-40 sm:gap-1"
      >
        {bars.map((bar) => (
          <div
            key={bar.key}
            className="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
            title={`${bar.label}: ${bar.display}`}
          >
            <div
              className="w-full rounded-t-[2px] bg-primary/75"
              style={{ height: bar.value > 0 ? `${Math.max(3, (bar.value / max) * 100)}%` : '2px' }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between gap-3 text-[9px] font-semibold text-muted-foreground">
        <span className="truncate">{first}</span>
        {middle && middle !== first && middle !== last && <span className="hidden truncate sm:inline">{middle}</span>}
        <span className="truncate">{last}</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Owner: trend                                                        */
/* ------------------------------------------------------------------ */

export function TrendChart({ trend }: { trend: TrendResult }) {
  if (trend.buckets.length === 0) {
    return <EmptyState title="No trend data" description="Choose a valid date range to see bookings and value." />;
  }

  const totalBookings = trend.buckets.reduce((sum, bucket) => sum + bucket.bookings, 0);
  const totalGross = trend.buckets.reduce((sum, bucket) => sum + bucket.grossPaise, 0);
  if (totalBookings === 0) {
    return (
      <EmptyState
        title="No live bookings in this period"
        description="Rows exist but none are confirmed, checked-in or completed. The booking table and state breakdown below still show every row exactly."
      />
    );
  }
  const bookingBars = trend.buckets.map((bucket) => ({
    key: bucket.key,
    label: bucket.label,
    value: bucket.bookings,
    display: `${formatCount(bucket.bookings)} bookings`,
  }));
  const revenueBars = trend.buckets.map((bucket) => ({
    key: bucket.key,
    label: bucket.label,
    value: bucket.grossPaise,
    display: formatInr(bucket.grossPaise, 2),
  }));

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-2">
        <BarSeries
          label="Bookings"
          bars={bookingBars}
          ariaLabel={`Bookings by ${trend.granularity}. Total ${formatCount(totalBookings)}. Exact values are listed in the table below.`}
          valueText={`${formatCount(totalBookings)} total`}
        />
        <BarSeries
          label="Gross booking value"
          bars={revenueBars}
          ariaLabel={`Gross booking value by ${trend.granularity}. Total ${formatInr(totalGross, 2)}. Exact values are listed in the table below.`}
          valueText={`${formatInr(totalGross, 2)} total`}
        />
      </div>

      <TableShell caption={`Exact ${trend.granularity} bookings and gross value`}>
        <thead className="bg-muted/40 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
          <tr>
            <th scope="col" className="px-3 py-2 font-black">Period</th>
            <th scope="col" className="px-3 py-2 text-right font-black">Bookings</th>
            <th scope="col" className="px-3 py-2 text-right font-black">Gross value</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {trend.buckets.map((bucket) => (
            <tr key={bucket.key}>
              <th scope="row" className="whitespace-nowrap px-3 py-2 font-semibold text-foreground">{bucket.label}</th>
              <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{formatCount(bucket.bookings)}</td>
              <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{formatInr(bucket.grossPaise, 2)}</td>
            </tr>
          ))}
        </tbody>
      </TableShell>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Owner: resource utilisation                                         */
/* ------------------------------------------------------------------ */

export function UtilisationTable({ occupancy }: { occupancy: OccupancyResult }) {
  if (occupancy.resources.length === 0) {
    return <EmptyState title="No active resources" description="Add an active court or ground to measure utilisation." />;
  }

  return (
    <div className="space-y-3">
      {!occupancy.hasConfiguredHours && (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/[0.08] px-3 py-2 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
          No operating hours are configured for the selected dates, so occupancy cannot be calculated. Booked minutes are still shown.
        </p>
      )}
      <TableShell caption="Resource utilisation: booked minutes divided by configured open minutes">
        <thead className="bg-muted/40 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
          <tr>
            <th scope="col" className="px-3 py-2 font-black">Resource</th>
            <th scope="col" className="px-3 py-2 text-right font-black">Booked</th>
            <th scope="col" className="px-3 py-2 text-right font-black">Open</th>
            <th scope="col" className="px-3 py-2 text-right font-black">Utilisation</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {occupancy.resources.map((resource) => (
            <tr key={resource.id}>
              <th scope="row" className="px-3 py-2 font-semibold text-foreground">{resource.name}</th>
              <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{formatMinutes(resource.bookedMinutes)}</td>
              <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
                {resource.openMinutes > 0 ? formatMinutes(resource.openMinutes) : 'Not configured'}
              </td>
              <td className="px-3 py-2 text-right">
                <div className="flex items-center justify-end gap-2">
                  <span className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-muted sm:block" aria-hidden>
                    <span
                      className="block h-full rounded-full bg-primary/70"
                      style={{ width: `${Math.min(100, resource.percent ?? 0)}%` }}
                    />
                  </span>
                  <span className="min-w-12 tabular-nums font-bold text-foreground">{formatPercent(resource.percent, 1)}</span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </TableShell>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Owner: peak hours heatmap                                           */
/* ------------------------------------------------------------------ */

const HEAT_CLASSES = [
  'bg-transparent',
  'bg-primary/[0.08]',
  'bg-primary/[0.16]',
  'bg-primary/[0.26]',
  'bg-primary/[0.38]',
];

export function PeakHoursHeatmap({ peak }: { peak: PeakHoursResult }) {
  const max = Math.max(1, ...peak.rows.flatMap((row) => row.cells.map((cell) => cell.count)));
  const hasData = peak.rows.some((row) => row.cells.some((cell) => cell.count > 0));

  if (!hasData) {
    return <EmptyState title="No bookings to map" description="Peak hours appear once live bookings start in the selected period." />;
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="text-[10px] font-black uppercase tracking-[0.14em] text-muted-foreground">Busiest windows</p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {peak.top.map((cell) => (
            <li key={cell.label} className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-[11px]">
              <span className="font-bold text-foreground">{cell.label}</span>
              <span className="ml-1.5 text-muted-foreground">{formatCount(cell.count)} bookings</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[560px] border-collapse text-center text-xs">
          <caption className="sr-only">
            Bookings by weekday and four-hour block in Asia/Kolkata. Each cell shows the exact booking count; darker shading is only a visual aid.
          </caption>
          <thead>
            <tr className="bg-muted/40 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              <th scope="col" className="px-3 py-2 text-left font-black">Day</th>
              {peak.blocks.map((block) => (
                <th key={block} scope="col" className="px-2 py-2 font-black">{block}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {peak.rows.map((row) => (
              <tr key={row.weekday} className="border-t border-border">
                <th scope="row" className="px-3 py-2 text-left font-bold text-foreground">{row.label}</th>
                {row.cells.map((cell) => {
                  const level = cell.count === 0 ? 0 : Math.min(4, Math.ceil((cell.count / max) * 4));
                  return (
                    <td
                      key={`${row.weekday}-${cell.block}`}
                      className={cn('px-2 py-2 tabular-nums text-foreground', HEAT_CLASSES[level])}
                      title={`${row.label} ${peak.blocks[cell.block]}: ${formatCount(cell.count)} bookings`}
                    >
                      <span className={cell.count === 0 ? 'text-muted-foreground/40' : 'font-bold'}>{cell.count}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[10px] leading-relaxed text-muted-foreground">
        Counted by booking start time. Convenience breaks the day into fixed four-hour blocks, not pricing peaks.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Owner: mixes                                                        */
/* ------------------------------------------------------------------ */

export function MixTable({ rows, label }: { rows: MixRow[]; label: string }) {
  if (rows.length === 0) {
    return <EmptyState title={`No ${label.toLowerCase()} data`} description="Live bookings will populate this mix." />;
  }

  return (
    <TableShell caption={`${label}: live bookings, share and gross value`}>
      <thead className="bg-muted/40 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
        <tr>
          <th scope="col" className="px-3 py-2 font-black">{label}</th>
          <th scope="col" className="px-3 py-2 text-right font-black">Bookings</th>
          <th scope="col" className="px-3 py-2 text-right font-black">Share</th>
          <th scope="col" className="px-3 py-2 text-right font-black">Gross value</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {rows.map((row) => (
          <tr key={row.key}>
            <th scope="row" className="px-3 py-2 font-semibold text-foreground">
              <span>{row.label}</span>
              <span className="mt-1 block h-1.5 w-full max-w-40 overflow-hidden rounded-full bg-muted" aria-hidden>
                <span className="block h-full rounded-full bg-primary/60" style={{ width: `${Math.min(100, row.share)}%` }} />
              </span>
            </th>
            <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{formatCount(row.count)}</td>
            <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{formatPercent(row.share, 1)}</td>
            <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{formatInr(row.grossPaise, 2)}</td>
          </tr>
        ))}
      </tbody>
    </TableShell>
  );
}

/* ------------------------------------------------------------------ */
/* Platform: funnel and weekly bookings                                */
/* ------------------------------------------------------------------ */

export function FunnelTable({ steps }: { steps: FunnelStep[] }) {
  if (steps.length === 0 || steps.every((step) => step.count === 0)) {
    return <EmptyState title="No activation data" description="Owner and venue records will appear here once accounts or venue drafts exist." />;
  }
  const max = Math.max(1, ...steps.map((step) => step.count));

  return (
    <TableShell caption="Activation funnel: current owner and venue status counts">
      <thead className="bg-muted/40 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
        <tr>
          <th scope="col" className="px-3 py-2 font-black">Stage</th>
          <th scope="col" className="px-3 py-2 text-right font-black">Count</th>
          <th scope="col" className="px-3 py-2 text-right font-black">Unique owners</th>
          <th scope="col" className="px-3 py-2 text-right font-black">Share of previous</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {steps.map((step) => (
          <tr key={step.key}>
            <th scope="row" className="px-3 py-2 font-semibold text-foreground">
              <span>{step.label}</span>
              <span className="mt-1 block h-1.5 w-full max-w-48 overflow-hidden rounded-full bg-muted" aria-hidden>
                <span className="block h-full rounded-full bg-primary/60" style={{ width: `${Math.max(4, (step.count / max) * 100)}%` }} />
              </span>
              <span className="mt-1 block text-[10px] font-normal leading-relaxed text-muted-foreground">{step.definition}</span>
            </th>
            <td className="px-3 py-2 text-right tabular-nums font-bold text-foreground">{formatCount(step.count)}</td>
            <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{formatCount(step.owners)}</td>
            <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">
              {step.shareOfPrevious === null ? ' - ' : formatPercent(step.shareOfPrevious, 1)}
            </td>
          </tr>
        ))}
      </tbody>
    </TableShell>
  );
}

export function WeeklyBookingsChart({ buckets }: { buckets: WeeklyBookingBucket[] }) {
  if (buckets.length === 0) {
    return <EmptyState title="No weekly data" description="Bookings will appear once venues start taking reservations." />;
  }
  const total = buckets.reduce((sum, bucket) => sum + bucket.bookings, 0);
  if (total === 0) {
    return <EmptyState title="No live bookings in the last eight weeks" description="The chart fills from confirmed, checked-in and completed bookings. Cancelled and no-show rows are excluded." />;
  }
  const bars = buckets.map((bucket) => ({
    key: bucket.key,
    label: bucket.label,
    value: bucket.bookings,
    display: `${formatCount(bucket.bookings)} bookings · ${formatInr(bucket.grossPaise, 2)}`,
  }));

  return (
    <div className="space-y-5">
      <BarSeries
        label="Bookings per week (Mon-Sun)"
        bars={bars}
        ariaLabel={`Bookings per week for the last ${buckets.length} weeks. Total ${formatCount(total)}. Exact values are listed in the table below.`}
        valueText={`${formatCount(total)} total`}
      />
      <TableShell caption="Exact bookings and gross value by calendar week">
        <thead className="bg-muted/40 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
          <tr>
            <th scope="col" className="px-3 py-2 font-black">Week</th>
            <th scope="col" className="px-3 py-2 text-right font-black">Bookings</th>
            <th scope="col" className="px-3 py-2 text-right font-black">Gross value</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {buckets.map((bucket) => (
            <tr key={bucket.key}>
              <th scope="row" className="whitespace-nowrap px-3 py-2 font-semibold text-foreground">
                {bucket.label}
                {bucket.isCurrent && <span className="ml-2 text-[9px] font-black uppercase tracking-[0.12em] text-primary">current</span>}
              </th>
              <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{formatCount(bucket.bookings)}</td>
              <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{formatInr(bucket.grossPaise, 2)}</td>
            </tr>
          ))}
        </tbody>
      </TableShell>
    </div>
  );
}

import Link from 'next/link';
import { CalendarDays } from 'lucide-react';
import type { ReportDateRange } from './owner-report-data';
import { formatDayMonthYear } from './report-format';

const PRESETS: { value: '7' | '30' | '90'; label: string }[] = [
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
];

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

export function DateRangeControls({
  venueId,
  range,
  error,
}: {
  venueId: string;
  range: ReportDateRange;
  error?: string;
}) {
  const base = `/owner/venues/${venueId}/reports`;

  return (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-sm" aria-labelledby="report-range-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="report-range-heading" className="flex items-center gap-2 font-display text-sm font-bold text-foreground">
            <CalendarDays className="size-4 text-primary" aria-hidden />
            Date range
          </h2>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {formatDayMonthYear(range.from)} → {formatDayMonthYear(range.to)} · {range.days} day{range.days === 1 ? '' : 's'} · Asia/Kolkata (IST)
          </p>
        </div>
        <nav aria-label="Report date presets" className="flex flex-wrap gap-2">
          {PRESETS.map((preset) => {
            const active = range.preset === preset.value;
            return (
              <Link
                key={preset.value}
                href={`${base}?range=${preset.value}`}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex min-h-11 items-center rounded-xl border px-3 text-[11px] font-bold transition-colors ${focusRing} ${
                  active
                    ? 'border-primary/40 bg-primary/10 text-primary'
                    : 'border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground'
                }`}
              >
                {preset.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <form method="get" className="mt-4 flex flex-wrap items-end gap-3 border-t border-border pt-4">
        <input type="hidden" name="range" value="custom" />
        <label className="min-w-40 flex-1 sm:flex-none">
          <span className="mb-1 block text-[10px] font-black uppercase tracking-[0.12em] text-muted-foreground">From</span>
          <input
            type="date"
            name="from"
            defaultValue={range.from}
            required
            className="h-11 w-full rounded-xl border border-border bg-background px-3 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          />
        </label>
        <label className="min-w-40 flex-1 sm:flex-none">
          <span className="mb-1 block text-[10px] font-black uppercase tracking-[0.12em] text-muted-foreground">To</span>
          <input
            type="date"
            name="to"
            defaultValue={range.to}
            required
            aria-describedby={error ? 'report-range-error' : undefined}
            className="h-11 w-full rounded-xl border border-border bg-background px-3 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          />
        </label>
        <button
          type="submit"
          className={`inline-flex h-11 items-center rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground transition-colors hover:brightness-110 ${focusRing}`}
        >
          Apply custom range
        </button>
      </form>

      {error && (
        <p id="report-range-error" role="alert" className="mt-3 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
          {error}
        </p>
      )}
    </section>
  );
}

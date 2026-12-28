'use client';

import * as React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatCount, formatInr } from './report-format';

const DONUT_COLORS = ['#0E7A3E', '#2563EB', '#D97706', '#7C3AED', '#0D9488', '#64748B'];

export interface TrendBucketItem {
  key: string;
  label: string;
  bookings: number;
  grossPaise: number;
}

export function InteractiveTrendVisual({ buckets }: { buckets: TrendBucketItem[] }) {
  const [metric, setMetric] = React.useState<'revenue' | 'bookings'>('revenue');
  const [style, setStyle] = React.useState<'area' | 'bar'>('area');
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => setMounted(true), []);

  const data = React.useMemo(
    () =>
      buckets.map((b) => ({
        name: b.label,
        bookings: b.bookings,
        rupees: Math.round(b.grossPaise / 100),
        grossPaise: b.grossPaise,
      })),
    [buckets]
  );

  const totalBookings = buckets.reduce((s, b) => s + b.bookings, 0);
  const totalGross = buckets.reduce((s, b) => s + b.grossPaise, 0);
  const bestDay = buckets.reduce<TrendBucketItem | null>(
    (best, cur) => (!best || cur.grossPaise > best.grossPaise ? cur : best),
    null
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-border bg-muted/40 p-1" role="group" aria-label="Chart metric">
            <button
              type="button"
              onClick={() => setMetric('revenue')}
              className={`min-h-9 rounded-lg px-3 text-xs font-bold transition-colors ${
                metric === 'revenue'
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Money Earned (₹)
            </button>
            <button
              type="button"
              onClick={() => setMetric('bookings')}
              className={`min-h-9 rounded-lg px-3 text-xs font-bold transition-colors ${
                metric === 'bookings'
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Bookings Count
            </button>
          </div>

          <div className="inline-flex rounded-xl border border-border bg-muted/40 p-1" role="group" aria-label="Chart type">
            <button
              type="button"
              onClick={() => setStyle('area')}
              className={`min-h-9 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                style === 'area' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground'
              }`}
            >
              Curve
            </button>
            <button
              type="button"
              onClick={() => setStyle('bar')}
              className={`min-h-9 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                style === 'bar' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground'
              }`}
            >
              Bars
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-muted-foreground">
          <span>
            Total: <strong className="text-foreground tabular-nums">{formatInr(totalGross, 0)}</strong> ({formatCount(totalBookings)} slots)
          </span>
          {bestDay && bestDay.grossPaise > 0 && (
            <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary">
              Best: {bestDay.label} ({formatInr(bestDay.grossPaise, 0)})
            </span>
          )}
        </div>
      </div>

      <div className="h-64 w-full rounded-xl border border-border/70 bg-background/50 p-2 sm:h-72 sm:p-3">
        {!mounted ? (
          <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
            Loading chart...
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            {style === 'area' ? (
              <AreaChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="turfAreaFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0E7A3E" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#0E7A3E" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={18}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={false}
                  width={metric === 'revenue' ? 54 : 34}
                  tickFormatter={(val) =>
                    metric === 'revenue'
                      ? val >= 1000
                        ? `₹${Math.round(val / 1000)}k`
                        : `₹${val}`
                      : String(val)
                  }
                />
                <Tooltip
                  formatter={(value, _name, item) => {
                    const row = item?.payload as { rupees?: number; bookings?: number } | undefined;
                    if (metric === 'revenue') {
                      return [`₹${Number(value || 0).toLocaleString('en-IN')} (${row?.bookings ?? 0} bookings)`, 'Money'];
                    }
                    return [`${value ?? 0} bookings (₹${Number(row?.rupees || 0).toLocaleString('en-IN')})`, 'Bookings'];
                  }}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #CBD5E1',
                    backgroundColor: '#FFFFFF',
                    fontSize: '12px',
                    fontWeight: 700,
                    color: '#0F172A',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey={metric === 'revenue' ? 'rupees' : 'bookings'}
                  stroke="#0E7A3E"
                  strokeWidth={2.5}
                  fill="url(#turfAreaFill)"
                  activeDot={{ r: 5, fill: '#0E7A3E', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              </AreaChart>
            ) : (
              <BarChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={18}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={false}
                  width={metric === 'revenue' ? 54 : 34}
                  tickFormatter={(val) =>
                    metric === 'revenue'
                      ? val >= 1000
                        ? `₹${Math.round(val / 1000)}k`
                        : `₹${val}`
                      : String(val)
                  }
                />
                <Tooltip
                  formatter={(value, _name, item) => {
                    const row = item?.payload as { rupees?: number; bookings?: number } | undefined;
                    if (metric === 'revenue') {
                      return [`₹${Number(value || 0).toLocaleString('en-IN')} (${row?.bookings ?? 0} bookings)`, 'Money'];
                    }
                    return [`${value ?? 0} bookings (₹${Number(row?.rupees || 0).toLocaleString('en-IN')})`, 'Bookings'];
                  }}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #CBD5E1',
                    backgroundColor: '#FFFFFF',
                    fontSize: '12px',
                    fontWeight: 700,
                    color: '#0F172A',
                  }}
                />
                <Bar
                  dataKey={metric === 'revenue' ? 'rupees' : 'bookings'}
                  fill="#0E7A3E"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={38}
                />
              </BarChart>
            )}
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

export interface MixVisualRow {
  key: string;
  label: string;
  count: number;
  share: number;
  grossPaise: number;
}

export function MixDonutVisual({ rows }: { rows: MixVisualRow[] }) {
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  const totalPaise = rows.reduce((s, r) => s + r.grossPaise, 0);
  const totalCount = rows.reduce((s, r) => s + r.count, 0);
  const chartData = rows.map((r, i) => ({
    name: r.label,
    value: r.grossPaise > 0 ? Math.round(r.grossPaise / 100) : r.count,
    count: r.count,
    share: r.share,
    grossPaise: r.grossPaise,
    color: DONUT_COLORS[i % DONUT_COLORS.length],
  }));

  return (
    <div className="mb-4 grid items-center gap-4 rounded-xl border border-border/70 bg-background/50 p-3 sm:grid-cols-[150px_1fr]">
      <div className="relative mx-auto h-36 w-36">
        {mounted ? (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                dataKey="value"
                nameKey="name"
                innerRadius={40}
                outerRadius={62}
                paddingAngle={2}
                stroke="none"
              >
                {chartData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                formatter={(_value, _name, item) => {
                  const row = item?.payload as { count?: number; share?: number; grossPaise?: number } | undefined;
                  return [
                    `${formatInr(row?.grossPaise || 0, 0)} · ${row?.count ?? 0} bookings (${(row?.share ?? 0).toFixed(0)}%)`,
                    '',
                  ];
                }}
                contentStyle={{
                  borderRadius: '10px',
                  border: '1px solid #CBD5E1',
                  fontSize: '12px',
                  fontWeight: 700,
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-36 w-36 rounded-full border-8 border-muted" />
        )}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-display text-sm font-bold tabular-nums text-foreground">
            {formatInr(totalPaise, 0)}
          </span>
          <span className="text-[10px] font-semibold text-muted-foreground">
            {totalCount} slots
          </span>
        </div>
      </div>

      <ul className="space-y-2">
        {chartData.map((entry) => (
          <li key={entry.name} className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex min-w-0 items-center gap-2 font-semibold text-foreground">
              <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: entry.color }} />
              <span className="truncate">{entry.name}</span>
            </span>
            <span className="shrink-0 font-bold tabular-nums text-foreground">
              {entry.share.toFixed(0)}%{' '}
              <span className="font-normal text-muted-foreground">({formatInr(entry.grossPaise, 0)})</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

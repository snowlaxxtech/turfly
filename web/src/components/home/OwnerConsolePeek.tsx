'use client';

import * as React from 'react';
import {
  BarChart3,
  CalendarRange,
  CheckCircle2,
  Clock,
  IndianRupee,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import { formatInr } from '@/lib/site-config';
import { cn } from '@/lib/utils';

type ConsoleTab = 'calendar' | 'sources' | 'upi';

const TRAFFIC_SOURCES = [
  { label: 'Google Maps "Book" button', bookings: 48, share: 44, revenue: 67200 },
  { label: 'WhatsApp Captain Groups', bookings: 31, share: 28, revenue: 43400 },
  { label: 'Instagram Bio & Reels', bookings: 21, share: 19, revenue: 29400 },
  { label: 'Google Search & Direct', bookings: 10, share: 9, revenue: 14000 },
];

const SETTLEMENTS = [
  { id: 'BT-8491', team: 'Indiranagar FC · 7 PM', provider: 'Razorpay UPI', amount: 1400, status: 'Paid to bank' },
  { id: 'BT-8492', team: 'Kormangala XI · 8 PM', provider: 'Razorpay UPI', amount: 1800, status: 'Paid to bank' },
  { id: 'BT-8493', team: 'Walk-in · Desk Counter', provider: 'Pay at Venue', amount: 1200, status: 'Collected cash' },
];

export function OwnerConsolePeek({ turfName = 'Greenlane Turf' }: { turfName?: string } = {}) {
  const [tab, setTab] = React.useState<ConsoleTab>('calendar');
  const [walkInBooked, setWalkInBooked] = React.useState(false);
  const displayName = turfName.trim() || 'Greenlane Turf';

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm sm:rounded-3xl md:shadow-lg">
      {/* Header strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/50 px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
            Owner console
          </p>
          <p className="truncate text-xs font-semibold text-foreground">{displayName} · Friday</p>
        </div>
        <span className="rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-[10px] font-bold text-primary">
          Works on iPhone &amp; Android
        </span>
      </div>

      {/* 3 tactile tabs */}
      <div
        role="tablist"
        aria-label="Owner console views"
        className="grid grid-cols-3 border-b border-border bg-card px-2 pt-2 sm:px-3"
      >
        {[
          { id: 'calendar' as const, label: 'Calendar', icon: CalendarRange },
          { id: 'sources' as const, label: 'Sources', icon: BarChart3 },
          { id: 'upi' as const, label: 'Payouts', icon: IndianRupee },
        ].map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={cn(
                'flex min-h-11 items-center justify-center gap-1.5 border-b-2 px-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                active
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              <item.icon className="size-3.5 shrink-0" aria-hidden />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab panels */}
      <div className="p-4 sm:p-5">
        {tab === 'calendar' ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">Pitch A · Tonight</span>
              <span>Synced with live site</span>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/45 px-3.5 py-3 text-xs">
              <div className="min-w-0">
                <p className="font-semibold tabular-nums text-foreground">6:00 PM - 7:00 PM</p>
                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">Walk-in · Rahul &amp; team</p>
              </div>
              <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-bold text-primary">
                Paid · {formatInr(1200)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/45 px-3.5 py-3 text-xs">
              <div className="min-w-0">
                <p className="font-semibold tabular-nums text-foreground">7:00 PM - 8:00 PM</p>
                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">Online · Google Maps · UPI</p>
              </div>
              <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-bold text-primary">
                Confirmed · {formatInr(1400)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-50/80 px-3.5 py-3 text-xs dark:bg-amber-950/35">
              <div className="min-w-0">
                <p className="font-semibold tabular-nums text-foreground">8:00 PM - 9:00 PM</p>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-amber-800 dark:text-amber-300">
                  <Clock className="size-3 shrink-0" aria-hidden /> Online UPI hold · 08:42 left
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold text-amber-900 dark:bg-amber-900/60 dark:text-amber-200">
                Held
              </span>
            </div>

            <div
              className={cn(
                'flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-xs transition-colors',
                walkInBooked
                  ? 'border-primary/30 bg-primary/10'
                  : 'border-dashed border-border bg-card'
              )}
            >
              <div className="min-w-0">
                <p className="font-semibold tabular-nums text-foreground">9:00 PM - 10:00 PM</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {walkInBooked ? 'Walk-in added · Locked on website' : `Open · ${formatInr(1400)}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWalkInBooked((v) => !v)}
                className={cn(
                  'inline-flex min-h-10 shrink-0 items-center gap-1 rounded-lg px-3 text-[11px] font-semibold transition-colors',
                  walkInBooked
                    ? 'border border-primary/30 bg-card text-primary'
                    : 'bg-primary text-primary-foreground hover:bg-primary/90'
                )}
              >
                {walkInBooked ? (
                  <>
                    <CheckCircle2 className="size-3.5" aria-hidden /> Undo
                  </>
                ) : (
                  <>
                    <Plus className="size-3.5" aria-hidden /> Add walk-in
                  </>
                )}
              </button>
            </div>
          </div>
        ) : tab === 'sources' ? (
          <div className="space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-xs font-semibold text-foreground">Where your bookings came from</p>
              <span className="text-[11px] font-semibold tabular-nums text-primary">
                110 direct slots
              </span>
            </div>

            <div className="space-y-3">
              {TRAFFIC_SOURCES.map((source) => (
                <div key={source.label}>
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium text-foreground">{source.label}</span>
                    <span className="shrink-0 font-semibold tabular-nums text-muted-foreground">
                      {source.bookings} ({source.share}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${source.share}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <p className="rounded-xl border border-border bg-secondary/45 px-3.5 py-2.5 text-[11px] leading-5 text-muted-foreground">
              Every booking automatically records whether the player tapped from Google Maps,
              WhatsApp, Instagram, or search.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-primary/25 bg-primary/10 px-3.5 py-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
                <ShieldCheck className="size-4 shrink-0" aria-hidden />
                Razorpay · Connected
              </span>
              <span className="font-bold text-primary">Direct to bank</span>
            </div>

            <ul className="divide-y divide-border rounded-xl border border-border bg-secondary/45">
              {SETTLEMENTS.map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-3 px-3.5 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">{row.team}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {row.id} · {row.provider}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-bold tabular-nums text-foreground">{formatInr(row.amount)}</p>
                    <p className="text-[10px] font-semibold text-primary">{row.status}</p>
                  </div>
                </li>
              ))}
            </ul>

            <p className="text-[11px] leading-5 text-muted-foreground">
              Online UPI and card payments go straight to your connected Razorpay merchant account,
              with automatic Pay at Venue fallback.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

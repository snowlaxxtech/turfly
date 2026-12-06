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
  { id: 'BT-8491', team: 'Indiranagar FC · 7 PM', provider: 'Razorpay UPI', amount: 1400, status: 'Settled T+1' },
  { id: 'BT-8492', team: 'Kormangala XI · 8 PM', provider: 'Razorpay UPI', amount: 1800, status: 'Settled T+1' },
  { id: 'BT-8493', team: 'Walk-in · Desk Counter', provider: 'Pay at Venue', amount: 1200, status: 'Collected cash' },
];

export function OwnerConsolePeek() {
  const [tab, setTab] = React.useState<ConsoleTab>('calendar');
  const [walkInBooked, setWalkInBooked] = React.useState(false);

  return (
    <div className="overflow-hidden rounded-3xl border border-[#122019]/12 bg-white shadow-[0_24px_60px_-30px_rgba(18,32,25,0.22)]">
      {/* Header strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#122019]/8 bg-[#FAF9F6] px-4 py-3 sm:px-5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#14533C]">
            Owner console
          </p>
          <p className="text-xs font-semibold text-[#122019]">Greenlane Turf · Friday</p>
        </div>
        <span className="rounded-full border border-[#14533C]/20 bg-[#EEF6F1] px-2.5 py-1 text-[10px] font-bold text-[#14533C]">
          Works on iPhone &amp; Android
        </span>
      </div>

      {/* 3 tactile tabs */}
      <div
        role="tablist"
        aria-label="Owner console views"
        className="grid grid-cols-3 border-b border-[#122019]/10 bg-white px-2 pt-2 sm:px-3"
      >
        {[
          { id: 'calendar' as const, label: 'Calendar', icon: CalendarRange },
          { id: 'sources' as const, label: 'Sources', icon: BarChart3 },
          { id: 'upi' as const, label: 'Direct UPI', icon: IndianRupee },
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
                'flex min-h-11 items-center justify-center gap-1.5 border-b-2 px-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14533C]',
                active
                  ? 'border-[#14533C] text-[#122019]'
                  : 'border-transparent text-[#617169] hover:text-[#122019]'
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
            <div className="flex items-center justify-between text-xs text-[#54645C]">
              <span className="font-semibold text-[#122019]">Pitch A · Tonight</span>
              <span>Synced with live site</span>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#122019]/10 bg-[#FAF9F6] px-3.5 py-3 text-xs">
              <div>
                <p className="font-semibold tabular-nums text-[#122019]">6:00 PM - 7:00 PM</p>
                <p className="mt-0.5 text-[11px] text-[#54645C]">Walk-in · Rahul &amp; team</p>
              </div>
              <span className="rounded-full bg-[#E8EFEA] px-2.5 py-1 text-[10px] font-bold text-[#14533C]">
                Paid · {formatInr(1200)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#122019]/10 bg-[#FAF9F6] px-3.5 py-3 text-xs">
              <div>
                <p className="font-semibold tabular-nums text-[#122019]">7:00 PM - 8:00 PM</p>
                <p className="mt-0.5 text-[11px] text-[#54645C]">Online · Google Maps · PhonePe UPI</p>
              </div>
              <span className="rounded-full bg-[#E8EFEA] px-2.5 py-1 text-[10px] font-bold text-[#14533C]">
                Confirmed · {formatInr(1400)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-600/25 bg-amber-50/70 px-3.5 py-3 text-xs">
              <div>
                <p className="font-semibold tabular-nums text-[#122019]">8:00 PM - 9:00 PM</p>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-amber-800">
                  <Clock className="size-3" aria-hidden /> Online UPI hold · 08:42 left
                </p>
              </div>
              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold text-amber-900">
                Held
              </span>
            </div>

            <div
              className={cn(
                'flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-xs transition-colors',
                walkInBooked
                  ? 'border-[#14533C]/30 bg-[#EEF6F1]'
                  : 'border-dashed border-[#122019]/20 bg-white'
              )}
            >
              <div>
                <p className="font-semibold tabular-nums text-[#122019]">9:00 PM - 10:00 PM</p>
                <p className="mt-0.5 text-[11px] text-[#54645C]">
                  {walkInBooked ? 'Walk-in added · Locked on website' : `Open · ${formatInr(1400)}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWalkInBooked((v) => !v)}
                className={cn(
                  'inline-flex min-h-9 items-center gap-1 rounded-lg px-3 text-[11px] font-semibold transition-colors',
                  walkInBooked
                    ? 'border border-[#14533C]/30 bg-white text-[#14533C]'
                    : 'bg-[#14533C] text-white hover:bg-[#104431]'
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
              <p className="text-xs font-semibold text-[#122019]">Where your bookings came from</p>
              <span className="text-[11px] font-semibold tabular-nums text-[#14533C]">
                110 direct slots · ₹0 cut
              </span>
            </div>

            <div className="space-y-3">
              {TRAFFIC_SOURCES.map((source) => (
                <div key={source.label}>
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium text-[#122019]">{source.label}</span>
                    <span className="shrink-0 font-semibold tabular-nums text-[#4D5E55]">
                      {source.bookings} ({source.share}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#EFECE4]">
                    <div
                      className="h-full rounded-full bg-[#14533C]"
                      style={{ width: `${source.share}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <p className="rounded-xl border border-[#122019]/8 bg-[#FAF9F6] px-3.5 py-2.5 text-[11px] leading-5 text-[#54645C]">
              Every booking automatically records whether the player tapped from Google Maps,
              WhatsApp, Instagram, or search.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#14533C]/20 bg-[#EEF6F1] px-3.5 py-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#14533C]">
                <ShieldCheck className="size-4 shrink-0" aria-hidden />
                Razorpay · Connected
              </span>
              <span className="font-bold text-[#14533C]">0% BookTurfly fee · 0.8% PG</span>
            </div>

            <ul className="divide-y divide-[#122019]/10 rounded-xl border border-[#122019]/10 bg-[#FAF9F6]">
              {SETTLEMENTS.map((row) => (
                <li key={row.id} className="flex items-center justify-between gap-3 px-3.5 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#122019]">{row.team}</p>
                    <p className="mt-0.5 text-[11px] text-[#54645C]">
                      {row.id} · {row.provider}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-bold tabular-nums text-[#122019]">{formatInr(row.amount)}</p>
                    <p className="text-[10px] font-semibold text-[#14533C]">{row.status}</p>
                  </div>
                </li>
              ))}
            </ul>

            <p className="text-[11px] leading-5 text-[#54645C]">
              Direct bank settlement (T+1 / Instant) via your connected Razorpay merchant account
              (standard 0.8% Razorpay gateway fee, 0% BookTurfly cut), with automatic Pay at Venue
              fallback.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

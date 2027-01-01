'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  CalendarRange,
  CheckCircle2,
  CloudRain,
  IndianRupee,
  Pencil,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  Smartphone,
  Tags,
} from 'lucide-react';
import { WeeklySlotGrid } from '@/components/owner/WeeklySlotGrid';
import { TimeBlockPriceGrid } from '@/components/owner/TimeBlockPriceGrid';
import { QrImage } from '@/components/booking/QrImage';
import { CheckmarkDraw } from '@/components/ui/CheckmarkDraw';
import { HoldToConfirmButton } from '@/components/ui/HoldToConfirmButton';
import { NumberOdometer } from '@/components/ui/NumberOdometer';
import { cn } from '@/lib/utils';

type ConsoleTab = 'grid' | 'pricing' | 'cash' | 'checkin';

const DEMO_TABS: Array<{ id: ConsoleTab; label: string; icon: typeof CalendarRange }> = [
  { id: 'grid', label: 'Today Grid', icon: CalendarRange },
  { id: 'pricing', label: 'Price Grid', icon: Tags },
  { id: 'cash', label: 'Cash Desk', icon: Banknote },
  { id: 'checkin', label: 'Check-In', icon: ScanLine },
];

export function InteractiveOwnerConsoleDemo() {
  const [tab, setTab] = React.useState<ConsoleTab>('grid');
  const [turfName, setTurfName] = React.useState('Greenlane Turf');
  const [editingName, setEditingName] = React.useState(false);

  // Live interactive state inside the demo console
  const [walkInCount, setWalkInCount] = React.useState(4);
  const [onlineCount] = React.useState(9);
  const [cashDrawerInr, setCashDrawerInr] = React.useState(4200);
  const [onlineSettledInr] = React.useState(12600);
  const [lastActionBanner, setLastActionBanner] = React.useState<string | null>(null);

  const [handoverApproved, setHandoverApproved] = React.useState(false);
  const [checkedInSample, setCheckedInSample] = React.useState(false);
  const [rainPaused, setRainPaused] = React.useState(false);

  const totalBooked = onlineCount + walkInCount;
  const occupancyPct = Math.min(98, Math.round((totalBooked / 16) * 100));
  const displayName = turfName.trim() || 'Your Turf';
  const sampleBalanceUpi = `upi://pay?pa=greenlane.turf@okhdfcbank&pn=${encodeURIComponent(displayName)}&am=910.00&cu=INR&tn=${encodeURIComponent('Balance BTF-8942')}`;

  return (
    <div className="min-h-dvh bg-background text-foreground lg:grid lg:grid-cols-[260px_minmax(0,1fr)]">
      {/* Desktop App Sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-border bg-card lg:flex">
        <div className="border-b border-border px-5 py-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden /> Back to bookturfly.in
          </Link>
          <p className="mt-3 text-[10px] font-extrabold uppercase tracking-[0.16em] text-primary">
            Interactive Owner Demo
          </p>
          <p className="mt-0.5 truncate font-display text-lg font-bold text-foreground">
            {displayName}
          </p>
        </div>

        <nav aria-label="Owner demo sections" className="flex-1 space-y-1 p-3">
          {DEMO_TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  'flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition-colors',
                  active
                    ? 'bg-primary/12 text-primary'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                )}
              >
                <Icon className="size-4" aria-hidden />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-border p-4">
          <Link
            href="/demo-website"
            className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-border bg-background px-3 text-xs font-bold text-foreground hover:border-primary/40"
          >
            <Smartphone className="size-3.5 text-primary" aria-hidden /> Live Website Preview
          </Link>
          <Link
            href="/owner/signup"
            className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-bold text-primary-foreground hover:bg-primary/90"
          >
            Launch in 2-3 hours <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </aside>

      {/* Main Mobile-First App Viewport */}
      <div className="flex min-w-0 flex-col">
        {/* Native Sticky App Header */}
        <header className="sticky top-0 z-30 border-b border-border bg-card/95 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3.5 py-2.5 sm:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <Link
                href="/"
                aria-label="Back to BookTurfly home"
                className="grid size-10 shrink-0 place-items-center rounded-full border border-border bg-background text-foreground hover:bg-muted lg:hidden"
              >
                <ArrowLeft className="size-4" aria-hidden />
              </Link>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary/12 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-primary">
                    <span className="size-1.5 rounded-full bg-primary" aria-hidden /> Live Demo
                  </span>
                </div>
                {editingName ? (
                  <input
                    type="text"
                    value={turfName}
                    onChange={(event) => setTurfName(event.target.value)}
                    onBlur={() => setEditingName(false)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') setEditingName(false);
                    }}
                    autoFocus
                    maxLength={48}
                    aria-label="Your turf name"
                    className="mt-0.5 h-8 w-44 rounded-lg border border-primary bg-background px-2 text-base font-bold text-foreground outline-none sm:text-sm"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditingName(true)}
                    className="mt-0.5 inline-flex max-w-[175px] items-center gap-1.5 truncate font-display text-sm font-bold text-foreground sm:max-w-xs sm:text-base"
                    title="Tap to try with your own turf name"
                  >
                    <span className="truncate">{displayName}</span>
                    <Pencil className="size-3 shrink-0 text-muted-foreground" aria-hidden />
                  </button>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <Link
                href="/demo-website"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-secondary/70 px-3 text-[11px] font-bold text-foreground hover:bg-secondary sm:px-3.5 sm:text-xs"
              >
                <Smartphone className="size-3.5 text-primary" aria-hidden />
                <span className="hidden min-[390px]:inline">Player Site</span>
                <span className="min-[390px]:hidden">Site</span>
              </Link>
              <Link
                href="/owner/signup"
                className="inline-flex min-h-10 items-center gap-1 rounded-full bg-primary px-3.5 text-[11px] font-bold text-primary-foreground shadow-xs hover:bg-primary/90 sm:px-4 sm:text-xs"
              >
                <span>Go Live</span>
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </div>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="mx-auto w-full max-w-5xl flex-1 space-y-5 px-3.5 py-4 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-6 lg:pb-10">
          {/* Interactive KPI Pulse Strip */}
          <section aria-label="Today venue summary" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
            <div className="rounded-2xl border border-border bg-card p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                Today Occupancy
              </p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-foreground">
                <NumberOdometer value={`${occupancyPct}%`} />
              </p>
              <p className="mt-0.5 text-[11px] text-primary font-semibold">
                {onlineCount} online · {walkInCount} walk-in
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                Direct UPI Settled
              </p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-primary">
                <NumberOdometer value={`₹${onlineSettledInr.toLocaleString('en-IN')}`} />
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">0% BookTurfly cut</p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                Desk Cash Drawer
              </p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-foreground">
                <NumberOdometer value={`₹${cashDrawerInr.toLocaleString('en-IN')}`} />
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {handoverApproved ? 'Handover approved' : 'Held by Ramesh'}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                Commission Saved
              </p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                <NumberOdometer value={`₹${Math.round((onlineSettledInr + cashDrawerInr) * 0.12).toLocaleString('en-IN')}`} />
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">Today vs 12% apps</p>
            </div>
          </section>

          {lastActionBanner ? (
            <div
              role="status"
              className="flex items-center justify-between gap-2 rounded-2xl border border-primary/30 bg-primary/10 px-4 py-3 text-xs font-semibold text-foreground"
            >
              <span className="flex items-center gap-2">
                <CheckmarkDraw size={18} tone="primary" className="shrink-0" />
                {lastActionBanner}
              </span>
              <button
                type="button"
                onClick={() => setLastActionBanner(null)}
                className="text-[11px] font-bold text-primary underline"
              >
                Dismiss
              </button>
            </div>
          ) : null}

          {/* TAB 1: Today & Weekly Grid */}
          {tab === 'grid' ? (
            <section className="space-y-4">
              <div>
                <h1 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                  Gate, phone or app. One live calendar.
                </h1>
                <p className="mt-1 text-xs leading-5 text-muted-foreground sm:text-sm">
                  Tap any dark open cell below to add a Walk-in (W), Phone Hold (P), or Maintenance
                  Block in 2 taps. Watch your live drawer &amp; occupancy KPIs update above.
                </p>
              </div>

              <WeeklySlotGrid
                title={`This week · ${displayName} (Ground 1)`}
                interactiveDemo
                onCellAction={({ action }) => {
                  if (action === 'walk_in') {
                    setWalkInCount((n) => n + 1);
                    setCashDrawerInr((v) => v + 1200);
                    setLastActionBanner('Walk-in booked (+₹1,200 added to Desk Cash Drawer, slot locked on player site).');
                  } else if (action === 'phone') {
                    setLastActionBanner('Phone hold placed (P). Players see this hour as unavailable immediately.');
                  } else if (action === 'blocked') {
                    setLastActionBanner('Slot blocked for maintenance or tournament. Zero online clashes possible.');
                  } else {
                    setLastActionBanner('Slot released back to open availability.');
                  }
                }}
              />
            </section>
          ) : null}

          {/* TAB 2: Dynamic Price Grid */}
          {tab === 'pricing' ? (
            <section className="space-y-4">
              <div>
                <h1 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                  Charge more at 8 PM. Less at 3 PM.
                </h1>
                <p className="mt-1 text-xs leading-5 text-muted-foreground sm:text-sm">
                  Tap any ₹ cell to change weekday, weekend, floodlight, or 11 PM-2 AM box cricket
                  night rates. BookTurfly never alters your prices automatically.
                </p>
              </div>
              <TimeBlockPriceGrid
                title={`Price grid · ${displayName} (Ground 1)`}
                includeLateNight
              />
            </section>
          ) : null}

          {/* TAB 3: Cash & Anti-Leakage Handover */}
          {tab === 'cash' ? (
            <section className="space-y-4">
              <div>
                <h1 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                  Who is holding cash &amp; shift handover
                </h1>
                <p className="mt-1 text-xs leading-5 text-muted-foreground sm:text-sm">
                  Stop gate cash leakage. Track every rupee held by shift caretakers and verify
                  handovers with dual-control owner sign-off after your 2 AM business-day cutoff.
                </p>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-primary">
                        Shift Custody Trail
                      </p>
                      <h2 className="mt-1 font-display text-lg font-bold text-foreground">
                        Evening Shift · Ramesh (Caretaker)
                      </h2>
                    </div>
                    <span
                      className={cn(
                        'rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider',
                        handoverApproved
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                      )}
                    >
                      {handoverApproved ? 'Approved' : 'Pending Sign-off'}
                    </span>
                  </div>

                  <dl className="divide-y divide-border text-sm">
                    <div className="flex justify-between py-2.5">
                      <dt className="text-muted-foreground">Walk-in Cash Logged</dt>
                      <dd className="font-bold tabular-nums text-foreground">₹{cashDrawerInr.toLocaleString('en-IN')}</dd>
                    </div>
                    <div className="flex justify-between py-2.5">
                      <dt className="text-muted-foreground">Online UPI Settled to Bank</dt>
                      <dd className="font-bold tabular-nums text-primary">₹{onlineSettledInr.toLocaleString('en-IN')}</dd>
                    </div>
                    <div className="flex justify-between py-2.5">
                      <dt className="text-muted-foreground">Declared Cash Handover</dt>
                      <dd className="font-bold tabular-nums text-foreground">₹{cashDrawerInr.toLocaleString('en-IN')} (₹0 variance)</dd>
                    </div>
                  </dl>

                  {handoverApproved ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                      <span className="flex items-center gap-1.5">
                        <ShieldCheck className="size-4 shrink-0" aria-hidden />
                        Shift handover locked &amp; audited.
                      </span>
                      <button
                        type="button"
                        onClick={() => setHandoverApproved(false)}
                        className="inline-flex items-center gap-1 underline"
                      >
                        <RotateCcw className="size-3" aria-hidden /> Reset
                      </button>
                    </div>
                  ) : (
                    <HoldToConfirmButton
                      onConfirm={() => {
                        setHandoverApproved(true);
                        setLastActionBanner('Shift handover approved! Immutable audit record saved for tonight.');
                      }}
                      className="min-h-12 w-full rounded-xl text-sm shadow-xs"
                      holdHint="Hold for 0.8s to lock shift handover"
                    >
                      <CheckCircle2 className="size-4" aria-hidden /> Hold to approve ₹{cashDrawerInr.toLocaleString('en-IN')} Cash Handover
                    </HoldToConfirmButton>
                  )}
                </div>

                {/* Amount-Locked Balance UPI QR Preview */}
                <div className="rounded-2xl border border-border bg-card p-5">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-primary">
                    Anti-Leakage Gate QR
                  </p>
                  <h2 className="mt-1 font-display text-lg font-bold text-foreground">
                    Amount-Locked Balance UPI QR
                  </h2>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Player paid 35% online advance (₹490). At the gate, caretaker flashes this
                    amount-locked QR for the exact remaining ₹910 straight to your bank.
                  </p>
                  <div className="mt-4 flex flex-col items-center rounded-2xl border border-border bg-white p-4 text-center">
                    <QrImage
                      value={sampleBalanceUpi}
                      label="Sample amount-locked UPI balance QR for 910 rupees"
                      size={156}
                    />
                    <p className="mt-2.5 text-sm font-extrabold tabular-nums text-slate-900">
                      Exact Balance Locked: ₹910
                    </p>
                    <p className="text-[11px] text-slate-600">
                      Zero personal QR diversion · Zero fake screenshot scams
                    </p>
                  </div>
                </div>
              </div>
            </section>
          ) : null}

          {/* TAB 4: Check-In & Monsoon Rain Credits */}
          {tab === 'checkin' ? (
            <section className="space-y-4">
              <div>
                <h1 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                  1-Tap QR Check-In &amp; Monsoon Rain Pause
                </h1>
                <p className="mt-1 text-xs leading-5 text-muted-foreground sm:text-sm">
                  Test how your caretaker scans player QR passes and pauses wet hours during heavy
                  monsoon rain without losing revenue to cash refunds.
                </p>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
                  <div className="flex items-center gap-2.5">
                    <span className="grid size-10 place-items-center rounded-xl bg-primary/12 text-primary">
                      <ScanLine className="size-5" aria-hidden />
                    </span>
                    <div>
                      <h2 className="font-display text-base font-bold text-foreground">
                        Gate Pass Check-In (BTF-8942)
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        Rohan Sharma · Pitch A (5v5) · 8:00 PM - 9:00 PM
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-xl border border-border bg-background p-3 text-center">
                    <div>
                      <p className="text-[10px] font-bold uppercase text-muted-foreground">Total</p>
                      <p className="mt-0.5 text-sm font-extrabold tabular-nums">₹1,400</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-muted-foreground">35% Paid</p>
                      <p className="mt-0.5 text-sm font-extrabold tabular-nums text-primary">₹490</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase text-muted-foreground">Balance</p>
                      <p className="mt-0.5 text-sm font-extrabold tabular-nums text-amber-600">₹910</p>
                    </div>
                  </div>

                  {checkedInSample ? (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                      <span className="flex items-center gap-1.5">
                        <CheckCircle2 className="size-4 shrink-0" aria-hidden />
                        Rohan checked in · Balance ₹910 flagged for gate QR.
                      </span>
                      <button
                        type="button"
                        onClick={() => setCheckedInSample(false)}
                        className="underline"
                      >
                        Reset
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setCheckedInSample(true);
                        setLastActionBanner('QR Pass BTF-8942 checked in! Remaining ₹910 balance highlighted.');
                      }}
                      className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground hover:bg-primary/90 active:scale-[0.99]"
                    >
                      <ScanLine className="size-4" aria-hidden /> Simulate QR Pass Scan
                    </button>
                  )}
                </div>

                <div className="rounded-2xl border border-sky-500/30 bg-sky-500/[0.05] p-5 space-y-4">
                  <div className="flex items-center gap-2.5">
                    <span className="grid size-10 place-items-center rounded-xl bg-sky-500/15 text-sky-700 dark:text-sky-300">
                      <CloudRain className="size-5" aria-hidden />
                    </span>
                    <div>
                      <h2 className="font-display text-base font-bold text-foreground">
                        1-Tap Monsoon Rain Pause
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        Tonight 7:00 PM - 9:00 PM · 3 advance bookings impacted
                      </p>
                    </div>
                  </div>

                  <p className="text-xs leading-5 text-muted-foreground">
                    Instead of refunding UPI advances in cash, convert wet hours into 14-day
                    reschedule credits redeemable automatically on future slots.
                  </p>

                  {rainPaused ? (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-sky-500/35 bg-card p-3 text-xs font-semibold text-foreground">
                      <span className="flex items-center gap-1.5">
                        <ShieldCheck className="size-4 shrink-0 text-sky-600" aria-hidden />
                        3 teams issued 14-day rain credits (₹0 cash refund bleed).
                      </span>
                      <button
                        type="button"
                        onClick={() => setRainPaused(false)}
                        className="font-bold text-primary underline"
                      >
                        Reset
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setRainPaused(true);
                        setLastActionBanner('Monsoon Rain Pause applied: 3 bookings converted to 14-day reschedule credits.');
                      }}
                      className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 text-sm font-bold text-white hover:bg-sky-700 active:scale-[0.99]"
                    >
                      <CloudRain className="size-4" aria-hidden /> Trigger 7 PM-9 PM Rain Pause
                    </button>
                  )}
                </div>
              </div>
            </section>
          ) : null}

          {/* Launch Banner inside Console Demo */}
          <section className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-[#0B3D2E] p-5 text-white sm:flex-row sm:items-center sm:p-6">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#4ADE80]">
                <IndianRupee className="size-3" aria-hidden /> Custom rates on onboarding · 0% commission · Live in 2-3 hours
              </p>
              <h2 className="mt-1 font-display text-lg font-bold sm:text-xl">
                Want this live for {displayName}?
              </h2>
            </div>
            <Link
              href="/owner/signup"
              className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#4ADE80] px-5 text-xs font-extrabold text-[#062118] hover:brightness-105 sm:w-auto"
            >
              Launch my turf now <ArrowRight className="size-4" aria-hidden />
            </Link>
          </section>
        </main>
      </div>

      {/* Native Mobile 4-Tab Bottom Navigation Bar for the Demo Console */}
      <nav
        aria-label="Owner console demo tabs"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] shadow-[0_-8px_24px_-14px_rgba(0,0,0,0.22)] backdrop-blur-xl lg:hidden"
      >
        <ul className="grid grid-cols-4">
          {DEMO_TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <li key={item.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => setTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex min-h-[58px] w-full flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[10px] font-bold transition-transform active:scale-95',
                    active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <span
                    className={cn(
                      'grid h-7 w-11 place-items-center rounded-full transition-colors',
                      active ? 'bg-primary/14 text-primary' : 'bg-transparent'
                    )}
                  >
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span className="max-w-full truncate">{item.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

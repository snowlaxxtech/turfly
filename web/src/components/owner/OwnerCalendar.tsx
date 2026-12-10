'use client';

import React, { useMemo, useState, useActionState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { createManualBooking, createClosure } from '@/app/owner/venue-actions';
import {
  Loader2,
  Plus,
  Ban,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Clock,
  CheckCircle2,
  Lock,
  Sparkles,
  X,
  ScanLine,
  BookOpen,
} from 'lucide-react';
import { fetchSlots, type Slot } from '@/lib/client/slots';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import { RainPausePanel } from '@/components/owner/RainPausePanel';
import { WeeklySlotGrid, type WeeklyGridCellData } from '@/components/owner/WeeklySlotGrid';

type ViewMode = 'day' | 'week' | 'month';
type Court = { id: string; name: string; supported_sports: string[]; default_duration_minutes: number };
type HoursRow = { weekday: number; open_time: string; close_time: string; is_closed?: boolean; court_id?: string | null };
type SlotMap = Record<string, Slot[]>;
type DayCounts = { booked: number; held: number; blocked: number; available: number };

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const weekdayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const isoDate = (d: Date) => d.toISOString().slice(0, 10);
const todayInIst = () => isoDate(new Date(Date.now() + 330 * 60_000));
const parseIso = (value: string) => new Date(`${value}T12:00:00Z`);
const addDays = (value: string, amount: number) => isoDate(new Date(parseIso(value).getTime() + amount * 86_400_000));

function prettyDate(value: string, options: Intl.DateTimeFormatOptions = {}) {
  return parseIso(value).toLocaleDateString('en-IN', { timeZone: 'UTC', ...options });
}

function startOfWeek(value: string) {
  return addDays(value, -((parseIso(value).getUTCDay() + 6) % 7));
}

function weekDates(weekStart: string) {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

function monthDates(firstOfMonth: string) {
  const start = `${firstOfMonth.slice(0, 7)}-01`;
  const d = parseIso(start);
  const total = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  return Array.from({ length: total }, (_, i) => addDays(start, i));
}

function monthGridDays(month: string) {
  const first = `${month}-01`;
  const days = monthDates(first);
  const last = days[days.length - 1];
  const trailing = 6 - ((parseIso(last).getUTCDay() + 6) % 7);
  const gridEnd = addDays(last, trailing);
  const out: string[] = [];
  for (let d = startOfWeek(first); d <= gridEnd; d = addDays(d, 1)) out.push(d);
  return out;
}

function shiftMonth(value: string, delta: number) {
  const d = parseIso(value);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + delta;
  const day = Math.min(d.getUTCDate(), new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
  return isoDate(new Date(Date.UTC(year, month, day, 12)));
}

function hoursFor(hours: HoursRow[], courtId: string, date: string) {
  const weekday = parseIso(date).getUTCDay();
  return hours.find((x) => x.weekday === weekday && (!x.court_id || x.court_id === courtId));
}

function isCourtClosed(hours: HoursRow[], courtId: string, date: string) {
  const h = hoursFor(hours, courtId, date);
  return !h || !!h.is_closed;
}

function slotClasses(status: Slot['status'], selected = false) {
  const ring = selected ? 'ring-2 ring-primary ring-offset-1 ring-offset-card' : '';
  switch (status) {
    case 'booked':
      return `border-primary/40 bg-primary/12 text-primary hover:bg-primary/20 ${ring}`;
    case 'held':
      return `border-amber-500/40 bg-amber-500/12 text-amber-800 dark:text-amber-300 hover:bg-amber-500/20 ${ring}`;
    case 'blocked':
      return `border-destructive/35 bg-destructive/10 text-destructive hover:bg-destructive/15 ${ring}`;
    case 'past':
      return `border-border/70 bg-muted/50 text-muted-foreground/55 ${ring}`;
    default:
      return `border-border bg-background text-foreground hover:border-primary/50 hover:bg-primary/[0.04] ${ring}`;
  }
}

type BookingRef = {
  id: string;
  court_id: string;
  starts_at: string;
  ends_at: string;
  status: string;
  booking_source?: string | null;
  public_code?: string | null;
  customer_name?: string | null;
};

export default function OwnerCalendar({
  venueId,
  courts,
  hours,
  initialBookings = [],
}: {
  venueId: string;
  courts: Court[];
  hours: HoursRow[];
  initialBookings?: BookingRef[];
}) {
  const [view, setView] = useState<ViewMode>('week');
  const [date, setDate] = useState(() => todayInIst());
  const [courtFilter, setCourtFilter] = useState<string>('all');
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);
  const [range, setRange] = useState<{ key: string; slots: SlotMap } | null>(null);
  const [showForm, setShowForm] = useState<'booking' | 'closure' | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [prefill, setPrefill] = useState<{ courtId?: string; startTime?: string; endTime?: string } | null>(null);

  const today = todayInIst();
  const courtIds = useMemo(() => courts.map((c) => c.id), [courts]);
  const courtIdsKey = courtIds.join(',');
  const visibleCourts = useMemo(
    () => (courtFilter === 'all' ? courts : courts.filter((c) => c.id === courtFilter)),
    [courts, courtFilter]
  );
  const weekStart = useMemo(() => startOfWeek(date), [date]);
  const weekDays = useMemo(() => weekDates(weekStart), [weekStart]);
  const visibleMonth = useMemo(() => date.slice(0, 7), [date]);
  const monthDays = useMemo(() => monthDates(`${visibleMonth}-01`), [visibleMonth]);
  const monthGrid = useMemo(() => monthGridDays(visibleMonth), [visibleMonth]);
  const periodKey = view === 'week' ? weekStart : view === 'month' ? visibleMonth : '';
  const rangeKey = `${venueId}:${periodKey}:${refreshTick}`;
  const rangeSlots = range?.key === rangeKey ? range.slots : null;
  const rangeLoading = view !== 'day' && !rangeSlots;

  const refreshNow = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    if (courtIds.length === 0) {
      setSlots([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetchSlots(courtIds, date, venueId)
      .then((all) => {
        if (cancelled) return;
        setSlots(all);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setSlots([]);
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, venueId, courtIdsKey, refreshTick]);

  useEffect(() => {
    if (view === 'day' || courtIds.length === 0) return;
    let cancelled = false;
    const days = view === 'week' ? weekDays : monthDays;
    const loadDay = async (d: string) => {
      try {
        return [d, await fetchSlots(courtIds, d, venueId)] as const;
      } catch {
        return [d, [] as Slot[]] as const;
      }
    };
    Promise.all(days.map(loadDay)).then((entries) => {
      if (cancelled) return;
      const loaded: SlotMap = {};
      entries.forEach(([d, list]) => {
        loaded[d] = list;
      });
      setRange({ key: `${venueId}:${periodKey}:${refreshTick}`, slots: loaded });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, periodKey, venueId, courtIdsKey, refreshTick]);

  const byCourt = useMemo(() => {
    const map: Record<string, Slot[]> = {};
    (slots || []).forEach((s) => {
      (map[s.court_id] ||= []).push(s);
    });
    return map;
  }, [slots]);

  const dayStats = useMemo(() => {
    const activeSlots = (slots || []).filter(
      (s) => courtFilter === 'all' || s.court_id === courtFilter
    );
    let booked = 0;
    let available = 0;
    let held = 0;
    let blocked = 0;
    for (const s of activeSlots) {
      if (s.status === 'booked') booked += 1;
      else if (s.status === 'available') available += 1;
      else if (s.status === 'held') held += 1;
      else if (s.status === 'blocked') blocked += 1;
    }
    const bookable = booked + available + held;
    const occupancy = bookable > 0 ? Math.round((booked / bookable) * 100) : 0;
    return { booked, available, held, blocked, total: activeSlots.length, occupancy };
  }, [slots, courtFilter]);

  const byDateCourt = useMemo(() => {
    const map: Record<string, Record<string, Slot[]>> = {};
    if (!rangeSlots) return map;
    Object.entries(rangeSlots).forEach(([d, list]) => {
      const perCourt: Record<string, Slot[]> = {};
      list.forEach((s) => {
        (perCourt[s.court_id] ||= []).push(s);
      });
      map[d] = perCourt;
    });
    return map;
  }, [rangeSlots]);

  const counts = useMemo(() => {
    const map: Record<string, DayCounts> = {};
    if (!rangeSlots) return map;
    Object.entries(rangeSlots).forEach(([d, list]) => {
      const day: DayCounts = { booked: 0, held: 0, blocked: 0, available: 0 };
      list.forEach((s) => {
        if (s.status === 'booked') day.booked += 1;
        else if (s.status === 'held') day.held += 1;
        else if (s.status === 'blocked') day.blocked += 1;
        else if (s.status === 'available') day.available += 1;
      });
      map[d] = day;
    });
    return map;
  }, [rangeSlots]);

  const openDay = (next: string) => {
    setDate(next);
    setView('day');
    setSelectedSlot(null);
  };

  const navigate = (delta: number) => {
    setSelectedSlot(null);
    setDate((current) => {
      if (view === 'day') return addDays(current, delta);
      if (view === 'week') return addDays(current, delta * 7);
      return shiftMonth(current, delta);
    });
  };

  const handleBookSlot = (slot: Slot) => {
    setPrefill({ courtId: slot.court_id, startTime: slot.start_time, endTime: slot.end_time });
    setShowForm('booking');
    setSelectedSlot(null);
  };

  const handleBlockSlot = (slot: Slot) => {
    setPrefill({ courtId: slot.court_id, startTime: slot.start_time, endTime: slot.end_time });
    setShowForm('closure');
    setSelectedSlot(null);
  };

  const periodTitle =
    view === 'day'
      ? prettyDate(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
      : view === 'week'
        ? `${prettyDate(weekStart, { day: 'numeric', month: 'short' })} - ${prettyDate(weekDays[6], { day: 'numeric', month: 'short', year: 'numeric' })}`
        : prettyDate(`${visibleMonth}-01`, { month: 'long', year: 'numeric' });

  return (
    <div className="space-y-5">
      {/* Top Operator Toolbar */}
      <div className="rounded-2xl border border-border bg-card p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Calendar view" className="inline-flex rounded-xl border border-border bg-background p-0.5">
              {(['day', 'week', 'month'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setView(mode);
                    setSelectedSlot(null);
                  }}
                  aria-pressed={view === mode}
                  className={`h-10 min-w-[3.5rem] rounded-lg px-3 text-xs font-bold capitalize transition-colors ${focusRing} ${
                    view === mode ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => navigate(-1)}
                aria-label={`Previous ${view}`}
                className={`inline-flex size-11 items-center justify-center rounded-xl border border-border bg-background text-muted-foreground transition-colors hover:text-foreground ${focusRing}`}
              >
                <ChevronLeft className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate(1)}
                aria-label={`Next ${view}`}
                className={`inline-flex size-11 items-center justify-center rounded-xl border border-border bg-background text-muted-foreground transition-colors hover:text-foreground ${focusRing}`}
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
            <input
              type="date"
              value={date}
              aria-label="Jump to date"
              onChange={(e) => {
                if (e.target.value) {
                  setDate(e.target.value);
                  setSelectedSlot(null);
                }
              }}
              className={`h-11 rounded-xl border border-input bg-background px-3 text-xs font-semibold focus:border-primary focus:outline-none ${focusRing}`}
            />
            <button
              type="button"
              onClick={() => {
                setDate(today);
                setSelectedSlot(null);
              }}
              className={`h-11 rounded-xl border border-border bg-background px-3 text-xs font-bold text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground ${focusRing}`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={refreshNow}
              aria-label="Refresh schedule"
              className={`inline-flex size-11 items-center justify-center rounded-xl border border-border bg-background text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground ${focusRing}`}
            >
              <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setPrefill(null);
                setShowForm(showForm === 'booking' ? null : 'booking');
              }}
              className={`inline-flex h-11 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground transition-all hover:brightness-110 ${focusRing}`}
            >
              <Plus className="size-4" /> Walk-in booking
            </button>
            <button
              type="button"
              onClick={() => {
                setPrefill(null);
                setShowForm(showForm === 'closure' ? null : 'closure');
              }}
              className={`inline-flex h-11 items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/[0.08] px-4 text-xs font-bold text-amber-800 transition-colors hover:bg-amber-500/15 dark:text-amber-300 ${focusRing}`}
            >
              <Ban className="size-4" /> Block slots
            </button>
          </div>
        </div>

        {/* 7-day quick mobile date strip on Day view */}
        {view === 'day' && (
          <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5 sm:grid sm:grid-cols-7">
            {weekDays.map((d, idx) => {
              const active = d === date;
              const isT = d === today;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setDate(d);
                    setSelectedSlot(null);
                  }}
                  aria-pressed={active}
                  className={`flex min-h-14 min-w-[64px] flex-1 flex-col items-center justify-center rounded-xl border px-2 py-1.5 text-center transition-colors ${focusRing} ${
                    active
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground'
                  }`}
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-75">
                    {weekdayLabels[idx]}
                  </span>
                  <span className="mt-0.5 font-display text-sm font-bold tabular-nums">
                    {parseIso(d).getUTCDate()}
                  </span>
                  {isT && (
                    <span
                      className={`mt-0.5 size-1.5 rounded-full ${
                        active ? 'bg-primary-foreground' : 'bg-primary'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Heading + Court Filter + Legend */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-base font-bold text-foreground sm:text-lg">
              {periodTitle}
            </h2>
            {view === 'day' && date === today && (
              <span className="rounded-full bg-primary/12 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-primary">
                Today
              </span>
            )}
          </div>

          {courts.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by court">
              <button
                type="button"
                onClick={() => setCourtFilter('all')}
                className={`min-h-9 rounded-full border px-3 text-xs font-semibold transition-colors ${focusRing} ${
                  courtFilter === 'all'
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-background text-muted-foreground hover:text-foreground'
                }`}
              >
                All courts ({courts.length})
              </button>
              {courts.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCourtFilter(c.id)}
                  className={`min-h-9 rounded-full border px-3 text-xs font-semibold transition-colors ${focusRing} ${
                    courtFilter === c.id
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-primary" /> Booked</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-amber-400" /> Held</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-destructive" /> Blocked</span>
            <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm border border-border bg-background" /> Open</span>
          </div>
        </div>
      </div>

      {/* Bento Live Day Pulse Strip */}
      {view === 'day' && !loading && courts.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-border bg-card p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Occupancy</p>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <p className="font-display text-2xl font-bold tabular-nums text-foreground">{dayStats.occupancy}%</p>
              <span className="text-[11px] font-semibold text-primary">{dayStats.booked} booked</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${dayStats.occupancy}%` }} />
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-card p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Open slots</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-primary">{dayStats.available}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">Tap any open slot to book</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Held right now</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-amber-700 dark:text-amber-400">{dayStats.held}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">Checkout in progress</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Blocked</p>
            <p className="mt-1 font-display text-2xl font-bold tabular-nums text-destructive">{dayStats.blocked}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">Maintenance or offline</p>
          </div>
        </div>
      )}

      {/* 1-Tap Monsoon Rain-Credit Engine */}
      {courts.length > 0 && (
        <RainPausePanel
          venueId={venueId}
          date={date}
          courts={courts.map((c) => ({ id: c.id, name: c.name }))}
          onCompleted={refreshNow}
        />
      )}

      {/* Interactive Slot Action Drawer */}
      {selectedSlot && (
        <div
          role="region"
          aria-label="Selected slot actions"
          className="rounded-2xl border-2 border-primary/40 bg-card p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-base font-bold text-foreground">{selectedSlot.court_name}</span>
                <span className="rounded-full border border-border bg-background px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                  {selectedSlot.status}
                </span>
                {selectedSlot.is_peak_hour && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.1em] text-amber-800 dark:text-amber-300">
                    <Sparkles className="size-3" aria-hidden /> Peak
                  </span>
                )}
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1 font-mono font-semibold text-foreground">
                  <Clock className="size-3.5 text-primary" aria-hidden /> {selectedSlot.start_time} - {selectedSlot.end_time}
                </span>
                <span>({selectedSlot.duration_minutes} min)</span>
                <span className="font-semibold text-foreground">{formatPaiseToRupees(selectedSlot.price_paise)}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedSlot(null)}
              aria-label="Close slot panel"
              className={`grid size-10 place-items-center rounded-xl border border-border text-muted-foreground hover:text-foreground ${focusRing}`}
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {selectedSlot.status === 'available' && (
              <>
                <button
                  type="button"
                  onClick={() => handleBookSlot(selectedSlot)}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground hover:brightness-110 ${focusRing}`}
                >
                  <Plus className="size-4" /> Book walk-in for {selectedSlot.start_time}
                </button>
                <button
                  type="button"
                  onClick={() => handleBlockSlot(selectedSlot)}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 text-xs font-bold text-amber-800 hover:bg-amber-500/15 dark:text-amber-300 ${focusRing}`}
                >
                  <Ban className="size-4" /> Block {selectedSlot.start_time} - {selectedSlot.end_time}
                </button>
              </>
            )}
            {(selectedSlot.status === 'booked' || selectedSlot.status === 'held') && (
              <>
                <Link
                  href={`/owner/venues/${venueId}/bookings`}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground hover:brightness-110 ${focusRing}`}
                >
                  <BookOpen className="size-4" /> Manage in bookings
                </Link>
                <Link
                  href={`/owner/check-in?venue=${venueId}`}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-background px-4 text-xs font-bold text-foreground hover:border-primary/40 ${focusRing}`}
                >
                  <ScanLine className="size-4" /> Open check-in desk
                </Link>
              </>
            )}
            {selectedSlot.status === 'blocked' && (
              <p className="text-xs text-muted-foreground">
                This slot is blocked by a closure rule. Remove closures from venue settings if you want to reopen it.
              </p>
            )}
            {selectedSlot.status === 'past' && (
              <p className="text-xs text-muted-foreground">
                This slot time has already passed.
              </p>
            )}
          </div>
        </div>
      )}

      {showForm === 'booking' && (
        <ManualBookingForm
          key={`book-${prefill?.courtId || ''}-${prefill?.startTime || ''}-${date}`}
          venueId={venueId}
          courts={courts}
          date={date}
          prefill={prefill}
          onCreated={refreshNow}
          onClose={() => setShowForm(null)}
        />
      )}
      {showForm === 'closure' && (
        <BlockForm
          key={`block-${prefill?.courtId || ''}-${prefill?.startTime || ''}-${date}`}
          venueId={venueId}
          courts={courts}
          date={date}
          prefill={prefill}
          onCreated={refreshNow}
          onClose={() => setShowForm(null)}
        />
      )}

      {courts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-8 text-center text-xs text-muted-foreground">
          No courts are configured for this venue yet.
        </div>
      ) : view === 'day' ? (
        loading ? (
          <div className="grid gap-3" role="status" aria-live="polite" aria-busy="true">
            <span className="sr-only">Loading day schedule</span>
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-32 animate-pulse rounded-2xl bg-muted motion-reduce:animate-none" />
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            {visibleCourts.map((c) => {
              const h = hoursFor(hours, c.id, date);
              const courtSlots = byCourt[c.id] || [];
              const bookedCount = courtSlots.filter((s) => s.status === 'booked').length;
              const openCount = courtSlots.filter((s) => s.status === 'available').length;
              if (!h || h.is_closed) {
                return (
                  <div key={c.id} className="rounded-2xl border border-dashed border-border bg-card px-4 py-5 text-xs text-muted-foreground">
                    <strong className="text-foreground">{c.name}</strong> | closed on this date
                  </div>
                );
              }
              return (
                <div key={c.id} className="rounded-2xl border border-border bg-card p-4 sm:p-5">
                  <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold text-foreground">{c.name}</h3>
                      <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                        {h.open_time?.slice(0, 5)} - {h.close_time?.slice(0, 5)} | {courtSlots.length} slots
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] font-semibold">
                      <span className="rounded-full bg-primary/10 px-2.5 py-1 text-primary">{bookedCount} booked</span>
                      <span className="rounded-full border border-border bg-background px-2.5 py-1 text-muted-foreground">{openCount} open</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
                    {courtSlots.map((s) => (
                      <SlotChip
                        key={s.slot_id}
                        slot={s}
                        selected={selectedSlot?.slot_id === s.slot_id}
                        onSelect={() => setSelectedSlot(selectedSlot?.slot_id === s.slot_id ? null : s)}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : rangeLoading ? (
        view === 'week' ? <WeekSkeleton /> : <MonthSkeleton />
      ) : view === 'week' ? (
        <div className="space-y-4">
          {visibleCourts.map((courtItem) => {
            const gridCells: WeeklyGridCellData[] = [];
            weekDays.forEach((d, dayIndex) => {
              const courtSlots = byDateCourt[d]?.[courtItem.id] || [];
              courtSlots.forEach((s) => {
                const hour = Number(s.start_time.slice(0, 2));
                if (!Number.isFinite(hour)) return;
                const matchedBooking = initialBookings.find((b) => {
                  if (b.court_id !== courtItem.id) return false;
                  const bDate = new Date(new Date(b.starts_at).getTime() + 330 * 60_000).toISOString().slice(0, 10);
                  const bTime = new Date(new Date(b.starts_at).getTime() + 330 * 60_000).toISOString().slice(11, 16);
                  return bDate === d && bTime === s.start_time.slice(0, 5);
                });
                const src = (matchedBooking?.booking_source || '').toLowerCase();
                const kind =
                  s.status === 'booked'
                    ? src === 'manual_walk_in' || src === 'walk_in'
                      ? 'walk_in'
                      : src === 'phone'
                        ? 'phone'
                        : 'online'
                    : s.status === 'blocked'
                      ? 'blocked'
                      : s.status === 'held'
                        ? 'phone'
                        : 'open';
                gridCells.push({
                  dayIndex,
                  dateIso: d,
                  hour,
                  kind,
                  bookingCode: matchedBooking?.public_code || undefined,
                  label: matchedBooking?.customer_name || undefined,
                  pricePaise: s.price_paise,
                });
              });
            });
            return (
              <WeeklySlotGrid
                key={courtItem.id}
                title={`This week · ${courtItem.name}`}
                days={weekDays.map((d, idx) => ({ short: weekdayLabels[idx] || d.slice(8), dateIso: d }))}
                cells={gridCells}
                onCellAction={({ dateIso, hour, action }) => {
                  if (dateIso) setDate(dateIso);
                  const hh = String(hour % 24).padStart(2, '0');
                  const nextHh = String((hour + 1) % 24).padStart(2, '0');
                  setPrefill({ courtId: courtItem.id, startTime: `${hh}:00`, endTime: `${nextHh}:00` });
                  setShowForm(action === 'blocked' ? 'closure' : 'booking');
                  setView('day');
                }}
              />
            );
          })}
          <WeekView
            dates={weekDays}
            courts={visibleCourts}
            hours={hours}
            selectedDate={date}
            today={today}
            byDateCourt={byDateCourt}
            onOpenDay={openDay}
          />
        </div>
      ) : (
        <MonthView
          month={visibleMonth}
          dates={monthDays}
          gridDays={monthGrid}
          courts={visibleCourts}
          hours={hours}
          today={today}
          counts={counts}
          onOpenDay={openDay}
        />
      )}
    </div>
  );
}

function WeekView({
  dates,
  courts,
  hours,
  selectedDate,
  today,
  byDateCourt,
  onOpenDay,
}: {
  dates: string[];
  courts: Court[];
  hours: HoursRow[];
  selectedDate: string;
  today: string;
  byDateCourt: Record<string, Record<string, Slot[]>>;
  onOpenDay: (date: string) => void;
}) {
  return (
    <>
      <div className="mobile-scroll-x hidden pb-2 sm:block">
        <div className="min-w-[760px]">
          <div className="grid gap-2" style={{ gridTemplateColumns: '7rem repeat(7, minmax(0, 1fr))' }}>
            <div aria-hidden="true" />
            {dates.map((d, i) => {
              const isSelected = d === selectedDate;
              const isToday = d === today;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => onOpenDay(d)}
                  aria-label={`Open ${prettyDate(d, { weekday: 'long', day: 'numeric', month: 'long' })} in day view`}
                  className={`min-h-12 rounded-xl border px-2 py-1.5 text-center transition-colors ${focusRing} ${
                    isSelected ? 'border-primary/50 bg-primary/[0.06]' : 'border-border bg-card hover:border-primary/30'
                  } ${isToday ? 'ring-1 ring-primary/30' : ''}`}
                >
                  <span className="block text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{weekdayLabels[i]}</span>
                  <span className={`block font-display text-xs font-bold ${isToday ? 'text-primary' : 'text-foreground'}`}>
                    {prettyDate(d, { day: 'numeric', month: 'short' })}
                  </span>
                </button>
              );
            })}
            {courts.map((c) => (
              <React.Fragment key={c.id}>
                <div className="flex items-center rounded-xl border border-border bg-card px-2.5 py-2">
                  <span className="truncate font-display text-[11px] font-bold text-foreground" title={c.name}>{c.name}</span>
                </div>
                {dates.map((d) => {
                  const closed = isCourtClosed(hours, c.id, d);
                  const chips = byDateCourt[d]?.[c.id] || [];
                  return (
                    <div
                      key={d}
                      className={`min-h-16 rounded-xl border p-1.5 ${closed ? 'border-dashed border-border bg-muted/20' : 'border-border bg-card'}`}
                    >
                      {closed ? (
                        <span className="text-[10px] font-semibold text-muted-foreground">Closed</span>
                      ) : chips.length ? (
                        <div className="flex flex-wrap gap-1">
                          {chips.map((s) => (
                            <SlotChip key={s.slot_id} slot={s} dense onSelect={() => onOpenDay(d)} />
                          ))}
                        </div>
                      ) : (
                        <span className="text-[10px] text-muted-foreground">No slots</span>
                      )}
                    </div>
                  );
                })}
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-3 sm:hidden">
        {dates.map((d) => (
          <div key={d} className="rounded-2xl border border-border bg-card p-3.5">
            <button
              type="button"
              onClick={() => onOpenDay(d)}
              aria-label={`Open ${prettyDate(d, { weekday: 'long', day: 'numeric', month: 'long' })} in day view`}
              className={`mb-2 flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-1 text-left ${focusRing}`}
            >
              <span className={`font-display text-sm font-bold ${d === today ? 'text-primary' : 'text-foreground'}`}>
                {prettyDate(d, { weekday: 'long', day: 'numeric', month: 'short' })}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-primary">Open day</span>
            </button>
            <div className="space-y-2">
              {courts.map((c) => {
                const closed = isCourtClosed(hours, c.id, d);
                const chips = byDateCourt[d]?.[c.id] || [];
                return (
                  <div key={c.id} className="grid grid-cols-[minmax(4.5rem,6rem)_1fr] items-start gap-2">
                    <span className="truncate pt-1 text-[11px] font-semibold text-foreground" title={c.name}>{c.name}</span>
                    {closed ? (
                      <span className="pt-1 text-[10px] text-muted-foreground">Closed</span>
                    ) : chips.length ? (
                      <div className="flex flex-wrap gap-1">
                        {chips.map((s) => (
                          <SlotChip key={s.slot_id} slot={s} dense onSelect={() => onOpenDay(d)} />
                        ))}
                      </div>
                    ) : (
                      <span className="pt-1 text-[10px] text-muted-foreground">No slots</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function MonthView({
  month,
  dates,
  gridDays,
  courts,
  hours,
  today,
  counts,
  onOpenDay,
}: {
  month: string;
  dates: string[];
  gridDays: string[];
  courts: Court[];
  hours: HoursRow[];
  today: string;
  counts: Record<string, DayCounts>;
  onOpenDay: (date: string) => void;
}) {
  return (
    <>
      <div className="hidden sm:block">
        <div className="mb-1.5 grid grid-cols-7 gap-1.5">
          {weekdayLabels.map((label) => (
            <div key={label} className="px-1 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{label}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {gridDays.map((d) => {
            const inMonth = d.slice(0, 7) === month;
            const isToday = d === today;
            const closed = courts.length > 0 && courts.every((court) => isCourtClosed(hours, court.id, d));
            const day = counts[d] || { booked: 0, held: 0, blocked: 0, available: 0 };
            return (
              <button
                key={d}
                type="button"
                onClick={() => onOpenDay(d)}
                aria-label={`Open ${prettyDate(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} in day view`}
                className={`flex min-h-24 flex-col items-start gap-1 rounded-xl border p-2.5 text-left transition-colors ${focusRing} ${
                  inMonth ? 'border-border bg-card hover:border-primary/40' : 'border-dashed border-border/70 bg-muted/20'
                } ${isToday ? 'ring-2 ring-primary/40' : ''}`}
              >
                <span className="flex w-full items-center justify-between gap-1">
                  <span className={`font-display text-xs font-bold ${inMonth ? 'text-foreground' : 'text-muted-foreground/60'}`}>
                    {parseIso(d).getUTCDate()}
                  </span>
                  {isToday && <span className="text-[9px] font-black uppercase text-primary">Today</span>}
                </span>
                {inMonth && closed && <span className="text-[10px] font-semibold text-muted-foreground">Closed</span>}
                {inMonth && !closed && day.booked > 0 && <CountPill tone="booked" count={day.booked} />}
                {inMonth && !closed && day.held > 0 && <CountPill tone="held" count={day.held} />}
                {inMonth && !closed && day.blocked > 0 && <CountPill tone="blocked" count={day.blocked} />}
                {inMonth && !closed && day.booked + day.held + day.blocked === 0 && (
                  <span className="text-[10px] text-muted-foreground/70">{day.available > 0 ? `${day.available} open` : 'No bookings'}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2 sm:hidden">
        {dates.map((d) => {
          const closed = courts.length > 0 && courts.every((court) => isCourtClosed(hours, court.id, d));
          const day = counts[d] || { booked: 0, held: 0, blocked: 0, available: 0 };
          const isToday = d === today;
          return (
            <button
              key={d}
              type="button"
              onClick={() => onOpenDay(d)}
              aria-label={`Open ${prettyDate(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} in day view`}
              className={`flex min-h-14 w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 text-left transition-colors hover:border-primary/40 ${focusRing} ${
                isToday ? 'ring-2 ring-primary/40' : ''
              }`}
            >
              <span className={`font-display text-sm font-bold ${isToday ? 'text-primary' : 'text-foreground'}`}>
                {prettyDate(d, { weekday: 'short', day: 'numeric', month: 'short' })}
              </span>
              <span className="flex flex-wrap items-center gap-1.5">
                {closed && <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground">Closed</span>}
                {!closed && day.booked > 0 && <CountPill tone="booked" count={day.booked} />}
                {!closed && day.held > 0 && <CountPill tone="held" count={day.held} />}
                {!closed && day.blocked > 0 && <CountPill tone="blocked" count={day.blocked} />}
                {!closed && day.booked + day.held + day.blocked === 0 && (
                  <span className="text-[11px] text-muted-foreground">{day.available > 0 ? `${day.available} open` : 'No bookings'}</span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}

function SlotChip({
  slot,
  dense = false,
  selected = false,
  onSelect,
}: {
  slot: Slot;
  dense?: boolean;
  selected?: boolean;
  onSelect?: () => void;
}) {
  if (dense) {
    return (
      <button
        type="button"
        onClick={onSelect}
        title={`${slot.start_time}-${slot.end_time} | ${slot.status}`}
        className={`shrink-0 rounded-lg border px-1.5 py-1 text-center font-mono text-[9px] font-bold transition-colors ${focusRing} ${slotClasses(slot.status, selected)}`}
      >
        {slot.start_time}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      title={`${slot.start_time}-${slot.end_time} | ${slot.status} | ${formatPaiseToRupees(slot.price_paise)}`}
      className={`flex min-h-[60px] flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition-all ${focusRing} ${slotClasses(slot.status, selected)}`}
    >
      <span className="font-mono text-xs font-bold tabular-nums">{slot.start_time}</span>
      {slot.status === 'available' ? (
        <span className="mt-0.5 text-[10px] font-semibold tabular-nums text-muted-foreground">
          {formatPaiseToRupees(slot.price_paise)}
        </span>
      ) : (
        <span className="mt-0.5 inline-flex items-center gap-0.5 text-[9px] font-bold uppercase tracking-wider">
          {slot.status === 'booked' && <CheckCircle2 className="size-2.5" aria-hidden />}
          {slot.status === 'blocked' && <Lock className="size-2.5" aria-hidden />}
          {slot.status}
        </span>
      )}
    </button>
  );
}

function CountPill({ tone, count }: { tone: 'booked' | 'held' | 'blocked'; count: number }) {
  const tones = {
    booked: 'bg-primary/12 text-primary',
    held: 'bg-amber-500/12 text-amber-800 dark:text-amber-300',
    blocked: 'bg-destructive/12 text-destructive',
  };
  return (
    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${tones[tone]}`}>
      {count} {tone}
    </span>
  );
}

function WeekSkeleton() {
  return (
    <div className="grid gap-2" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading week schedule</span>
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="h-20 animate-pulse rounded-2xl bg-muted motion-reduce:animate-none" />
      ))}
    </div>
  );
}

function MonthSkeleton() {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Loading month schedule</span>
      <div className="hidden grid-cols-7 gap-1.5 sm:grid">
        {Array.from({ length: 35 }).map((_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" />
        ))}
      </div>
      <div className="grid gap-2 sm:hidden">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-14 animate-pulse rounded-xl bg-muted motion-reduce:animate-none" />
        ))}
      </div>
    </div>
  );
}

function ManualBookingForm({
  venueId,
  courts,
  date,
  prefill,
  onCreated,
  onClose,
}: {
  venueId: string;
  courts: Court[];
  date: string;
  prefill: { courtId?: string; startTime?: string } | null;
  onCreated: () => void;
  onClose: () => void;
}) {
  const [selectedCourtId, setSelectedCourtId] = useState(prefill?.courtId || courts[0]?.id || '');
  const activeCourt = courts.find((c) => c.id === selectedCourtId) || courts[0];
  const [state, action, pending] = useActionState(async (_: unknown, fd: FormData) => {
    const res = await createManualBooking(null, fd);
    if (res && 'ok' in res && res.ok) onCreated();
    return res;
  }, null);

  return (
    <form action={action as any} className="rounded-2xl border border-primary/30 bg-card p-5 space-y-4">
      <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <h3 className="font-display text-sm font-bold text-foreground">New walk-in or phone booking</h3>
          <p className="text-xs text-muted-foreground">Date: {prettyDate(date, { weekday: 'short', day: 'numeric', month: 'short' })}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close form" className={`grid size-9 place-items-center rounded-lg border border-border text-muted-foreground hover:text-foreground ${focusRing}`}>
          <X className="size-4" />
        </button>
      </div>
      <input type="hidden" name="venue_id" value={venueId} />
      <input type="hidden" name="date" value={date} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 items-end">
        <Field label="Court">
          <select
            id="court_id"
            name="court_id"
            value={selectedCourtId}
            onChange={(e) => setSelectedCourtId(e.target.value)}
            className={cls}
            required
          >
            {courts.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Sport">
          <select id="sport_slug" name="sport_slug" className={cls} required>
            {(activeCourt?.supported_sports || ['football']).map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </Field>
        <Field label="Start time">
          <input id="start_time" name="start_time" type="time" defaultValue={prefill?.startTime || ''} className={cls} required />
        </Field>
        <Field label="Duration (min)">
          <input id="duration_minutes" name="duration_minutes" type="number" defaultValue={activeCourt?.default_duration_minutes || 60} min={15} max={300} step={15} className={cls} />
        </Field>
        <Field label="Customer name">
          <input id="customer_name" name="customer_name" placeholder="Arjun Reddy" className={cls} required />
        </Field>
        <Field label="Phone">
          <input id="customer_phone" name="customer_phone" type="tel" inputMode="tel" placeholder="9876543210" className={cls} required />
        </Field>
        <Field label="Source">
          <select id="source" name="source" className={cls} defaultValue="manual_walk_in">
            <option value="manual_walk_in">Walk-in</option>
            <option value="manual_phone">Phone</option>
            <option value="whatsapp">WhatsApp</option>
          </select>
        </Field>
        <Field label="Notes">
          <input id="notes" name="notes" placeholder="Optional note" className={cls} />
        </Field>
        <button type="submit" disabled={pending} className={`flex h-11 items-center justify-center gap-2 rounded-xl bg-primary text-xs font-bold text-primary-foreground disabled:opacity-50 ${focusRing}`}>
          {pending && <Loader2 className="size-4 animate-spin" />} Confirm booking
        </button>
      </div>
      {state?.error && <p role="alert" className="text-xs font-semibold text-destructive">{state.error}</p>}
      {state?.ok && <p role="status" className="text-xs font-bold text-primary">Booking created: {state.public_code}</p>}
    </form>
  );
}

function BlockForm({
  venueId,
  courts,
  date,
  prefill,
  onCreated,
  onClose,
}: {
  venueId: string;
  courts: Court[];
  date: string;
  prefill: { courtId?: string; startTime?: string; endTime?: string } | null;
  onCreated: () => void;
  onClose: () => void;
}) {
  const [state, action, pending] = useActionState(async (_: unknown, fd: FormData) => {
    const res = await createClosure(null, fd);
    if (res && 'ok' in res && res.ok) onCreated();
    return res;
  }, null);

  return (
    <form action={action as any} className="rounded-2xl border border-amber-500/40 bg-card p-5 space-y-4">
      <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <h3 className="font-display text-sm font-bold text-foreground">Block slots for maintenance or offline event</h3>
          <p className="text-xs text-muted-foreground">Date: {prettyDate(date, { weekday: 'short', day: 'numeric', month: 'short' })}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close form" className={`grid size-9 place-items-center rounded-lg border border-border text-muted-foreground hover:text-foreground ${focusRing}`}>
          <X className="size-4" />
        </button>
      </div>
      <input type="hidden" name="venue_id" value={venueId} />
      <input type="hidden" name="date" value={date} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 items-end">
        <Field label="Court (empty = all courts)">
          <select id="block_court_id" name="court_id" defaultValue={prefill?.courtId || ''} className={cls}>
            <option value="">All courts</option>
            {courts.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Reason">
          <input id="reason" name="reason" defaultValue="maintenance" className={cls} />
        </Field>
        <Field label="Start time">
          <input id="block_start_time" name="start_time" type="time" defaultValue={prefill?.startTime || ''} className={cls} required />
        </Field>
        <Field label="End time">
          <input id="block_end_time" name="end_time" type="time" defaultValue={prefill?.endTime || ''} className={cls} required />
        </Field>
      </div>
      {state?.error && <p role="alert" className="text-xs font-semibold text-destructive">{state.error}</p>}
      {state?.ok && <p role="status" className="text-xs font-bold text-primary">Slots blocked successfully.</p>}
      <button type="submit" disabled={pending} className={`flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-amber-500 text-xs font-bold text-slate-950 disabled:opacity-50 ${focusRing}`}>
        {pending && <Loader2 className="size-4 animate-spin" />} Block slots
      </button>
    </form>
  );
}

const cls = `h-11 w-full rounded-xl border border-border bg-background px-3 text-sm ${focusRing}`;

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

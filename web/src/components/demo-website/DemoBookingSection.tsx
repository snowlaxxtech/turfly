'use client';

import * as React from 'react';
import {
  ArrowRight,
  BadgeCheck,
  Check,
  Lock,
  QrCode,
  RefreshCcw,
  Smartphone,
  Sparkles,
  Tag,
} from 'lucide-react';
import { BookingPass, type BookingPassData } from '@/components/booking/BookingPass';
import { QrImage } from '@/components/booking/QrImage';
import { setBookingDockState } from '@/components/venue/booking-dock-state';
import type { VenueSectionContext } from '@/components/venue-site/section-props';
import { SectionContainer, SectionHeading, SectionNote } from '@/components/venue-site/section-skeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/Button';
import { CheckmarkDraw } from '@/components/ui/CheckmarkDraw';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import { sportName } from '@/lib/domain';
import { cn } from '@/lib/utils';

interface DemoSlot {
  id: string;
  hour: number;
  startTime: string;
  endTime: string;
  label: string;
  period: 'morning' | 'afternoon' | 'evening';
  status: 'available' | 'booked' | 'held';
  pricePaise: number;
  originalPricePaise: number | null;
  promoLabel: string | null;
  isPeak: boolean;
}

interface DemoDay {
  dateStr: string;
  weekdayShort: string;
  dayNum: string;
  monthShort: string;
  isWeekend: boolean;
  openCount: number;
  totalCount: number;
}

function buildSevenDays(): DemoDay[] {
  const days: DemoDay[] = [];
  const base = new Date();
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(base.getTime() + i * 86_400_000);
    const ist = new Date(d.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    const yyyy = ist.getFullYear();
    const mm = String(ist.getMonth() + 1).padStart(2, '0');
    const dd = String(ist.getDate()).padStart(2, '0');
    const dateStr = `${yyyy}-${mm}-${dd}`;
    const weekdayShort = new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'Asia/Kolkata' }).format(d);
    const dayNum = new Intl.DateTimeFormat('en-IN', { day: '2-digit', timeZone: 'Asia/Kolkata' }).format(d);
    const monthShort = new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'Asia/Kolkata' }).format(d);
    const dow = ist.getDay();
    const isWeekend = dow === 0 || dow === 6;
    days.push({
      dateStr,
      weekdayShort,
      dayNum,
      monthShort,
      isWeekend,
      openCount: isWeekend ? 11 : 13,
      totalCount: 17,
    });
  }
  return days;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatHour12(hour: number): string {
  const h = hour % 24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:00 ${suffix}`;
}

function buildSlotsForCourtAndDay(
  courtId: string,
  day: DemoDay,
  baseStartPaise: number,
): DemoSlot[] {
  const slots: DemoSlot[] = [];
  const courtSeed = courtId.charCodeAt(courtId.length - 1) || 1;
  const daySeed = Number(day.dayNum) || 1;

  for (let hour = 6; hour <= 22; hour += 1) {
    const startTime = `${pad2(hour)}:00`;
    const endTime = `${pad2(hour + 1)}:00`;
    const period: DemoSlot['period'] =
      hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
    const isPeak = hour >= 18;
    const isHappyHour = !day.isWeekend && hour >= 11 && hour < 16;

    const rawBase = isPeak
      ? Math.round(baseStartPaise * 1.35)
      : day.isWeekend
        ? Math.round(baseStartPaise * 1.2)
        : baseStartPaise;

    const roundedBase = Math.round(rawBase / 5000) * 5000;
    const discounted = isHappyHour ? Math.round((roundedBase * 0.8) / 5000) * 5000 : roundedBase;

    let status: DemoSlot['status'] = 'available';
    if ((hour === 19 || hour === 20) && (daySeed + courtSeed) % 2 === 0) {
      status = 'booked';
    } else if (hour === 18 && (daySeed + courtSeed) % 3 === 0) {
      status = 'held';
    } else if (hour === 7 && day.isWeekend && courtSeed % 2 === 1) {
      status = 'booked';
    }

    slots.push({
      id: `${courtId}-${day.dateStr}-${startTime}`,
      hour,
      startTime,
      endTime,
      label: `${formatHour12(hour)} - ${formatHour12(hour + 1)}`,
      period,
      status,
      pricePaise: discounted,
      originalPricePaise: isHappyHour ? roundedBase : null,
      promoLabel: isHappyHour ? '20% Happy Hour' : null,
      isPeak,
    });
  }
  return slots;
}

export function DemoBookingSection(context: VenueSectionContext) {
  const { venue, courts } = context;
  const days = React.useMemo(() => buildSevenDays(), []);
  const [selectedCourtId, setSelectedCourtId] = React.useState<string>(() => courts[0]?.id || 'court-1');
  const [selectedDateStr, setSelectedDateStr] = React.useState<string>(() => days[0]?.dateStr || '2026-11-15');
  const [selectedHours, setSelectedHours] = React.useState<number[]>([17, 18]);
  const [playerName, setPlayerName] = React.useState('Arjun Nair');
  const [playerPhone, setPlayerPhone] = React.useState('9845012345');
  const [couponCode, setCouponCode] = React.useState('');
  const [appliedCoupon, setAppliedCoupon] = React.useState<string | null>(null);
  const [paymentChoice, setPaymentChoice] = React.useState<'advance_upi' | 'full_upi' | 'pay_at_venue'>('advance_upi');
  const [utrReference, setUtrReference] = React.useState('432019884512');
  const [confirmedPass, setConfirmedPass] = React.useState<BookingPassData | null>(null);

  React.useEffect(() => {
    if (courts.length > 0 && !courts.some((c) => c.id === selectedCourtId)) {
      setSelectedCourtId(courts[0].id);
    }
  }, [courts, selectedCourtId]);

  const activeCourt = courts.find((c) => c.id === selectedCourtId) ?? courts[0];
  const activeDay = days.find((d) => d.dateStr === selectedDateStr) ?? days[0];

  const courtIndex = Math.max(0, courts.findIndex((c) => c.id === activeCourt?.id));
  const courtBasePaise =
    Math.max(30000, venue.startingPricePaise + courtIndex * 20000);

  const slots = React.useMemo(
    () =>
      activeCourt && activeDay
        ? buildSlotsForCourtAndDay(activeCourt.id, activeDay, courtBasePaise)
        : [],
    [activeCourt, activeDay, courtBasePaise],
  );

  React.useEffect(() => {
    const validAvailable = slots.filter((s) => s.status === 'available').map((s) => s.hour);
    setSelectedHours((prev) => {
      const stillValid = prev.filter((h) => validAvailable.includes(h));
      if (stillValid.length > 0) return stillValid;
      const firstEvening = slots.find((s) => s.status === 'available' && s.hour >= 17);
      const fallback = firstEvening ?? slots.find((s) => s.status === 'available');
      return fallback ? [fallback.hour] : [];
    });
  }, [slots]);

  const selectedSlots = React.useMemo(
    () =>
      slots
        .filter((s) => selectedHours.includes(s.hour) && s.status === 'available')
        .sort((a, b) => a.hour - b.hour),
    [slots, selectedHours],
  );

  const subtotalPaise = selectedSlots.reduce((sum, s) => sum + s.pricePaise, 0);
  const happyHourSavedPaise = selectedSlots.reduce(
    (sum, s) => sum + (s.originalPricePaise ? s.originalPricePaise - s.pricePaise : 0),
    0,
  );
  const couponDiscountPaise = appliedCoupon ? Math.round((subtotalPaise * 0.1) / 100) * 100 : 0;
  const totalPaise = Math.max(0, subtotalPaise - couponDiscountPaise);

  const advancePercent = 30;
  const paidNowPaise =
    paymentChoice === 'full_upi'
      ? totalPaise
      : paymentChoice === 'advance_upi'
        ? Math.ceil((totalPaise * advancePercent) / 10000) * 100
        : 0;
  const balanceAtVenuePaise = Math.max(0, totalPaise - paidNowPaise);

  React.useEffect(() => {
    if (confirmedPass) {
      setBookingDockState({ phase: 'hidden' });
      return;
    }
    if (selectedSlots.length === 0 || !activeCourt || !activeDay) {
      setBookingDockState({ phase: 'browse' });
      return;
    }
    const first = selectedSlots[0];
    const last = selectedSlots[selectedSlots.length - 1];
    setBookingDockState({
      phase: 'selected',
      dateLabel: `${activeDay.weekdayShort}, ${activeDay.dayNum} ${activeDay.monthShort}`,
      timeLabel: `${formatHour12(first.hour)} to ${formatHour12(last.hour + 1)}`,
      courtLabel: activeCourt.name,
      priceLabel: formatPaiseToRupees(totalPaise),
      ctaLabel: 'Review & confirm',
    });
  }, [confirmedPass, selectedSlots, activeCourt, activeDay, totalPaise]);

  const toggleSlotHour = (slot: DemoSlot) => {
    if (slot.status !== 'available') return;
    setConfirmedPass(null);
    setSelectedHours((prev) => {
      if (prev.includes(slot.hour)) {
        if (prev.length === 1) return prev;
        const min = Math.min(...prev);
        const max = Math.max(...prev);
        if (slot.hour === min || slot.hour === max) {
          return prev.filter((h) => h !== slot.hour);
        }
        return [slot.hour];
      }
      if (prev.length === 0) return [slot.hour];
      const min = Math.min(...prev);
      const max = Math.max(...prev);
      if (slot.hour === min - 1 && prev.length < 3) return [slot.hour, ...prev];
      if (slot.hour === max + 1 && prev.length < 3) return [...prev, slot.hour];
      return [slot.hour];
    });
  };

  const handleConfirmBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedSlots.length === 0 || !activeCourt || !activeDay) return;
    const first = selectedSlots[0];
    const last = selectedSlots[selectedSlots.length - 1];
    const startsAtIso = `${activeDay.dateStr}T${pad2(first.hour)}:00:00+05:30`;
    const endsAtIso = `${activeDay.dateStr}T${pad2(last.hour + 1)}:00:00+05:30`;

    const passData: BookingPassData = {
      code: 'TRF-849201',
      status: 'confirmed',
      payment_status:
        paymentChoice === 'full_upi'
          ? 'paid'
          : paymentChoice === 'advance_upi'
            ? 'pending'
            : 'pay_at_venue',
      payment_method: paymentChoice === 'pay_at_venue' ? 'pay_at_venue' : 'upi',
      starts_at: new Date(startsAtIso).toISOString(),
      ends_at: new Date(endsAtIso).toISOString(),
      court_name: activeCourt.name,
      sport: activeCourt.supportedSports[0] || venue.sports[0] || 'football-5',
      customer_name: playerName.trim() || 'Player',
      total_paise: totalPaise,
      discount_paise: happyHourSavedPaise + couponDiscountPaise,
      tax_paise: 0,
      collected_paise: paidNowPaise,
      balance_paise: balanceAtVenuePaise,
      venue: {
        id: venue.id,
        name: venue.name,
        slug: venue.slug,
        address: venue.address,
        locality: venue.locality,
        city: venue.city,
        state: venue.state,
        pincode: venue.pincode ?? '560038',
        landmark: venue.landmark ?? null,
        phone: venue.publicPhone,
        logo_url: context.media.logoUrl,
        favicon_url: context.media.logoUrl,
        theme_color: null,
        maps_url: venue.googleMapsUrl,
        timezone: venue.timezone,
        cancellation_hours: venue.cancellationHours,
        refund_percentage: venue.refundPercentage,
        rain_policy: venue.rainPolicy,
        reschedule_hours: 6,
      },
    };
    setConfirmedPass(passData);
  };

  return (
    <section
      id="live-availability"
      aria-labelledby="venue-site-availability"
      className="scroll-mt-24 py-12 sm:py-16"
    >
      <SectionContainer>
        <SectionHeading
          id="venue-site-availability"
          eyebrow="Live Booking Engine"
          title="Pick your court and slot"
          description="Real-time conflict-checked calendar. Select up to 3 consecutive hours, apply an offer code, and get an instant WhatsApp booking pass."
          action={
            <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-[11px] font-semibold text-primary">
              <Sparkles className="size-3.5" aria-hidden />
              Interactive Demo - Try booking a slot!
            </span>
          }
        />

        <div id="book" className="mt-6 scroll-mt-24">
          {confirmedPass ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/[0.07] px-5 py-4">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
                    <CheckmarkDraw size={22} tone="current" />
                  </span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                      Demo Booking Confirmed
                    </p>
                    <p className="text-sm font-semibold text-foreground">
                      Left: what the player receives. Right: what the turf owner sees in the console.
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmedPass(null)}
                  className="h-11"
                >
                  <RefreshCcw className="size-3.5" aria-hidden /> Book another demo slot
                </Button>
              </div>

              <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
                <div>
                  <p className="mb-3 text-[10px] font-black uppercase tracking-[0.16em] text-muted-foreground">
                    1. Player View - Shareable Booking Receipt Pass (/b/token)
                  </p>
                  <BookingPass
                    pass={confirmedPass}
                    venueUrl={`https://${venue.slug}.bookturfly.in`}
                  />
                </div>

                <div className="space-y-4">
                  <p className="text-[10px] font-black uppercase tracking-[0.16em] text-muted-foreground">
                    2. Turf Owner Console - Instant Live Sync
                  </p>

                  <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                    <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
                          Owner Calendar &amp; Slot Lock
                        </p>
                        <h3 className="mt-0.5 font-display text-base font-bold text-foreground">
                          {confirmedPass.court_name}
                        </h3>
                      </div>
                      <Badge variant="default">Slot Locked</Badge>
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <dt className="text-[10px] font-semibold uppercase text-muted-foreground">Booking Ref</dt>
                        <dd className="mt-0.5 font-mono font-bold text-foreground">{confirmedPass.code}</dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-semibold uppercase text-muted-foreground">Customer</dt>
                        <dd className="mt-0.5 font-semibold text-foreground">
                          {confirmedPass.customer_name} (+91 {playerPhone.slice(-10)})
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-semibold uppercase text-muted-foreground">Source</dt>
                        <dd className="mt-0.5 font-semibold text-foreground">{venue.slug}.bookturfly.in (0% commission)</dd>
                      </div>
                      <div>
                        <dt className="text-[10px] font-semibold uppercase text-muted-foreground">Double-Booking Check</dt>
                        <dd className="mt-0.5 font-semibold text-primary">Exclusion constraint active</dd>
                      </div>
                    </dl>
                  </div>

                  {paymentChoice !== 'pay_at_venue' && (
                    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                      <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
                            Owner UPI Verification Queue
                          </p>
                          <h3 className="mt-0.5 font-display text-base font-bold text-foreground">
                            Direct-to-Owner UPI Settlement
                          </h3>
                        </div>
                        <Badge variant="secondary">Zero Aggregator Hold</Badge>
                      </div>
                      <p className="mt-2 text-xs leading-5 text-muted-foreground">
                        Money goes straight to the venue&apos;s own UPI account. Staff verify the 12-digit bank UTR in one tap:
                      </p>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background p-3 text-xs">
                        <div>
                          <p className="font-mono font-bold text-foreground">UTR: {utrReference || '432019884512'}</p>
                          <p className="text-[11px] text-muted-foreground">
                            Captured: {formatPaiseToRupees(confirmedPass.collected_paise)}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-bold text-primary">
                          <BadgeCheck className="size-3.5" aria-hidden /> Verified in Ledger
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
                      Owner Money &amp; Finance Ledger Impact
                    </p>
                    <h3 className="mt-0.5 font-display text-base font-bold text-foreground">
                      Separated Financial Accounting
                    </h3>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      BookTurfly never mixes booking value with cash actually collected:
                    </p>
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      <div className="rounded-xl border border-border bg-background p-3">
                        <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                          1. Booking Value
                        </p>
                        <p className="mt-1 font-display text-base font-bold tabular-nums text-foreground">
                          {formatPaiseToRupees(confirmedPass.total_paise)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-primary/25 bg-primary/[0.06] p-3">
                        <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-primary">
                          2. Collected Now
                        </p>
                        <p className="mt-1 font-display text-base font-bold tabular-nums text-primary">
                          {formatPaiseToRupees(confirmedPass.collected_paise)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-border bg-background p-3">
                        <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                          3. Balance Due
                        </p>
                        <p className="mt-1 font-display text-base font-bold tabular-nums text-foreground">
                          {formatPaiseToRupees(confirmedPass.balance_paise)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr] lg:items-start">
              <div className="space-y-5 rounded-2xl border border-border bg-card p-4 sm:p-6">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                    Step 1 - Select Playing Area
                  </p>
                  <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
                    {courts.map((court, idx) => {
                      const active = court.id === activeCourt?.id;
                      const cPrice = Math.max(30000, venue.startingPricePaise + idx * 20000);
                      return (
                        <button
                          key={court.id}
                          type="button"
                          onClick={() => setSelectedCourtId(court.id)}
                          aria-pressed={active}
                          className={cn(
                            'flex min-h-14 flex-col justify-between rounded-xl border p-3 text-left transition-all',
                            active
                              ? 'border-primary bg-primary/[0.08] ring-2 ring-primary/25'
                              : 'border-border bg-background hover:border-primary/40',
                          )}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-bold text-foreground">
                                {court.name.split(' - ')[0]}
                              </span>
                              {active && <Check className="size-3.5 text-primary" aria-hidden />}
                            </div>
                            <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">
                              {court.name.split(' - ')[1] || court.name}
                            </p>
                          </div>
                          <div className="mt-2 flex items-center justify-between border-t border-border/60 pt-2 text-[10px]">
                            <span className="font-medium text-muted-foreground">
                              {court.supportedSports.map(sportName).join(', ')}
                            </span>
                            <span className="font-bold tabular-nums text-primary">
                              From {formatPaiseToRupees(cPrice)}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-border pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                      Step 2 - Choose Date &amp; Consecutive Slots (IST)
                    </p>
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Tap up to 3 adjacent slots
                    </span>
                  </div>

                  <div className="mt-2.5 grid grid-cols-7 gap-1.5 overflow-x-auto pb-1">
                    {days.map((day) => {
                      const active = day.dateStr === activeDay?.dateStr;
                      const pct = Math.round((day.openCount / day.totalCount) * 100);
                      return (
                        <button
                          key={day.dateStr}
                          type="button"
                          onClick={() => setSelectedDateStr(day.dateStr)}
                          aria-pressed={active}
                          className={cn(
                            'flex min-h-16 flex-col items-center justify-center rounded-xl border px-1.5 py-2 text-center transition-all',
                            active
                              ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                              : 'border-border bg-background text-foreground hover:border-primary/40',
                          )}
                        >
                          <span className={cn('text-[9px] font-bold uppercase', active ? 'text-primary-foreground/80' : 'text-muted-foreground')}>
                            {day.weekdayShort}
                          </span>
                          <span className="mt-0.5 font-display text-base font-bold tabular-nums">
                            {day.dayNum}
                          </span>
                          <span className={cn('text-[9px]', active ? 'text-primary-foreground/85' : 'text-muted-foreground')}>
                            {day.monthShort}
                          </span>
                          <span className="mt-1.5 h-1 w-8 overflow-hidden rounded-full bg-black/15 dark:bg-white/15">
                            <span
                              className={cn('block h-full rounded-full', active ? 'bg-primary-foreground' : 'bg-primary')}
                              style={{ width: `${pct}%` }}
                            />
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {(['morning', 'afternoon', 'evening'] as const).map((period) => {
                    const periodSlots = slots.filter((s) => s.period === period);
                    const periodTitle =
                      period === 'morning'
                        ? 'Morning (6:00 AM - 12:00 PM)'
                        : period === 'afternoon'
                          ? 'Afternoon & Happy Hours (12:00 PM - 5:00 PM)'
                          : 'Prime Floodlight Evening (5:00 PM - 11:00 PM)';
                    return (
                      <div key={period} className="mt-4">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-[11px] font-bold text-foreground">{periodTitle}</span>
                          {period === 'afternoon' && !activeDay?.isWeekend && (
                            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] text-primary">
                              20% Happy Hour Active
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                          {periodSlots.map((slot) => {
                            const selected = selectedHours.includes(slot.hour);
                            const disabled = slot.status !== 'available';
                            return (
                              <button
                                key={slot.id}
                                type="button"
                                disabled={disabled}
                                onClick={() => toggleSlotHour(slot)}
                                aria-pressed={selected}
                                className={cn(
                                  'relative flex min-h-14 flex-col justify-between rounded-xl border px-3 py-2 text-left transition-all',
                                  selected
                                    ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                                    : slot.status === 'booked'
                                      ? 'cursor-not-allowed border-border/60 bg-muted/50 text-muted-foreground/50 line-through'
                                      : slot.status === 'held'
                                        ? 'cursor-not-allowed border-amber-500/30 bg-amber-500/[0.07] text-amber-800 dark:text-amber-300'
                                        : 'border-border bg-background text-foreground hover:border-primary/50',
                                )}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-xs font-bold tabular-nums">
                                    {formatHour12(slot.hour)}
                                  </span>
                                  {slot.status === 'booked' ? (
                                    <span className="text-[9px] font-bold uppercase">Booked</span>
                                  ) : slot.status === 'held' ? (
                                    <span className="text-[9px] font-bold uppercase">Held 08m</span>
                                  ) : slot.promoLabel ? (
                                    <span
                                      className={cn(
                                        'rounded px-1.5 py-0.5 text-[8px] font-black uppercase',
                                        selected
                                          ? 'bg-primary-foreground/20 text-primary-foreground'
                                          : 'bg-primary/10 text-primary',
                                      )}
                                    >
                                      -20%
                                    </span>
                                  ) : slot.isPeak ? (
                                    <span
                                      className={cn(
                                        'text-[9px] font-semibold',
                                        selected ? 'text-primary-foreground/80' : 'text-muted-foreground',
                                      )}
                                    >
                                      Peak
                                    </span>
                                  ) : null}
                                </div>
                                <div className="mt-1 flex items-baseline gap-1.5">
                                  <span className="text-xs font-bold tabular-nums">
                                    {formatPaiseToRupees(slot.pricePaise)}
                                  </span>
                                  {slot.originalPricePaise && (
                                    <span
                                      className={cn(
                                        'text-[10px] line-through',
                                        selected ? 'text-primary-foreground/70' : 'text-muted-foreground',
                                      )}
                                    >
                                      {formatPaiseToRupees(slot.originalPricePaise)}
                                    </span>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <form
                onSubmit={handleConfirmBooking}
                className="sticky top-20 space-y-4 rounded-2xl border border-border bg-card p-5 shadow-sm"
              >
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                      Step 3 - Checkout Summary
                    </p>
                    <h3 className="mt-0.5 font-display text-lg font-bold text-foreground">
                      {activeCourt?.name.split(' - ')[0]}
                    </h3>
                  </div>
                  <Badge variant="outline">
                    {selectedSlots.length} {selectedSlots.length === 1 ? 'hour' : 'hours'}
                  </Badge>
                </div>

                {selectedSlots.length > 0 && activeDay ? (
                  <div className="rounded-xl border border-border bg-background p-3 text-xs">
                    <p className="font-semibold text-foreground">
                      {activeDay.weekdayShort}, {activeDay.dayNum} {activeDay.monthShort}
                    </p>
                    <p className="mt-0.5 text-muted-foreground">
                      {formatHour12(selectedSlots[0].hour)} to{' '}
                      {formatHour12(selectedSlots[selectedSlots.length - 1].hour + 1)} (IST)
                    </p>
                  </div>
                ) : null}

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                  <div>
                    <Label htmlFor="demo-player-name">Player name</Label>
                    <Input
                      id="demo-player-name"
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      required
                      className="mt-1 h-11"
                    />
                  </div>
                  <div>
                    <Label htmlFor="demo-player-phone">WhatsApp mobile number</Label>
                    <Input
                      id="demo-player-phone"
                      value={playerPhone}
                      onChange={(e) => setPlayerPhone(e.target.value)}
                      inputMode="tel"
                      required
                      className="mt-1 h-11"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="demo-coupon">Offer / Coupon code</Label>
                    <button
                      type="button"
                      onClick={() => {
                        setCouponCode('MONSOON20');
                        setAppliedCoupon('MONSOON20');
                      }}
                      className="text-[10px] font-bold text-primary underline-offset-2 hover:underline"
                    >
                      Tap to apply MONSOON20 (10% off)
                    </button>
                  </div>
                  <div className="mt-1 flex gap-2">
                    <Input
                      id="demo-coupon"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      placeholder="MONSOON20"
                      className="h-11 uppercase"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      className="h-11 shrink-0"
                      onClick={() => setAppliedCoupon(couponCode.trim() || null)}
                    >
                      <Tag className="size-3.5" aria-hidden /> Apply
                    </Button>
                  </div>
                  {appliedCoupon && (
                    <p className="mt-1 text-[11px] font-semibold text-primary">
                      Code {appliedCoupon} applied: saved {formatPaiseToRupees(couponDiscountPaise)}
                    </p>
                  )}
                </div>

                <div className="space-y-2 border-t border-border pt-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                    Payment mode (Owner configurable)
                  </p>
                  <div className="grid gap-2">
                    {[
                      {
                        id: 'advance_upi' as const,
                        title: `Pay ${advancePercent}% Advance on UPI (${formatPaiseToRupees(Math.ceil((totalPaise * advancePercent) / 10000) * 100)})`,
                        sub: `Balance ${formatPaiseToRupees(Math.max(0, totalPaise - Math.ceil((totalPaise * advancePercent) / 10000) * 100))} at the venue`,
                      },
                      {
                        id: 'full_upi' as const,
                        title: `Pay 100% Online via UPI (${formatPaiseToRupees(totalPaise)})`,
                        sub: 'Direct to venue owner UPI VPA',
                      },
                      {
                        id: 'pay_at_venue' as const,
                        title: 'Pay at Venue (Cash / UPI at counter)',
                        sub: 'Confirm slot with mobile OTP',
                      },
                    ].map((opt) => (
                      <label
                        key={opt.id}
                        className={cn(
                          'flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-xs transition-colors',
                          paymentChoice === opt.id
                            ? 'border-primary bg-primary/[0.06]'
                            : 'border-border bg-background',
                        )}
                      >
                        <input
                          type="radio"
                          name="demo_payment_choice"
                          checked={paymentChoice === opt.id}
                          onChange={() => setPaymentChoice(opt.id)}
                          className="mt-0.5 size-4 accent-primary"
                        />
                        <div>
                          <p className="font-bold text-foreground">{opt.title}</p>
                          <p className="text-[11px] text-muted-foreground">{opt.sub}</p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                {paymentChoice !== 'pay_at_venue' && (
                  <div className="rounded-xl border border-border bg-background p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold text-foreground">
                          Owner UPI QR &amp; Intent Preview
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          Opens GPay, PhonePe or Paytm directly on mobile
                        </p>
                      </div>
                      <QrCode className="size-4 text-primary" aria-hidden />
                    </div>
                    <div className="mt-3 flex flex-col items-center gap-3 sm:flex-row sm:items-start">
                      <div className="shrink-0 rounded-xl border border-border bg-white p-2">
                        <QrImage
                          value={`upi://pay?pa=${venue.slug}@okaxis&pn=${encodeURIComponent(venue.name)}&am=${(paidNowPaise / 100).toFixed(2)}&cu=INR`}
                          label="Sample UPI QR"
                          size={132}
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap gap-1">
                          {['GPay', 'PhonePe', 'Paytm'].map((app) => (
                            <span
                              key={app}
                              className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-[10px] font-semibold text-foreground"
                            >
                              <Smartphone className="size-3 text-primary" aria-hidden /> {app}
                            </span>
                          ))}
                        </div>
                        <Input
                          value={utrReference}
                          onChange={(e) => setUtrReference(e.target.value)}
                          placeholder="12-digit UPI UTR ref"
                          aria-label="Sample 12-digit UPI UTR reference"
                          className="h-9 font-mono text-[11px]"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5 border-t border-border pt-3 text-xs">
                  {happyHourSavedPaise > 0 && (
                    <div className="flex justify-between text-primary">
                      <span>Happy Hour discount</span>
                      <span className="font-semibold tabular-nums">
                        -{formatPaiseToRupees(happyHourSavedPaise)}
                      </span>
                    </div>
                  )}
                  {couponDiscountPaise > 0 && (
                    <div className="flex justify-between text-primary">
                      <span>Coupon ({appliedCoupon})</span>
                      <span className="font-semibold tabular-nums">
                        -{formatPaiseToRupees(couponDiscountPaise)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm font-bold text-foreground">
                    <span>Total booking value</span>
                    <span className="tabular-nums">{formatPaiseToRupees(totalPaise)}</span>
                  </div>
                  <div className="flex justify-between text-[11px] font-semibold text-primary">
                    <span>Due now</span>
                    <span className="tabular-nums">{formatPaiseToRupees(paidNowPaise)}</span>
                  </div>
                  <div className="flex justify-between text-[11px] text-muted-foreground">
                    <span>Balance at venue</span>
                    <span className="tabular-nums">{formatPaiseToRupees(balanceAtVenuePaise)}</span>
                  </div>
                </div>

                <Button
                  type="submit"
                  variant="premium"
                  size="lg"
                  className="h-12 w-full"
                  disabled={selectedSlots.length === 0}
                >
                  Confirm Demo Booking &amp; View Pass <ArrowRight className="size-4" aria-hidden />
                </Button>

                <p className="flex items-center justify-center gap-1.5 text-center text-[10px] text-muted-foreground">
                  <Lock className="size-3 text-primary" aria-hidden />
                  Zero booking commission. Money settles to {venue.name}.
                </p>
              </form>
            </div>
          )}
        </div>

        <SectionNote>
          In production, checkout locks the slot for 5 minutes so two players can never double-book
          the same court.
        </SectionNote>
      </SectionContainer>
    </section>
  );
}

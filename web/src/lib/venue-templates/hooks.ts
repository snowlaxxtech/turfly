'use client';

import * as React from 'react';
import { readClientCache, writeClientCache } from '@/lib/cache/client-cache';

export interface SplitPreset {
  id: string;
  label: string;
  players: number;
}

export const SQUAD_SPLIT_PRESETS: SplitPreset[] = [
  { id: '5v5', label: '5v5 (10)', players: 10 },
  { id: '6v6', label: '6v6 (12)', players: 12 },
  { id: '7v7', label: '7v7 (14)', players: 14 },
  { id: 'racket', label: 'Pickleball / Badminton (4)', players: 4 },
];

export const CAPTAIN_UPI_STORAGE_KEY = 'captain_upi_id';

export function usePriceSplit(totalPriceRupees: number, initialPlayers = 10) {
  const [playerCount, setPlayerCount] = React.useState(() =>
    Math.min(24, Math.max(2, Math.round(initialPlayers)))
  );

  const safeTotal = Math.max(0, Math.round(totalPriceRupees));
  const perPlayerAmount = safeTotal > 0 ? Math.ceil(safeTotal / playerCount) : 0;

  const increment = React.useCallback(() => {
    setPlayerCount((current) => Math.min(24, current + 1));
  }, []);

  const decrement = React.useCallback(() => {
    setPlayerCount((current) => Math.max(2, current - 1));
  }, []);

  const setPlayers = React.useCallback((count: number) => {
    setPlayerCount(Math.min(24, Math.max(2, Math.round(count))));
  }, []);

  return {
    playerCount,
    totalPrice: safeTotal,
    perPlayerAmount,
    increment,
    decrement,
    setPlayers,
    presets: SQUAD_SPLIT_PRESETS,
  };
}

export function buildCaptainUpiDeepLink(input: {
  captainUpi: string;
  perPlayerAmount: number;
  venueName: string;
}): string | null {
  const upi = input.captainUpi.trim();
  if (!upi || !upi.includes('@') || input.perPlayerAmount <= 0) return null;
  const note = `${input.venueName} Turf Share`;
  return `upi://pay?pa=${encodeURIComponent(upi)}&am=${input.perPlayerAmount}&cu=INR&tn=${encodeURIComponent(note)}`;
}

export function buildSquadInviteWhatsAppUrl(input: {
  venueName: string;
  formattedDate: string;
  slotTime: string;
  courtName: string;
  googleMapsUrl?: string | null;
  perPlayerAmount: number;
  playerCount: number;
  totalPrice: number;
  captainUpi?: string | null;
  venueUrl: string;
}): string {
  const lines = [
    `\u26bd *MATCH CONFIRMED - ${input.venueName}*`,
    `\ud83d\udcc5 *Date:* ${input.formattedDate}`,
    `\ud83d\udd56 *Time:* ${input.slotTime} (${input.courtName})`,
  ];
  if (input.googleMapsUrl) {
    lines.push(`\ud83d\udccd *Map:* ${input.googleMapsUrl}`);
  }
  lines.push(
    `\ud83d\udcb0 *Per Player:* \u20b9${input.perPlayerAmount} (${input.playerCount} players | Total \u20b9${input.totalPrice})`
  );
  const upi = input.captainUpi?.trim();
  if (upi) {
    lines.push(`\ud83d\udcf2 *Pay Captain via UPI:* ${upi} (\u20b9${input.perPlayerAmount})`);
  }
  lines.push(`\ud83d\udd17 *Venue info & live slots:* ${input.venueUrl}`);
  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function buildAskSquadWhatsAppUrl(input: {
  venueName: string;
  slotOptionsLabel: string;
  perPlayerAmount: number;
  venueUrl: string;
}): string {
  const text = `${input.slotOptionsLabel} at ${input.venueName} - \u20b9${input.perPlayerAmount}/head, reply IN! Hold the slot live here: ${input.venueUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export interface HeadlessSlot {
  slotId: string;
  courtId: string;
  courtName: string;
  startTime: string;
  endTime: string;
  priceRupees: number;
  status: 'available' | 'held' | 'booked' | 'blocked' | 'past';
  period: 'morning' | 'afternoon' | 'night';
  isPeak?: boolean;
}

export function formatShortTime(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr || '0');
  if (!Number.isFinite(h)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const display = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${display}:00 ${suffix}` : `${display}:${String(m).padStart(2, '0')} ${suffix}`;
}

function slotPeriod(hhmm: string): 'morning' | 'afternoon' | 'night' {
  const h = Number(hhmm.slice(0, 2));
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'night';
}

export function generatePreviewSlots(
  courts: { id: string; name: string }[],
  basePriceRupees: number,
  weekendPriceRupees?: number
): HeadlessSlot[] {
  const base = Math.max(200, Math.round(basePriceRupees || 800));
  const peak = Math.max(base, Math.round(weekendPriceRupees || Math.round(base * 1.25)));
  const hours = [6, 7, 8, 9, 10, 14, 15, 16, 17, 18, 19, 20, 21, 22];
  const slots: HeadlessSlot[] = [];

  for (const court of courts.length > 0 ? courts : [{ id: 'court-1', name: 'Court 1' }]) {
    hours.forEach((hour, index) => {
      const start = `${String(hour).padStart(2, '0')}:00`;
      const end = `${String((hour + 1) % 24).padStart(2, '0')}:00`;
      const isPeak = hour >= 18;
      const status: HeadlessSlot['status'] =
        index === 4 || index === 9 ? 'booked' : index === 10 ? 'held' : 'available';
      slots.push({
        slotId: `${court.id}-${start}`,
        courtId: court.id,
        courtName: court.name,
        startTime: start,
        endTime: end,
        priceRupees: isPeak ? peak : base,
        status,
        period: slotPeriod(start),
        isPeak,
      });
    });
  }
  return slots;
}

export function useAvailability(input: {
  venueSlug: string;
  courts: { id: string; name: string }[];
  dateStr: string;
  basePriceRupees: number;
  weekendPriceRupees?: number;
  preview?: boolean;
}) {
  const { venueSlug, courts, dateStr, basePriceRupees, weekendPriceRupees, preview = false } = input;
  void preview;
  const fallback = React.useMemo(
    () => generatePreviewSlots(courts, basePriceRupees, weekendPriceRupees),
    [courts, basePriceRupees, weekendPriceRupees]
  );

  const [slots, setSlots] = React.useState<HeadlessSlot[]>(fallback);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const realCourts = courts.filter((c) => isUuid.test(c.id));
    if (!venueSlug || realCourts.length === 0) {
      setSlots(fallback);
      return;
    }
    const cacheKey = `avail:${venueSlug}:${dateStr}`;
    const cached = readClientCache<HeadlessSlot[]>(cacheKey);
    if (cached && cached.length > 0) {
      setSlots(cached);
    }
    let cancelled = false;
    if (!cached) setLoading(true);

    Promise.all(
      realCourts.slice(0, 4).map(async (court) => {
        try {
          const res = await fetch(
            `/api/v1/public/venues/${encodeURIComponent(venueSlug)}/availability?court_id=${encodeURIComponent(court.id)}&date=${encodeURIComponent(dateStr)}`
          );
          if (!res.ok) return [] as HeadlessSlot[];
          const json = (await res.json()) as {
            data?: {
              slots?: Array<{
                slot_id: string;
                start_time: string;
                end_time: string;
                price_paise: number;
                status: HeadlessSlot['status'];
                is_peak_hour?: boolean;
              }>;
            };
          };
          const list = json.data?.slots ?? [];
          return list.map((slot) => ({
            slotId: slot.slot_id,
            courtId: court.id,
            courtName: court.name,
            startTime: slot.start_time.slice(0, 5),
            endTime: slot.end_time.slice(0, 5),
            priceRupees: Math.round((slot.price_paise || 0) / 100),
            status: slot.status,
            period: slotPeriod(slot.start_time),
            isPeak: slot.is_peak_hour,
          }));
        } catch {
          return [] as HeadlessSlot[];
        }
      })
    )
      .then((results) => {
        if (cancelled) return;
        const merged = results.flat();
        if (merged.length > 0) {
          writeClientCache(cacheKey, merged);
          setSlots(merged);
        } else {
          setSlots(fallback);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [venueSlug, courts, dateStr, preview, fallback]);

  return { slots, loading };
}

export function buildUpcomingDates(days = 7): { iso: string; dayShort: string; dayNum: string; label: string }[] {
  const result: { iso: string; dayShort: string; dayNum: string; label: string }[] = [];
  const base = new Date();
  for (let i = 0; i < days; i += 1) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const dayShort = i === 0 ? 'Today' : i === 1 ? 'Tmrw' : d.toLocaleDateString('en-IN', { weekday: 'short' });
    const dayNum = String(d.getDate());
    const label = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    result.push({ iso, dayShort, dayNum, label });
  }
  return result;
}

export function useVenueBooking(input: {
  venueSlug: string;
  courts: { id: string; name: string }[];
  basePriceRupees: number;
  weekendPriceRupees?: number;
  preview?: boolean;
}) {
  const dates = React.useMemo(() => buildUpcomingDates(7), []);
  const [selectedDate, setSelectedDate] = React.useState(dates[0]?.iso ?? '');
  const [selectedCourtId, setSelectedCourtId] = React.useState(input.courts[0]?.id ?? 'court-1');
  const [periodFilter, setPeriodFilter] = React.useState<'all' | 'morning' | 'afternoon' | 'night'>('all');
  const [selectedSlotId, setSelectedSlotId] = React.useState<string | null>(null);

  const { slots, loading } = useAvailability({
    venueSlug: input.venueSlug,
    courts: input.courts,
    dateStr: selectedDate,
    basePriceRupees: input.basePriceRupees,
    weekendPriceRupees: input.weekendPriceRupees,
    preview: input.preview,
  });

  const courtSlots = React.useMemo(
    () =>
      slots.filter(
        (slot) =>
          slot.courtId === selectedCourtId &&
          (periodFilter === 'all' || slot.period === periodFilter)
      ),
    [slots, selectedCourtId, periodFilter]
  );

  const selectedSlot = React.useMemo(
    () => slots.find((slot) => slot.slotId === selectedSlotId) ?? null,
    [slots, selectedSlotId]
  );

  const nightOpenSlots = React.useMemo(
    () => slots.filter((slot) => slot.status === 'available' && slot.period === 'night').slice(0, 4),
    [slots]
  );

  return {
    dates,
    selectedDate,
    setSelectedDate,
    selectedCourtId,
    setSelectedCourtId,
    periodFilter,
    setPeriodFilter,
    slots,
    courtSlots,
    nightOpenSlots,
    selectedSlot,
    setSelectedSlotId,
    loading,
  };
}

import { formatPaiseToRupees } from '@/lib/booking/pricing';
import type { DayAvailability, DaySummary, Slot } from './types';

export const MAX_DAYS = 30;
export const DAYS_PER_WEEK = 7;
export const MAX_WEEK_OFFSET = Math.ceil(MAX_DAYS / DAYS_PER_WEEK) - 1;

export function toDateKey(d: Date): string {
  return new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10);
}

export function dateLabel(key: string, options: Intl.DateTimeFormatOptions): string {
  return new Date(`${key}T12:00:00+05:30`).toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    ...options,
  });
}

export function timeLabel(value: string): string {
  const [hourText, minuteText] = value.slice(0, 5).split(':');
  const hour = Number(hourText);
  const suffix = hour >= 12 ? 'pm' : 'am';
  const display = hour % 12 || 12;
  return `${display}:${minuteText} ${suffix}`;
}

export function slotRange(slot: Pick<Slot, 'start_time' | 'end_time'>): string {
  return `${timeLabel(slot.start_time)} to ${timeLabel(slot.end_time)}`;
}

export function formatTimeFromIso(iso: string, timezone = 'Asia/Kolkata'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-IN', {
    timeZone: timezone,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export function timeValueFromIso(iso: string, timezone = 'Asia/Kolkata'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function dateKeyFromIso(iso: string, timezone = 'Asia/Kolkata'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
  return parts;
}

export function summarizeDay(state?: DayAvailability): DaySummary {
  if (!state || state.loading) {
    return { status: 'loading', open: 0, total: state?.slots.length || 0, from: null, error: '' };
  }
  if (state.error) {
    return { status: 'error', open: 0, total: state.slots.length, from: null, error: state.error };
  }
  const openSlots = state.slots.filter((slot) => slot.status === 'available');
  const from = openSlots.reduce<number | null>(
    (lowest, slot) => (lowest === null || slot.price_paise < lowest ? slot.price_paise : lowest),
    null
  );
  if (state.slots.length === 0) {
    return { status: 'closed', open: 0, total: 0, from: null, error: '' };
  }
  if (openSlots.length === 0) {
    const allPast = state.slots.every((slot) => slot.status === 'past');
    const allTaken = state.slots.every((slot) => slot.status === 'booked' || slot.status === 'held');
    return {
      status: allPast ? 'past' : allTaken ? 'full' : 'unavailable',
      open: 0,
      total: state.slots.length,
      from: null,
      error: '',
    };
  }
  return { status: 'open', open: openSlots.length, total: state.slots.length, from, error: '' };
}

export function summaryCopy(summary: DaySummary): string {
  if (summary.status === 'loading') return 'Checking this day';
  if (summary.status === 'error') return 'Availability did not load';
  if (summary.status === 'open') {
    const unit = summary.total === 1 ? 'slot' : 'slots';
    return `${summary.open} of ${summary.total} ${unit} open${
      summary.from === null ? '' : `, from ${formatPaiseToRupees(summary.from)}`
    }`;
  }
  if (summary.status === 'full') {
    return summary.total === 1 ? 'The only slot is taken' : `All ${summary.total} slots are taken`;
  }
  if (summary.status === 'unavailable') return 'No open slots on this date';
  if (summary.status === 'past') return 'No slots left for this date';
  return 'Closed on this date';
}

export function emptyStateCopy(summary: DaySummary) {
  if (summary.status === 'full') {
    return {
      title: 'Fully booked on this date',
      body: 'Every slot is booked or on hold. Try another date.',
    };
  }
  if (summary.status === 'unavailable') {
    return {
      title: 'No open slots on this date',
      body: 'Some times are blocked for maintenance or an existing booking. Try another date.',
    };
  }
  if (summary.status === 'past') {
    return {
      title: 'No slots left for this date',
      body: 'This date has no upcoming sessions. Try another date.',
    };
  }
  return {
    title: 'Closed on this date',
    body: 'This court has no sessions scheduled. Pick another date.',
  };
}

export function dayStatusLabel(summary: DaySummary): string {
  if (summary.status === 'loading') return '...';
  if (summary.status === 'open') return `${summary.open} open`;
  if (summary.status === 'past') return 'Past';
  if (summary.status === 'full') return 'Full';
  if (summary.status === 'unavailable') return 'No open';
  if (summary.status === 'error') return 'Retry';
  return 'Closed';
}

export function buildDateRange(weekOffset: number): { key: string; date: Date }[] {
  const out: { key: string; date: Date }[] = [];
  const start = weekOffset * DAYS_PER_WEEK;
  const now = new Date();
  for (let index = 0; index < DAYS_PER_WEEK; index += 1) {
    const dayIndex = start + index;
    if (dayIndex >= MAX_DAYS) break;
    const d = new Date(now.getTime() + dayIndex * 86_400_000);
    out.push({ key: toDateKey(d), date: d });
  }
  return out;
}

export function weekOffsetForDate(date: string): number {
  const today = toDateKey(new Date());
  const diff = Math.floor(
    (Date.parse(`${date}T12:00:00+05:30`) - Date.parse(`${today}T12:00:00+05:30`)) / 86_400_000
  );
  if (!Number.isFinite(diff) || diff < 0) return 0;
  return Math.min(MAX_WEEK_OFFSET, Math.floor(diff / DAYS_PER_WEEK));
}

/**
 * Pure aggregation helpers for venue reports.
 *
 * The page is responsible for tenant-scoped, server-side reads. Everything in
 * this module is pure so the arithmetic (money, occupancy, IST buckets, peak
 * hours, mixes) can be unit-tested without Supabase.
 */

import {
  addDaysIso,
  diffDaysInclusive,
  firstDayOfNextMonth,
  IST_OFFSET_MINUTES,
  formatDayMonth,
  formatMonthYear,
  isIsoDate,
  lastDayOfMonth,
  localDateKey,
  localMinutesOfDay,
  mondayOfDate,
  titleCaseToken,
  toPaise,
  todayInIst,
  weekdayOfDate,
} from './report-format';

export const LIVE_BOOKING_STATUSES = ['confirmed', 'checked_in', 'completed'] as const;
export const CANCELLED_BOOKING_STATUSES = ['cancelled_by_customer', 'cancelled_by_venue'] as const;
export const NON_REVENUE_BOOKING_STATUSES = ['held', 'pending_payment', 'expired', 'no_show'] as const;

export type ReportPreset = '7' | '30' | '90' | 'custom';

export interface ReportDateRange {
  preset: ReportPreset;
  from: string;
  to: string;
  days: number;
}

export interface ResolvedRange {
  range: ReportDateRange;
  error?: string;
}

export interface ReportBooking {
  id: string;
  public_code?: string | null;
  court_id: string | null;
  sport_slug: string | null;
  starts_at: string;
  ends_at: string;
  status: string;
  payment_status: string;
  payment_method: string | null;
  booking_source: string | null;
  total_amount_paise: number | string | null;
  amount_paise?: number | string | null;
  paid_paise?: number | string | null;
  created_at?: string | null;
  cancelled_at?: string | null;
}

export interface ReportCourt {
  id: string;
  name: string;
  is_active?: boolean | null;
}

export interface OperatingHour {
  court_id: string | null;
  weekday: number;
  open_time: string;
  close_time: string;
  is_closed?: boolean | null;
}

export interface SpecialHour {
  court_id: string | null;
  date: string;
  open_time: string | null;
  close_time: string | null;
  is_closed?: boolean | null;
}

export interface ReportExpense {
  spent_on: string;
  category: string;
  amount_paise: number | string | null;
}

export interface ReportRefund {
  booking_id: string | null;
  amount_paise: number | string | null;
  status: string;
}

export interface ReportBookingRow extends ReportBooking {
  included: boolean;
  grossPaise: number;
  collectedPaise: number;
  outstandingPaise: number;
}

export interface TrendBucket {
  key: string;
  label: string;
  from: string;
  to: string;
  bookings: number;
  grossPaise: number;
}

export type TrendGranularity = 'day' | 'week' | 'month';

export interface TrendResult {
  granularity: TrendGranularity;
  buckets: TrendBucket[];
}

export interface OccupancyResource {
  id: string;
  name: string;
  openMinutes: number;
  bookedMinutes: number;
  percent: number | null;
}

export interface OccupancyResult {
  openMinutes: number;
  bookedMinutes: number;
  percent: number | null;
  hasConfiguredHours: boolean;
  resources: OccupancyResource[];
}

export interface HeatCell {
  weekday: number;
  block: number;
  count: number;
  grossPaise: number;
}

export interface HeatRow {
  weekday: number;
  label: string;
  cells: HeatCell[];
}

export interface PeakHoursResult {
  rows: HeatRow[];
  blocks: string[];
  top: { label: string; count: number; grossPaise: number }[];
}

export interface MixRow {
  key: string;
  label: string;
  count: number;
  grossPaise: number;
  share: number;
}

export interface StatusBreakdownRow {
  status: string;
  label: string;
  count: number;
  grossPaise: number;
  collectedPaise: number;
}

export interface ExpenseBreakdownRow {
  category: string;
  count: number;
  amountPaise: number;
}

export interface OwnerReport {
  liveBookings: ReportBooking[];
  allBookings: ReportBooking[];
  bookingCount: number;
  cancelledCount: number;
  noShowCount: number;
  pendingCount: number;
  grossPaise: number;
  collectedPaise: number;
  outstandingPaise: number;
  refundsPaise: number;
  refundsCount: number;
  expensesPaise: number;
  netOperatingPaise: number;
  occupancy: OccupancyResult;
  trend: TrendResult;
  peak: PeakHoursResult;
  paymentMix: MixRow[];
  sourceMix: MixRow[];
  statusBreakdown: StatusBreakdownRow[];
  expenseBreakdown: ExpenseBreakdownRow[];
  refundStatusBreakdown: { status: string; count: number; amountPaise: number }[];
  bookingRows: ReportBookingRow[];
}

export function isLiveBookingStatus(status: string): boolean {
  return (LIVE_BOOKING_STATUSES as readonly string[]).includes(status);
}

export function isCancelledBookingStatus(status: string): boolean {
  return (CANCELLED_BOOKING_STATUSES as readonly string[]).includes(status);
}

/**
 * Collected money for one booking. When the caller supplies captured payments
 * plus offline collections, use that ledger value. Otherwise fall back to the
 * booking-level paid flag so older callers keep their previous totals.
 */
export function bookingCollectedPaise(booking: ReportBooking): number {
  if (booking.paid_paise !== undefined && booking.paid_paise !== null) {
    return Math.max(0, toPaise(booking.paid_paise));
  }
  return booking.payment_status === 'paid' ? toPaise(booking.total_amount_paise) : 0;
}

const MAX_CUSTOM_RANGE_DAYS = 365;

/**
 * Resolve `?range=7|30|90|custom&from=…&to=…`.
 * Invalid input falls back to the last 30 days and returns a human-readable
 * error so the page can explain the correction instead of silently guessing.
 */
export function resolveReportRange(
  input: { range?: string; from?: string; to?: string },
  todayIst: string
): ResolvedRange {
  const today = isIsoDate(todayIst) ? todayIst : todayInIst();
  const requested = input.range;
  const preset: ReportPreset = requested === '7' || requested === '90' || requested === 'custom' ? requested : '30';

  const lastDays = (days: number): ReportDateRange => ({
    preset: days === 7 ? '7' : days === 90 ? '90' : '30',
    to: today,
    from: addDaysIso(today, -(days - 1)),
    days,
  });

  if (preset !== 'custom') {
    return { range: lastDays(Number(preset)) };
  }

  if (!isIsoDate(input.from) || !isIsoDate(input.to)) {
    return { range: lastDays(30), error: 'Choose both a valid start and end date  -  showing the last 30 days.' };
  }
  if (input.from > input.to) {
    return { range: lastDays(30), error: 'The start date must be on or before the end date  -  showing the last 30 days.' };
  }
  const days = diffDaysInclusive(input.from, input.to);
  if (days > MAX_CUSTOM_RANGE_DAYS) {
    return {
      range: lastDays(30),
      error: `Custom ranges are limited to ${MAX_CUSTOM_RANGE_DAYS} days  -  showing the last 30 days.`,
    };
  }
  return { range: { preset: 'custom', from: input.from, to: input.to, days } };
}

export function parseTimeToMinutes(value: string | null | undefined): number | null {
  if (!value) return null;
  const match = /^(\d{1,2}):(\d{2})/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
  if (hours < 0 || hours > 24 || minutes < 0 || minutes > 59) return null;
  return hours === 24 ? 1440 : hours * 60 + minutes;
}

interface DayConfig {
  hasConfig: boolean;
  closed: boolean;
  open: number | null;
  close: number | null;
}

function pickHoursRow(
  weekday: number,
  courtId: string,
  hours: OperatingHour[]
): OperatingHour | undefined {
  const exact = hours.find((h) => h.weekday === weekday && h.court_id === courtId);
  if (exact) return exact;
  return hours.find((h) => h.weekday === weekday && h.court_id === null);
}

function pickSpecialRow(
  date: string,
  courtId: string,
  specialHours: SpecialHour[]
): SpecialHour | undefined {
  const day = specialHours.filter((s) => s.date === date);
  const exact = day.find((s) => s.court_id === courtId);
  return exact ?? day.find((s) => s.court_id === null);
}

function dayConfig(
  date: string,
  courtId: string,
  hours: OperatingHour[],
  specialHours: SpecialHour[]
): DayConfig {
  const base = pickHoursRow(weekdayOfDate(date), courtId, hours);
  const special = pickSpecialRow(date, courtId, specialHours);

  if (special?.is_closed) return { hasConfig: true, closed: true, open: null, close: null };

  const specialHasTimes = Boolean(special?.open_time || special?.close_time);
  if (base?.is_closed && !specialHasTimes) {
    return { hasConfig: true, closed: true, open: null, close: null };
  }

  const open = parseTimeToMinutes(special?.open_time) ?? parseTimeToMinutes(base?.open_time);
  const close = parseTimeToMinutes(special?.close_time) ?? parseTimeToMinutes(base?.close_time);
  if (open === null || close === null) {
    return { hasConfig: false, closed: true, open: null, close: null };
  }
  return { hasConfig: true, closed: false, open, close };
}

interface OpenWindow {
  start: number;
  end: number;
}

function mergeWindows(windows: OpenWindow[]): OpenWindow[] {
  const sorted = [...windows].sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: OpenWindow[] = [];
  for (const w of sorted) {
    const last = merged[merged.length - 1];
    if (last && w.start <= last.end) {
      last.end = Math.max(last.end, w.end);
    } else {
      merged.push({ ...w });
    }
  }
  return merged;
}

/**
 * Open windows for a *calendar* date. A close time earlier than the open time
 * is cross-midnight: this date owns the evening window and the next date owns
 * the early-morning tail (derived from this date's previous-day config).
 */
function openWindowsForDate(
  date: string,
  courtId: string,
  hours: OperatingHour[],
  specialHours: SpecialHour[]
): OpenWindow[] {
  const windows: OpenWindow[] = [];
  const today = dayConfig(date, courtId, hours, specialHours);

  if (today.hasConfig && !today.closed && today.open !== null && today.close !== null) {
    if (today.close > today.open) {
      windows.push({ start: today.open, end: today.close });
    } else if (today.close < today.open) {
      windows.push({ start: today.open, end: 1440 });
    }
  }

  const previousDate = addDaysIso(date, -1);
  const previous = dayConfig(previousDate, courtId, hours, specialHours);
  if (
    previous.hasConfig &&
    !previous.closed &&
    previous.open !== null &&
    previous.close !== null &&
    previous.close < previous.open
  ) {
    windows.push({ start: 0, end: previous.close });
  }

  return mergeWindows(windows);
}

export interface LocalBookingSegment {
  date: string;
  startMinute: number;
  endMinute: number;
}

/** Split a UTC booking interval into local (IST) calendar-day segments. */
export function splitBookingByLocalDay(startsAt: string, endsAt: string): LocalBookingSegment[] {
  const startMs = Date.parse(startsAt);
  const endMs = Date.parse(endsAt);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return [];

  const adjustedStart = startMs + IST_OFFSET_MINUTES * 60_000;
  const adjustedEnd = endMs + IST_OFFSET_MINUTES * 60_000;
  const firstDay = Math.floor(adjustedStart / 86_400_000) * 86_400_000;
  const segments: LocalBookingSegment[] = [];

  for (let cursor = firstDay; cursor < adjustedEnd; cursor += 86_400_000) {
    const segmentStart = Math.max(adjustedStart, cursor);
    const segmentEnd = Math.min(adjustedEnd, cursor + 86_400_000);
    if (segmentEnd <= segmentStart) continue;
    segments.push({
      date: new Date(cursor).toISOString().slice(0, 10),
      startMinute: Math.round((segmentStart - cursor) / 60_000),
      endMinute: Math.round((segmentEnd - cursor) / 60_000),
    });
  }
  return segments;
}

function overlapMinutes(aStart: number, aEnd: number, bStart: number, bEnd: number): number {
  return Math.max(0, Math.min(aEnd, bEnd) - Math.max(aStart, bStart));
}

/**
 * Occupancy = minutes of live bookings that overlap configured open hours ÷
 * configured open minutes, across active resources. This replaces the old
 * hardcoded 12h/day assumption and handles court-specific hours, special
 * hours and cross-midnight windows.
 */
export function computeOccupancy(input: {
  courts: ReportCourt[];
  hours: OperatingHour[];
  specialHours: SpecialHour[];
  bookings: ReportBooking[];
  from: string;
  to: string;
}): OccupancyResult {
  const courts = input.courts.filter((c) => c.is_active !== false);
  const resourceMap = new Map<string, OccupancyResource>();
  for (const court of courts) {
    resourceMap.set(court.id, {
      id: court.id,
      name: court.name,
      openMinutes: 0,
      bookedMinutes: 0,
      percent: null,
    });
  }

  const segmentsByCourtDate = new Map<string, LocalBookingSegment[]>();
  for (const booking of input.bookings) {
    if (!booking.court_id || !isLiveBookingStatus(booking.status)) continue;
    const segments = splitBookingByLocalDay(booking.starts_at, booking.ends_at);
    for (const segment of segments) {
      const key = `${booking.court_id}|${segment.date}`;
      const list = segmentsByCourtDate.get(key) ?? [];
      list.push(segment);
      segmentsByCourtDate.set(key, list);
    }
  }

  if (!isIsoDate(input.from) || !isIsoDate(input.to) || input.from > input.to) {
    const resources = Array.from(resourceMap.values());
    return { openMinutes: 0, bookedMinutes: 0, percent: null, hasConfiguredHours: false, resources };
  }

  for (let date = input.from; date <= input.to; date = addDaysIso(date, 1)) {
    for (const court of courts) {
      const resource = resourceMap.get(court.id);
      if (!resource) continue;
      const windows = openWindowsForDate(date, court.id, input.hours, input.specialHours);
      const openMinutes = windows.reduce((sum, w) => sum + Math.max(0, w.end - w.start), 0);
      resource.openMinutes += openMinutes;

      if (openMinutes === 0) continue;
      const segments = segmentsByCourtDate.get(`${court.id}|${date}`) ?? [];
      for (const segment of segments) {
        for (const window of windows) {
          resource.bookedMinutes += overlapMinutes(
            segment.startMinute,
            segment.endMinute,
            window.start,
            window.end
          );
        }
      }
    }
  }

  const resources = Array.from(resourceMap.values()).map((resource) => ({
    ...resource,
    percent:
      resource.openMinutes > 0
        ? Math.round((resource.bookedMinutes / resource.openMinutes) * 1000) / 10
        : null,
  }));

  const openMinutes = resources.reduce((sum, r) => sum + r.openMinutes, 0);
  const bookedMinutes = resources.reduce((sum, r) => sum + r.bookedMinutes, 0);

  return {
    openMinutes,
    bookedMinutes,
    percent: openMinutes > 0 ? Math.round((bookedMinutes / openMinutes) * 1000) / 10 : null,
    hasConfiguredHours: openMinutes > 0,
    resources,
  };
}

function trendGranularity(days: number): TrendGranularity {
  if (days <= 31) return 'day';
  if (days <= 120) return 'week';
  return 'month';
}

function bookingTrendKey(booking: ReportBooking, granularity: TrendGranularity): string {
  const date = localDateKey(booking.starts_at);
  if (!date) return '';
  if (granularity === 'day') return date;
  if (granularity === 'week') return mondayOfDate(date);
  return date.slice(0, 7);
}

/** Buckets live bookings by IST day/week/month. Empty buckets are retained. */
export function buildTrendBuckets(
  bookings: ReportBooking[],
  from: string,
  to: string
): TrendResult {
  if (!isIsoDate(from) || !isIsoDate(to) || from > to) {
    return { granularity: 'day', buckets: [] };
  }

  const granularity = trendGranularity(diffDaysInclusive(from, to));
  const buckets: TrendBucket[] = [];

  if (granularity === 'day') {
    for (let date = from; date <= to; date = addDaysIso(date, 1)) {
      buckets.push({
        key: date,
        label: formatDayMonth(date),
        from: date,
        to: date,
        bookings: 0,
        grossPaise: 0,
      });
    }
  } else if (granularity === 'week') {
    for (let start = mondayOfDate(from); start <= to; start = addDaysIso(start, 7)) {
      const end = addDaysIso(start, 6);
      const displayStart = start < from ? from : start;
      const displayEnd = end > to ? to : end;
      buckets.push({
        key: start,
        label: `${formatDayMonth(displayStart)} - ${formatDayMonth(displayEnd)}`,
        from: displayStart,
        to: displayEnd,
        bookings: 0,
        grossPaise: 0,
      });
    }
  } else {
    for (
      let start = `${from.slice(0, 7)}-01`;
      start <= to;
      start = firstDayOfNextMonth(start)
    ) {
      const end = lastDayOfMonth(start);
      const displayStart = start < from ? from : start;
      const displayEnd = end > to ? to : end;
      buckets.push({
        key: start.slice(0, 7),
        label: formatMonthYear(start),
        from: displayStart,
        to: displayEnd,
        bookings: 0,
        grossPaise: 0,
      });
    }
  }

  const byKey = new Map(buckets.map((bucket) => [bucket.key, bucket]));
  for (const booking of bookings) {
    if (!isLiveBookingStatus(booking.status)) continue;
    const key = bookingTrendKey(booking, granularity);
    const bucket = byKey.get(key);
    if (!bucket) continue;
    bucket.bookings += 1;
    bucket.grossPaise += toPaise(booking.total_amount_paise);
  }

  return { granularity, buckets };
}

const HEAT_BLOCKS = ['00-04', '04-08', '08-12', '12-16', '16-20', '20-24'];
const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HEAT_ORDER = [1, 2, 3, 4, 5, 6, 0];

/** 7 × 6 heat data of live bookings by IST weekday and 4-hour block. */
export function buildPeakHours(
  bookings: ReportBooking[],
  from: string,
  to: string
): PeakHoursResult {
  const rows: HeatRow[] = HEAT_ORDER.map((weekday) => ({
    weekday,
    label: WEEKDAY_LABELS[weekday],
    cells: HEAT_BLOCKS.map((_, block) => ({ weekday, block, count: 0, grossPaise: 0 })),
  }));
  const rowByWeekday = new Map(rows.map((row) => [row.weekday, row]));

  for (const booking of bookings) {
    if (!isLiveBookingStatus(booking.status)) continue;
    const date = localDateKey(booking.starts_at);
    if (!date || date < from || date > to) continue;
    const weekday = localWeekdaySafe(booking.starts_at);
    const block = Math.min(5, Math.floor(localMinutesOfDay(booking.starts_at) / 240));
    const row = rowByWeekday.get(weekday);
    if (!row) continue;
    row.cells[block].count += 1;
    row.cells[block].grossPaise += toPaise(booking.total_amount_paise);
  }

  const top = rows
    .flatMap((row) =>
      row.cells.map((cell) => ({
        label: `${row.label} ${HEAT_BLOCKS[cell.block]}`,
        count: cell.count,
        grossPaise: cell.grossPaise,
      }))
    )
    .filter((cell) => cell.count > 0)
    .sort((a, b) => b.count - a.count || b.grossPaise - a.grossPaise)
    .slice(0, 5);

  return { rows, blocks: HEAT_BLOCKS, top };
}

function localWeekdaySafe(iso: string): number {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 0;
  return new Date(ms + IST_OFFSET_MINUTES * 60_000).getUTCDay();
}

const PAYMENT_LABELS: Record<string, string> = {
  upi: 'UPI',
  card: 'Card',
  netbanking: 'Netbanking',
  wallet: 'Wallet',
  pay_at_venue: 'Pay at venue',
  not_recorded: 'Not recorded',
};

export function labelPaymentMethod(value: string | null | undefined): string {
  if (!value) return PAYMENT_LABELS.not_recorded;
  return PAYMENT_LABELS[value] ?? titleCaseToken(value);
}

export function labelBookingSource(value: string | null | undefined): string {
  if (!value) return 'Not recorded';
  return titleCaseToken(value);
}

/** Payment/source mix for live bookings. Shares are rounded to one decimal. */
export function buildBookingMix(
  bookings: ReportBooking[],
  dimension: 'payment' | 'source'
): MixRow[] {
  const live = bookings.filter((b) => isLiveBookingStatus(b.status));
  const total = live.length;
  const map = new Map<string, MixRow>();

  for (const booking of live) {
    const key =
      dimension === 'payment'
        ? booking.payment_method || (booking.payment_status === 'pay_at_venue' ? 'pay_at_venue' : 'not_recorded')
        : booking.booking_source || 'not_recorded';
    const label = dimension === 'payment' ? labelPaymentMethod(key) : labelBookingSource(key);
    const existing = map.get(key) ?? { key, label, count: 0, grossPaise: 0, share: 0 };
    existing.count += 1;
    existing.grossPaise += toPaise(booking.total_amount_paise);
    map.set(key, existing);
  }

  return Array.from(map.values())
    .map((row) => ({
      ...row,
      share: total > 0 ? Math.round((row.count / total) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.count - a.count || b.grossPaise - a.grossPaise || a.label.localeCompare(b.label));
}

function buildStatusBreakdown(bookings: ReportBooking[]): StatusBreakdownRow[] {
  const map = new Map<string, StatusBreakdownRow>();
  for (const booking of bookings) {
    const existing = map.get(booking.status) ?? {
      status: booking.status,
      label: titleCaseToken(booking.status),
      count: 0,
      grossPaise: 0,
      collectedPaise: 0,
    };
    existing.count += 1;
    existing.grossPaise += toPaise(booking.total_amount_paise);
    existing.collectedPaise += bookingCollectedPaise(booking);
    map.set(booking.status, existing);
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

function buildExpenseBreakdown(expenses: ReportExpense[]): ExpenseBreakdownRow[] {
  const map = new Map<string, ExpenseBreakdownRow>();
  for (const expense of expenses) {
    const category = expense.category || 'Uncategorised';
    const existing = map.get(category) ?? { category, count: 0, amountPaise: 0 };
    existing.count += 1;
    existing.amountPaise += toPaise(expense.amount_paise);
    map.set(category, existing);
  }
  return Array.from(map.values()).sort((a, b) => b.amountPaise - a.amountPaise);
}

/**
 * Main report aggregate. `netOperatingPaise` is deliberately named an
 * operating estimate: collected cash − completed refunds − recorded expenses.
 * It excludes outstanding balances, gateway fees and taxes and is never profit.
 */
export function buildOwnerReport(input: {
  bookings: ReportBooking[];
  courts: ReportCourt[];
  hours: OperatingHour[];
  specialHours: SpecialHour[];
  refunds: ReportRefund[];
  expenses: ReportExpense[];
  from: string;
  to: string;
}): OwnerReport {
  const liveBookings = input.bookings.filter((b) => isLiveBookingStatus(b.status));
  const grossPaise = liveBookings.reduce((sum, b) => sum + toPaise(b.total_amount_paise), 0);
  const collectedPaise = liveBookings.reduce((sum, b) => sum + bookingCollectedPaise(b), 0);
  const outstandingPaise = liveBookings.reduce((sum, b) => {
    if (b.payment_status === 'refunded') return sum;
    const gross = toPaise(b.total_amount_paise);
    const collected = bookingCollectedPaise(b);
    return sum + Math.max(0, gross - collected);
  }, 0);

  const completedRefunds = input.refunds.filter((r) => r.status === 'completed');
  const refundsPaise = completedRefunds.reduce((sum, r) => sum + toPaise(r.amount_paise), 0);
  const expensesPaise = input.expenses.reduce((sum, e) => sum + toPaise(e.amount_paise), 0);

  const refundStatusMap = new Map<string, { status: string; count: number; amountPaise: number }>();
  for (const refund of input.refunds) {
    const existing = refundStatusMap.get(refund.status) ?? {
      status: refund.status,
      count: 0,
      amountPaise: 0,
    };
    existing.count += 1;
    existing.amountPaise += toPaise(refund.amount_paise);
    refundStatusMap.set(refund.status, existing);
  }

  const bookingRows: ReportBookingRow[] = [...input.bookings]
    .sort((a, b) => Date.parse(b.starts_at) - Date.parse(a.starts_at))
    .map((booking) => {
      const gross = toPaise(booking.total_amount_paise);
      const collected = bookingCollectedPaise(booking);
      const outstanding =
        isLiveBookingStatus(booking.status) && booking.payment_status !== 'refunded'
          ? Math.max(0, gross - collected)
          : 0;
      return {
        ...booking,
        included: isLiveBookingStatus(booking.status),
        grossPaise: gross,
        collectedPaise: collected,
        outstandingPaise: outstanding,
      };
    });

  return {
    liveBookings,
    allBookings: input.bookings,
    bookingCount: liveBookings.length,
    cancelledCount: input.bookings.filter((b) => isCancelledBookingStatus(b.status)).length,
    noShowCount: input.bookings.filter((b) => b.status === 'no_show').length,
    pendingCount: input.bookings.filter((b) => ['held', 'pending_payment'].includes(b.status)).length,
    grossPaise,
    collectedPaise,
    outstandingPaise,
    refundsPaise,
    refundsCount: completedRefunds.length,
    expensesPaise,
    netOperatingPaise: collectedPaise - refundsPaise - expensesPaise,
    occupancy: computeOccupancy({
      courts: input.courts,
      hours: input.hours,
      specialHours: input.specialHours,
      bookings: input.bookings,
      from: input.from,
      to: input.to,
    }),
    trend: buildTrendBuckets(input.bookings, input.from, input.to),
    peak: buildPeakHours(input.bookings, input.from, input.to),
    paymentMix: buildBookingMix(input.bookings, 'payment'),
    sourceMix: buildBookingMix(input.bookings, 'source'),
    statusBreakdown: buildStatusBreakdown(input.bookings),
    expenseBreakdown: buildExpenseBreakdown(input.expenses),
    refundStatusBreakdown: Array.from(refundStatusMap.values()).sort(
      (a, b) => b.amountPaise - a.amountPaise
    ),
    bookingRows,
  };
}

/** Number of time slots / rows a page can use to label a granularity. */
export function trendGranularityLabel(granularity: TrendGranularity): string {
  if (granularity === 'day') return 'Daily';
  if (granularity === 'week') return 'Weekly (Mon-Sun)';
  return 'Monthly';
}

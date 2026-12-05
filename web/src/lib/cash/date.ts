/**
 * Asia/Kolkata date helpers for owner cash operations.
 *
 * BookTurfly is an India-first product; business dates in this UI are IST dates
 * without DST. Venue-specific timezone totals are returned by the RPC and
 * labelled separately where relevant.
 */

export const IST_TIME_ZONE = 'Asia/Kolkata';
export const IST_OFFSET_MINUTES = 330;

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function todayInIst(now: Date = new Date()): string {
  return new Date(now.getTime() + IST_OFFSET_MINUTES * 60_000).toISOString().slice(0, 10);
}

export function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function shiftIsoDate(date: string, deltaDays: number): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + deltaDays)).toISOString().slice(0, 10);
}

/** Most recent dates before `anchor`, newest first. */
export function priorIsoDates(anchor: string, count: number): string[] {
  if (!isValidIsoDate(anchor) || !Number.isInteger(count) || count <= 0) return [];
  return Array.from({ length: count }, (_, index) => shiftIsoDate(anchor, -(index + 1)));
}

/** Deterministic "01 Nov 2026" for a date-only string. */
export function formatDayMonthYear(date: string): string {
  if (!isValidIsoDate(date)) return date;
  const [year, month, day] = date.split('-').map(Number);
  return `${String(day).padStart(2, '0')} ${MONTHS_SHORT[month - 1] ?? ''} ${year}`.trim();
}

export function formatIstDateTime(iso: string | null | undefined): string {
  if (!iso) return ' - ';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return ' - ';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIME_ZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsed);
}

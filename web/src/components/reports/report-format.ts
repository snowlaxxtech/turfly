/**
 * Reporting formatting helpers.
 *
 * BookTurfly stores money as integer paise and instants as timestamptz. Reports
 * are presented in Asia/Kolkata (UTC+05:30, no DST) with en-IN grouping.
 * These helpers are intentionally dependency-free and pure so they can be
 * unit-tested without a browser or database.
 */

export const IST_TIME_ZONE = 'Asia/Kolkata';
export const IST_OFFSET_MINUTES = 330;

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function toPaise(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? Math.round(n) : 0;
}

/** Exact INR display. `decimals: 0` for KPI cards, `2` for line-item tables. */
export function formatInr(paise: number, decimals: 0 | 2 = 0): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(toPaise(paise) / 100);
}

export function formatCount(value: number): string {
  return new Intl.NumberFormat('en-IN').format(Number.isFinite(value) ? value : 0);
}

export function formatPercent(value: number | null | undefined, fractionDigits = 0): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return ' - ';
  return `${value.toFixed(fractionDigits)}%`;
}

export function formatMinutes(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function formatIstDate(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIME_ZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso));
}

export function formatIstTime(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(iso));
}

export function formatIstDateTime(iso: string): string {
  return `${formatIstDate(iso)}, ${formatIstTime(iso)}`;
}

export function formatIstTimestamp(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIME_ZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function todayInIst(now: Date = new Date()): string {
  return new Date(now.getTime() + IST_OFFSET_MINUTES * 60_000).toISOString().slice(0, 10);
}

export function isIsoDate(value: string | null | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function addDaysIso(date: string, delta: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}

/** Inclusive day count, e.g. 2026-11-01 → 2026-11-01 is 1. */
export function diffDaysInclusive(from: string, to: string): number {
  const [fy, fm, fd] = from.split('-').map(Number);
  const [ty, tm, td] = to.split('-').map(Number);
  const diff = Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd);
  return Math.round(diff / 86_400_000) + 1;
}

/** 0 = Sunday … 6 = Saturday, evaluated on the date string (no local TZ). */
export function weekdayOfDate(date: string): number {
  return new Date(`${date}T12:00:00Z`).getUTCDay();
}

export function mondayOfDate(date: string): string {
  return addDaysIso(date, -((weekdayOfDate(date) + 6) % 7));
}

export function lastDayOfMonth(date: string): string {
  const [y, m] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}

export function firstDayOfNextMonth(date: string): string {
  const [y, m] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
}

/** Local (IST) calendar date for a timestamptz. */
export function localDateKey(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  return new Date(ms + IST_OFFSET_MINUTES * 60_000).toISOString().slice(0, 10);
}

/** Local (IST) minute-of-day for a timestamptz. */
export function localMinutesOfDay(iso: string): number {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 0;
  const local = new Date(ms + IST_OFFSET_MINUTES * 60_000);
  return local.getUTCHours() * 60 + local.getUTCMinutes();
}

export function localWeekday(iso: string): number {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return 0;
  return new Date(ms + IST_OFFSET_MINUTES * 60_000).getUTCDay();
}

/** "01 Nov"  -  deterministic, no Intl timezone conversion. */
export function formatDayMonth(date: string): string {
  const [, m, d] = date.split('-').map(Number);
  return `${String(d).padStart(2, '0')} ${MONTHS_SHORT[m - 1] ?? ''}`.trim();
}

/** "01 Nov 2026" */
export function formatDayMonthYear(date: string): string {
  const [y] = date.split('-').map(Number);
  return `${formatDayMonth(date)} ${y}`.trim();
}

/** "Nov 2026" */
export function formatMonthYear(date: string): string {
  const [y, m] = date.split('-').map(Number);
  return `${MONTHS_SHORT[m - 1] ?? ''} ${y}`.trim();
}

export function titleCaseToken(value: string | null | undefined): string {
  if (!value) return 'Not recorded';
  return value
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

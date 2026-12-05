import { describe, expect, it } from 'vitest';
import {
  formatDayMonthYear,
  formatIstDateTime,
  isValidIsoDate,
  priorIsoDates,
  shiftIsoDate,
  todayInIst,
} from './date';

describe('Asia/Kolkata date helpers', () => {
  it('rolls over to the IST date after 18:30 UTC', () => {
    expect(todayInIst(new Date('2026-10-31T18:29:59Z'))).toBe('2026-10-31');
    expect(todayInIst(new Date('2026-10-31T18:30:00Z'))).toBe('2026-11-01');
    expect(todayInIst(new Date('2026-11-01T00:00:00Z'))).toBe('2026-11-01');
  });

  it('validates real calendar dates and rejects malformed input', () => {
    expect(isValidIsoDate('2026-02-28')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-2-01')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
    expect(isValidIsoDate(null)).toBe(false);
  });

  it('shifts dates across month and year boundaries', () => {
    expect(shiftIsoDate('2026-11-01', -1)).toBe('2026-10-31');
    expect(shiftIsoDate('2026-01-01', -1)).toBe('2025-12-31');
    expect(shiftIsoDate('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('builds prior business dates newest first', () => {
    expect(priorIsoDates('2026-11-01', 3)).toEqual(['2026-10-31', '2026-10-30', '2026-10-29']);
    expect(priorIsoDates('2026-11-01', 0)).toEqual([]);
    expect(priorIsoDates('not-a-date', 3)).toEqual([]);
  });

  it('formats dates and timestamps in IST', () => {
    expect(formatDayMonthYear('2026-11-01')).toBe('01 Nov 2026');
    expect(formatIstDateTime('2026-10-31T18:30:00Z')).toContain('1 Nov 2026');
    expect(formatIstDateTime(null)).toBe(' - ');
    expect(formatIstDateTime('nonsense')).toBe(' - ');
  });
});

import { describe, expect, it } from 'vitest';
import {
  buildOwnerReport,
  buildPeakHours,
  buildTrendBuckets,
  computeOccupancy,
  resolveReportRange,
  type OperatingHour,
  type ReportBooking,
  type ReportCourt,
  type SpecialHour,
} from '../../components/reports/owner-report-data';

function booking(overrides: Partial<ReportBooking> & { id: string }): ReportBooking {
  return {
    court_id: 'c1',
    sport_slug: 'football',
    starts_at: '2026-11-02T04:30:00Z',
    ends_at: '2026-11-02T05:30:00Z',
    status: 'confirmed',
    payment_status: 'paid',
    payment_method: 'upi',
    booking_source: 'marketplace',
    total_amount_paise: 100_000,
    ...overrides,
  };
}

const court: ReportCourt = { id: 'c1', name: 'Court 1', is_active: true };

describe('resolveReportRange', () => {
  it('resolves 7, 30 and 90 day presets as inclusive IST ranges', () => {
    expect(resolveReportRange({ range: '7' }, '2026-11-01')).toEqual({
      range: { preset: '7', from: '2026-10-26', to: '2026-11-01', days: 7 },
    });
    expect(resolveReportRange({ range: '30' }, '2026-11-01').range.from).toBe('2026-10-03');
    expect(resolveReportRange({ range: '90' }, '2026-11-01').range.from).toBe('2026-08-04');
  });

  it('accepts a valid custom range', () => {
    const resolved = resolveReportRange({ range: 'custom', from: '2026-10-01', to: '2026-10-05' }, '2026-11-01');
    expect(resolved.error).toBeUndefined();
    expect(resolved.range).toEqual({ preset: 'custom', from: '2026-10-01', to: '2026-10-05', days: 5 });
  });

  it('falls back to 30 days with an error for invalid custom input', () => {
    const missing = resolveReportRange({ range: 'custom', from: 'not-a-date', to: '2026-10-05' }, '2026-11-01');
    expect(missing.range.days).toBe(30);
    expect(missing.error).toMatch(/valid start and end/i);

    const reversed = resolveReportRange({ range: 'custom', from: '2026-10-06', to: '2026-10-05' }, '2026-11-01');
    expect(reversed.range.days).toBe(30);
    expect(reversed.error).toMatch(/start date/i);

    const tooLong = resolveReportRange({ range: 'custom', from: '2025-01-01', to: '2026-11-01' }, '2026-11-01');
    expect(tooLong.range.days).toBe(30);
    expect(tooLong.error).toMatch(/365 days/i);
  });
});

describe('computeOccupancy', () => {
  it('uses configured open hours and special closures instead of a 12-hour assumption', () => {
    const hours: OperatingHour[] = [
      { court_id: 'c1', weekday: 1, open_time: '10:00', close_time: '22:00', is_closed: false },
      { court_id: 'c1', weekday: 2, open_time: '10:00', close_time: '22:00', is_closed: false },
    ];
    const specialHours: SpecialHour[] = [
      { court_id: 'c1', date: '2026-11-03', open_time: null, close_time: null, is_closed: true },
    ];
    const result = computeOccupancy({
      courts: [court, { id: 'c2', name: 'Inactive', is_active: false }],
      hours,
      specialHours,
      bookings: [
        booking({
          id: 'inside',
          starts_at: '2026-11-02T10:00:00+05:30',
          ends_at: '2026-11-02T12:00:00+05:30',
        }),
      ],
      from: '2026-11-02',
      to: '2026-11-03',
    });

    expect(result.hasConfiguredHours).toBe(true);
    expect(result.openMinutes).toBe(720);
    expect(result.bookedMinutes).toBe(120);
    expect(result.percent).toBeCloseTo(16.7, 1);
    expect(result.resources).toHaveLength(1);
  });

  it('counts only the overlap of a booking with open hours', () => {
    const hours: OperatingHour[] = [
      { court_id: 'c1', weekday: 1, open_time: '10:00', close_time: '22:00', is_closed: false },
    ];
    const result = computeOccupancy({
      courts: [court],
      hours,
      specialHours: [],
      bookings: [
        booking({
          id: 'outside',
          starts_at: '2026-11-02T22:30:00+05:30',
          ends_at: '2026-11-02T23:30:00+05:30',
        }),
      ],
      from: '2026-11-02',
      to: '2026-11-02',
    });

    expect(result.bookedMinutes).toBe(0);
    expect(result.percent).toBe(0);
  });

  it('returns null occupancy when no open hours are configured', () => {
    const result = computeOccupancy({
      courts: [court],
      hours: [],
      specialHours: [],
      bookings: [],
      from: '2026-11-02',
      to: '2026-11-02',
    });
    expect(result.hasConfiguredHours).toBe(false);
    expect(result.percent).toBeNull();
  });
});

describe('buildOwnerReport', () => {
  const bookings: ReportBooking[] = [
    booking({ id: 'b1', total_amount_paise: 100_000, status: 'confirmed', payment_status: 'paid' }),
    booking({
      id: 'b2',
      starts_at: '2026-11-02T06:30:00Z',
      ends_at: '2026-11-02T07:30:00Z',
      total_amount_paise: 200_000,
      payment_status: 'pay_at_venue',
      payment_method: 'pay_at_venue',
      booking_source: 'walk_in',
    }),
    booking({
      id: 'b3',
      starts_at: '2026-11-02T08:30:00Z',
      ends_at: '2026-11-02T09:30:00Z',
      total_amount_paise: 50_000,
      status: 'cancelled_by_customer',
      payment_status: 'pay_at_venue',
    }),
    booking({
      id: 'b4',
      starts_at: '2026-11-03T04:30:00Z',
      ends_at: '2026-11-03T05:30:00Z',
      total_amount_paise: 300_000,
      status: 'completed',
      payment_status: 'paid',
    }),
    booking({
      id: 'b5',
      starts_at: '2026-11-03T06:30:00Z',
      ends_at: '2026-11-03T07:30:00Z',
      total_amount_paise: 150_000,
      payment_status: 'refunded',
    }),
  ];

  const report = buildOwnerReport({
    bookings,
    courts: [court],
    hours: [{ court_id: 'c1', weekday: 1, open_time: '10:00', close_time: '22:00' }],
    specialHours: [],
    refunds: [
      { booking_id: 'b5', amount_paise: 50_000, status: 'completed' },
      { booking_id: 'b2', amount_paise: 10_000, status: 'initiated' },
    ],
    expenses: [
      { spent_on: '2026-11-02', category: 'Power', amount_paise: 20_000 },
      { spent_on: '2026-11-03', category: 'Staff', amount_paise: 30_000 },
    ],
    from: '2026-11-02',
    to: '2026-11-03',
  });

  it('computes gross, collected, outstanding, cancellations and refunds from real rows', () => {
    expect(report.bookingCount).toBe(4);
    expect(report.cancelledCount).toBe(1);
    expect(report.grossPaise).toBe(750_000);
    expect(report.collectedPaise).toBe(400_000);
    expect(report.outstandingPaise).toBe(200_000);
    expect(report.refundsPaise).toBe(50_000);
    expect(report.refundsCount).toBe(1);
  });

  it('never labels the operating estimate as profit and excludes initiated refunds', () => {
    expect(report.expensesPaise).toBe(50_000);
    expect(report.netOperatingPaise).toBe(300_000);
    expect(report.refundStatusBreakdown).toEqual([
      { status: 'completed', count: 1, amountPaise: 50_000 },
      { status: 'initiated', count: 1, amountPaise: 10_000 },
    ]);
  });

  it('groups mixes and statuses without hiding cancelled rows', () => {
    expect(report.paymentMix.map((row) => [row.key, row.count])).toEqual([
      ['upi', 3],
      ['pay_at_venue', 1],
    ]);
    expect(report.sourceMix.map((row) => [row.key, row.count])).toEqual([
      ['marketplace', 3],
      ['walk_in', 1],
    ]);
    expect(report.statusBreakdown.find((row) => row.status === 'cancelled_by_customer')?.count).toBe(1);
  });

  it('marks cancelled rows excluded from revenue while keeping the row', () => {
    const cancelled = report.bookingRows.find((row) => row.id === 'b3');
    expect(cancelled?.included).toBe(false);
    expect(cancelled?.collectedPaise).toBe(0);
    expect(cancelled?.outstandingPaise).toBe(0);
  });
});

describe('trend and peak buckets', () => {
  it('buckets daily values and keeps empty days', () => {
    const trend = buildTrendBuckets(
      [
        booking({ id: 'a', starts_at: '2026-11-02T10:00:00+05:30', ends_at: '2026-11-02T11:00:00+05:30', total_amount_paise: 100_000 }),
        booking({ id: 'b', starts_at: '2026-11-04T10:00:00+05:30', ends_at: '2026-11-04T11:00:00+05:30', total_amount_paise: 200_000 }),
      ],
      '2026-11-02',
      '2026-11-04'
    );
    expect(trend.granularity).toBe('day');
    expect(trend.buckets).toHaveLength(3);
    expect(trend.buckets.map((bucket) => bucket.bookings)).toEqual([1, 0, 1]);
    expect(trend.buckets.map((bucket) => bucket.grossPaise)).toEqual([100_000, 0, 200_000]);
  });

  it('uses IST for weekday and hour, not UTC', () => {
    const peak = buildPeakHours(
      [
        booking({
          id: 'midnight',
          starts_at: '2026-11-01T18:30:00Z', // 2026-11-02 00:00 IST (Monday)
          ends_at: '2026-11-01T19:30:00Z',
        }),
      ],
      '2026-11-02',
      '2026-11-02'
    );
    const monday = peak.rows.find((row) => row.label === 'Mon');
    expect(monday?.cells[0].count).toBe(1);
    expect(peak.top[0]?.label).toBe('Mon 00-04');
  });
});

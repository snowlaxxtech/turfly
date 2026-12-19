import { describe, expect, it } from 'vitest';
import { resolveSlotPrice, formatPaiseToRupees } from './pricing';
import { generateCourtSlots, calculateCancellationRefund, doIntervalsOverlap } from './slots';

const baseCourt = {
  id: 'c1',
  name: 'Court 1',
  open_time: '06:00',
  close_time: '23:00',
  default_duration_minutes: 60,
  buffer_minutes: 0,
  supported_sports: ['football-5'],
};

const rules: Parameters<typeof resolveSlotPrice>[0]['rules'] = [
  { name: 'Standard', rule_type: 'default', price_per_hour_paise: 80000, priority: 0, is_active: true },
  { name: 'Peak', rule_type: 'peak_hours', start_time: '18:00', end_time: '23:00', price_per_hour_paise: 100000, priority: 300, is_active: true },
  { name: 'Weekend', rule_type: 'weekend', days_of_week: [0, 6], price_per_hour_paise: 95000, priority: 100, is_active: true },
  { name: 'Court2 special', court_id: 'c2', rule_type: 'default', price_per_hour_paise: 120000, priority: 0, is_active: true },
];

describe('pricing precedence', () => {
  it('none matching without a venue fallback: amount 0', () => {
    const res = resolveSlotPrice({ dateStr: '2026-01-05', startTime: '06:00', durationMinutes: 60, courtId: 'c1', rules: [rules[3]] });
    expect(res.slot_amount_paise).toBe(0);
    expect(res.applied_rule_id).toBe('venue_default');
  });
  it('none matching uses the venue starting price fallback', () => {
    const res = resolveSlotPrice({
      dateStr: '2026-01-05',
      startTime: '06:00',
      durationMinutes: 90,
      courtId: 'c1',
      rules: [rules[3]],
      defaultPricePerHourPaise: 80000,
    });
    expect(res.slot_amount_paise).toBe(120000);
    expect(res.applied_rule_name).toBe('Venue Default');
  });
  it('slot generation uses the venue starting price when no rule matches', () => {
    const slots = generateCourtSlots(
      baseCourt,
      {
        date: '2026-01-05',
        weekday: 1,
        nowUtcMs: new Date('2026-01-04T08:00:00Z').getTime(),
        tzOffsetMinutes: 330,
        defaultPricePerHourPaise: 80000,
      },
      [],
      []
    );
    expect(slots[0]?.price_paise).toBe(80000);
  });
  it('peak beats weekday', () => {
    const res = resolveSlotPrice({ dateStr: '2026-01-05', startTime: '19:00', durationMinutes: 60, courtId: 'c1', rules });
    expect(res.slot_amount_paise).toBe(100000);
    expect(res.is_peak_hour).toBe(true);
  });
  it('court-specific override beats venue rules', () => {
    const res = resolveSlotPrice({ dateStr: '2026-01-05', startTime: '08:00', durationMinutes: 60, courtId: 'c2', rules });
    expect(res.slot_amount_paise).toBe(120000);
  });
  it('partial hour prorates', () => {
    const res = resolveSlotPrice({ dateStr: '2026-01-05', startTime: '19:00', durationMinutes: 90, courtId: 'c1', rules: [rules[1]] });
    expect(res.slot_amount_paise).toBe(150000);
  });
  it('weekend applies on saturday morning', () => {
    const res = resolveSlotPrice({ dateStr: '2026-01-10', startTime: '07:00', durationMinutes: 60, courtId: 'c1', rules });
    expect(res.slot_amount_paise).toBe(95000);
  });
});

describe('slot generation & conflicts', () => {
  it('marks booked overlapping reservation', () => {
    const slots = generateCourtSlots(
      baseCourt,
      { date: '2026-01-05', weekday: 1, nowUtcMs: new Date('2026-01-04T08:00:00Z').getTime(), tzOffsetMinutes: 330 },
      [{ court_id: 'c1', start_time: '18:00', end_time: '19:00', kind: 'booking' }],
      rules
    );
    expect(slots.find((s) => s.start_time === '18:00')?.status).toBe('booked');
    expect(slots.find((s) => s.start_time === '19:00')?.status).toBe('available');
  });
  it('marks past slots', () => {
    const slots = generateCourtSlots(
      baseCourt,
      { date: '2026-01-05', weekday: 1, nowUtcMs: new Date('2026-01-05T10:00:00Z').getTime(), tzOffsetMinutes: 330 },
      [],
      rules
    );
    expect(slots.filter((s) => s.status === 'past').length).toBeGreaterThan(0);
  });
  it('closure blocks slot', () => {
    const slots = generateCourtSlots(
      baseCourt,
      { date: '2026-01-05', weekday: 1, nowUtcMs: new Date('2026-01-04T08:00:00Z').getTime(), tzOffsetMinutes: 330 },
      [{ court_id: 'c1', start_time: '09:00', end_time: '10:00', kind: 'closure' }],
      rules
    );
    expect(slots.find((s) => s.start_time === '09:00')?.status).toBe('blocked');
  });
  it('interval overlap works', () => {
    expect(doIntervalsOverlap('18:00', '19:00', '18:30', '19:30')).toBe(true);
    expect(doIntervalsOverlap('18:00', '19:00', '19:00', '20:00')).toBe(false);
  });

  it('applies date-limited rules only inside their effective dates', () => {
    const holidayRule = {
      name: 'Holiday',
      rule_type: 'special_date' as const,
      price_per_hour_paise: 140000,
      start_date: '2026-01-10',
      end_date: '2026-01-12',
      priority: 500,
      is_active: true,
    };
    const inside = resolveSlotPrice({ dateStr: '2026-01-11', startTime: '08:00', durationMinutes: 60, courtId: 'c1', rules: [holidayRule] });
    const outside = resolveSlotPrice({ dateStr: '2026-01-13', startTime: '08:00', durationMinutes: 60, courtId: 'c1', rules: [holidayRule] });
    expect(inside.slot_amount_paise).toBe(140000);
    expect(outside.slot_amount_paise).toBe(0);
  });

  it('scopes a Friday-only evening rule strictly to Friday evening without affecting other days or hours', () => {
    const fridayEveningOnly = {
      name: 'FRI 7-11 PM',
      rule_type: 'peak_hours' as const,
      days_of_week: [5],
      start_time: '19:00',
      end_time: '23:00',
      price_per_hour_paise: 180000,
      priority: 300,
      is_active: true,
    };
    // 2026-01-09 is Friday (DOW = 5), 2026-01-08 is Thursday (DOW = 4), 2026-01-10 is Saturday (DOW = 6)
    const friEvening = resolveSlotPrice({ dateStr: '2026-01-09', startTime: '19:00', durationMinutes: 60, courtId: 'c1', rules: [fridayEveningOnly], defaultPricePerHourPaise: 100000 });
    const friMorning = resolveSlotPrice({ dateStr: '2026-01-09', startTime: '08:00', durationMinutes: 60, courtId: 'c1', rules: [fridayEveningOnly], defaultPricePerHourPaise: 100000 });
    const thuEvening = resolveSlotPrice({ dateStr: '2026-01-08', startTime: '19:00', durationMinutes: 60, courtId: 'c1', rules: [fridayEveningOnly], defaultPricePerHourPaise: 100000 });
    const satEvening = resolveSlotPrice({ dateStr: '2026-01-10', startTime: '19:00', durationMinutes: 60, courtId: 'c1', rules: [fridayEveningOnly], defaultPricePerHourPaise: 100000 });

    expect(friEvening.slot_amount_paise).toBe(180000);
    expect(friMorning.slot_amount_paise).toBe(100000);
    expect(thuEvening.slot_amount_paise).toBe(100000);
    expect(satEvening.slot_amount_paise).toBe(100000);
  });

  it('prefers narrower day-specific rules over older wildcard rules for the same time band', () => {
    const legacyWildcard = {
      name: 'Legacy All Days 7-11 PM',
      rule_type: 'peak_hours' as const,
      days_of_week: null,
      start_time: '19:00',
      end_time: '23:00',
      price_per_hour_paise: 140000,
      priority: 300,
      is_active: true,
    };
    const fridaySpecific = {
      name: 'FRI 7-11 PM',
      rule_type: 'peak_hours' as const,
      days_of_week: [5],
      start_time: '19:00',
      end_time: '23:00',
      price_per_hour_paise: 190000,
      priority: 350,
      is_active: true,
    };
    const fri = resolveSlotPrice({ dateStr: '2026-01-09', startTime: '19:00', durationMinutes: 60, courtId: 'c1', rules: [legacyWildcard, fridaySpecific] });
    const sat = resolveSlotPrice({ dateStr: '2026-01-10', startTime: '19:00', durationMinutes: 60, courtId: 'c1', rules: [legacyWildcard, fridaySpecific] });
    expect(fri.slot_amount_paise).toBe(190000);
    expect(sat.slot_amount_paise).toBe(140000);
  });

  it('applies the best active promotion and exposes the original price', () => {
    const slots = generateCourtSlots(
      baseCourt,
      { date: '2026-01-05', weekday: 1, nowUtcMs: new Date('2026-01-04T08:00:00Z').getTime(), tzOffsetMinutes: 330 },
      [],
      rules,
      [{ id: 'p1', label: 'Monday 25%', discount_percent: 25, start_time: '00:00', end_time: '23:59' }]
    );
    const slot = slots.find((s) => s.start_time === '19:00');
    expect(slot?.status).toBe('available');
    expect(slot?.original_price_paise).toBeGreaterThan(slot?.price_paise || 0);
    expect(slot?.promotion_label).toBe('Monday 25%');
  });

  it('generates cross-midnight slots (06:00 to 02:00) without dropping availability', () => {
    const crossMidnightCourt = {
      ...baseCourt,
      open_time: '06:00',
      close_time: '02:00',
    };
    const slots = generateCourtSlots(
      crossMidnightCourt,
      { date: '2026-01-05', weekday: 1, nowUtcMs: new Date('2026-01-04T08:00:00Z').getTime(), tzOffsetMinutes: 330 },
      [{ court_id: 'c1', start_time: '00:00', end_time: '01:00', kind: 'booking' }],
      rules
    );
    expect(slots).toHaveLength(20);
    expect(slots[0].start_time).toBe('06:00');
    expect(slots[19].start_time).toBe('01:00');
    expect(slots[19].end_time).toBe('02:00');
    expect(slots.find((s) => s.start_time === '00:00')?.status).toBe('booked');
  });
});

describe('cancellation refunds', () => {
  it('eligibility within policy window', () => {
    const startsAt = new Date('2026-01-05T14:30:00Z').getTime();
    const before = new Date('2026-01-05T09:00:00Z').getTime();
    const res = calculateCancellationRefund(startsAt, 4, 100, 100000, before);
    expect(res.eligible).toBe(true);
    expect(res.refund_amount_paise).toBe(100000);
    const late = new Date('2026-01-05T12:00:00Z').getTime();
    const res2 = calculateCancellationRefund(startsAt, 4, 100, 100000, late);
    expect(res2.eligible).toBe(false);
    expect(res2.refund_amount_paise).toBe(0);
  });
});

describe('format helpers', () => {
  it('formats paise to rupees', () => {
    expect(formatPaiseToRupees(80000)).toMatch('₹800');
  });
});

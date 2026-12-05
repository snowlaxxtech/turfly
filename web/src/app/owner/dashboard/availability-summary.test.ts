import { describe, expect, it } from 'vitest';
import type { GeneratedSlot } from '@/lib/booking/slots';
import { countAvailableSlots, pickNextSlot } from './availability-summary';

function slot(start: string, status: GeneratedSlot['status']): GeneratedSlot {
  return {
    slot_id: `court_2026-11-12_${start}`,
    court_id: 'court',
    court_name: 'Court 1',
    date_str: '2026-11-12',
    start_time: start,
    end_time: start,
    duration_minutes: 60,
    price_paise: 80000,
    status,
    is_peak_hour: false,
  };
}

describe('countAvailableSlots', () => {
  it('counts only available slots', () => {
    expect(
      countAvailableSlots([
        slot('08:00', 'available'),
        slot('09:00', 'booked'),
        slot('10:00', 'available'),
        slot('11:00', 'past'),
      ])
    ).toBe(2);
  });
});

describe('pickNextSlot', () => {
  it('returns the earliest available slot', () => {
    const next = pickNextSlot([
      slot('10:00', 'available'),
      slot('08:00', 'booked'),
      slot('09:00', 'available'),
    ]);
    expect(next?.start_time).toBe('09:00');
  });

  it('returns null when nothing is available', () => {
    expect(pickNextSlot([slot('09:00', 'booked')])).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { buildConsecutiveSlotSelection, nearestAvailableSlots, selectedSlotIds } from './selection';
import type { SelectableSlot } from './selection';

function slot(start: string, end: string, status: SelectableSlot['status'] = 'available'): SelectableSlot {
  return {
    slot_id: `c1_2026-01-05_${start}`,
    start_time: start,
    end_time: end,
    duration_minutes: 60,
    price_paise: 80000,
    status,
  };
}

const slots = [
  slot('18:00', '19:00'),
  slot('19:00', '20:00'),
  slot('20:00', '21:00', 'booked'),
  slot('21:00', '22:00'),
];

describe('multi-slot selection', () => {
  it('selects a single available slot', () => {
    const result = buildConsecutiveSlotSelection(slots, slots[0].slot_id, slots[0].slot_id);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.selection.duration_minutes).toBe(60);
    expect(result.selection.total_paise).toBe(80000);
  });

  it('extends only across consecutive available slots', () => {
    const result = buildConsecutiveSlotSelection(slots, slots[0].slot_id, slots[1].slot_id);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.selection.start_time).toBe('18:00');
    expect(result.selection.end_time).toBe('20:00');
    expect(result.selection.duration_minutes).toBe(120);
    expect(result.selection.total_paise).toBe(160000);
    expect(selectedSlotIds(result.selection).size).toBe(2);
  });

  it('rejects a range that crosses a taken slot', () => {
    const result = buildConsecutiveSlotSelection(slots, slots[0].slot_id, slots[3].slot_id);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('unavailable');
  });

  it('rejects reversed or gapped ranges', () => {
    const reversed = buildConsecutiveSlotSelection(slots, slots[1].slot_id, slots[0].slot_id);
    expect(reversed.ok).toBe(false);
    const gapped = buildConsecutiveSlotSelection(
      [{ ...slot('18:00', '19:00') }, { ...slot('19:30', '20:30') }],
      'c1_2026-01-05_18:00',
      'c1_2026-01-05_19:30'
    );
    expect(gapped.ok).toBe(false);
  });

  it('offers nearest available alternatives after a time', () => {
    const alternatives = nearestAvailableSlots(slots, '19:30', 2);
    expect(alternatives.map((item) => item.start_time)).toEqual(['21:00']);
  });
});

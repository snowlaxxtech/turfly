import { timeToMinutes } from './slots';

export interface SelectableSlot {
  slot_id: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  price_paise: number;
  status: 'available' | 'held' | 'booked' | 'blocked' | 'past';
}

export interface SlotSelection<T extends SelectableSlot = SelectableSlot> {
  slots: T[];
  start_slot_id: string;
  end_slot_id: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  total_paise: number;
}

export type SelectionResult<T extends SelectableSlot = SelectableSlot> =
  | { ok: true; selection: SlotSelection<T> }
  | { ok: false; reason: 'not_found' | 'unavailable' | 'not_consecutive' };

export function buildConsecutiveSlotSelection<T extends SelectableSlot>(
  slots: T[],
  startSlotId: string,
  endSlotId: string
): SelectionResult<T> {
  const startIndex = slots.findIndex((slot) => slot.slot_id === startSlotId);
  const endIndex = slots.findIndex((slot) => slot.slot_id === endSlotId);
  if (startIndex < 0 || endIndex < 0) return { ok: false, reason: 'not_found' };
  if (endIndex < startIndex) return { ok: false, reason: 'not_consecutive' };

  const range = slots.slice(startIndex, endIndex + 1);
  if (range.some((slot) => slot.status !== 'available')) {
    return { ok: false, reason: 'unavailable' };
  }
  for (let index = 1; index < range.length; index += 1) {
    if (range[index - 1].end_time !== range[index].start_time) {
      return { ok: false, reason: 'not_consecutive' };
    }
  }

  const first = range[0];
  const last = range[range.length - 1];
  const durationMinutes = timeToMinutes(last.end_time) - timeToMinutes(first.start_time);
  if (durationMinutes <= 0) return { ok: false, reason: 'not_consecutive' };

  return {
    ok: true,
    selection: {
      slots: range,
      start_slot_id: first.slot_id,
      end_slot_id: last.slot_id,
      start_time: first.start_time,
      end_time: last.end_time,
      duration_minutes: durationMinutes,
      total_paise: range.reduce((total, slot) => total + slot.price_paise, 0),
    },
  };
}

export function selectedSlotIds<T extends SelectableSlot>(selection: SlotSelection<T> | null): Set<string> {
  return new Set(selection?.slots.map((slot) => slot.slot_id) ?? []);
}

export function nearestAvailableSlots<T extends SelectableSlot>(
  slots: T[],
  afterStartTime: string | null,
  limit = 3
): T[] {
  const available = slots
    .filter((slot) => slot.status === 'available')
    .sort((left, right) => timeToMinutes(left.start_time) - timeToMinutes(right.start_time));
  if (!afterStartTime) return available.slice(0, Math.max(0, limit));
  const after = available.filter((slot) => timeToMinutes(slot.start_time) >= timeToMinutes(afterStartTime));
  return (after.length > 0 ? after : available).slice(0, Math.max(0, limit));
}

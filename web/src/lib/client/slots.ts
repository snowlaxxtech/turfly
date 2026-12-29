export interface Slot {
  slot_id: string;
  court_id: string;
  court_name: string;
  date_str: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  price_paise: number;
  status: 'available' | 'held' | 'booked' | 'blocked' | 'past';
  is_peak_hour: boolean;
}

export async function fetchSlots(courtIds: string[], date: string, venueId: string): Promise<Slot[]> {
  const res = await fetch(`/api/owner/slots?venue_id=${encodeURIComponent(venueId)}&date=${encodeURIComponent(date)}`);
  if (!res.ok) return [];
  const data = await res.json();
  return (data.slots as Slot[]) || [];
}

export async function fetchSlotsRange(
  venueId: string,
  startDate: string,
  days: number
): Promise<Record<string, Slot[]>> {
  const safeDays = Math.max(1, Math.min(35, Math.trunc(days)));
  const res = await fetch(
    `/api/owner/slots?venue_id=${encodeURIComponent(venueId)}&date=${encodeURIComponent(startDate)}&days=${safeDays}`
  );
  if (!res.ok) return {};
  const data = await res.json();
  if (data.byDate && typeof data.byDate === 'object') {
    return data.byDate as Record<string, Slot[]>;
  }
  return { [startDate]: (data.slots as Slot[]) || [] };
}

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

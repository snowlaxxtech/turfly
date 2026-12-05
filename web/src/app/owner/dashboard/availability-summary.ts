import type { SupabaseClient } from '@supabase/supabase-js';
import { generateCourtSlots, type GeneratedSlot } from '@/lib/booking/slots';

const TZ_OFFSETS: Record<string, number> = { 'Asia/Kolkata': 330, UTC: 0 };
const BOOKED_STATUSES = ['held', 'pending_payment', 'confirmed', 'checked_in', 'completed'] as const;

export interface FreeSlotSummary {
  ok: true;
  free: number;
  total: number;
  nextSlot: GeneratedSlot | null;
}

export interface FreeSlotError {
  ok: false;
  error: 'permission' | 'unavailable';
}

export function countAvailableSlots(slots: Pick<GeneratedSlot, 'status'>[]): number {
  return slots.reduce((count, slot) => (slot.status === 'available' ? count + 1 : count), 0);
}

export function pickNextSlot(slots: GeneratedSlot[]): GeneratedSlot | null {
  let next: GeneratedSlot | null = null;
  for (const slot of slots) {
    if (slot.status !== 'available') continue;
    if (!next || slot.start_time < next.start_time) next = slot;
  }
  return next;
}

function offsetMinutes(timezone: string | null | undefined): number {
  return TZ_OFFSETS[timezone || 'Asia/Kolkata'] ?? 330;
}

function offsetText(minutes: number): string {
  const sign = minutes >= 0 ? '+' : '-';
  const abs = Math.abs(minutes);
  return `${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}

function localTime(iso: string, minutes: number): string {
  return new Date(new Date(iso).getTime() + minutes * 60_000).toISOString().slice(11, 16);
}

function permissionError(message: string | null | undefined): boolean {
  const text = (message || '').toLowerCase();
  return text.includes('permission_denied') || text.includes('not_authorized');
}

export async function getVenueFreeSlotSummary(
  supabase: SupabaseClient,
  venueId: string,
  date: string,
  timezone?: string | null
): Promise<FreeSlotSummary | FreeSlotError> {
  const minutes = offsetMinutes(timezone);
  const suffix = offsetText(minutes);
  const dayStart = new Date(`${date}T00:00:00${suffix}`).toISOString();
  const dayEnd = new Date(`${date}T23:59:59${suffix}`).toISOString();
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();

  const [courtsRes, hoursRes, bookingsRes, holdsRes, closuresRes, rulesRes, promosRes] =
    await Promise.all([
      supabase
        .from('courts')
        .select('id, name, supported_sports, default_duration_minutes, buffer_minutes')
        .eq('venue_id', venueId)
        .eq('is_active', true)
        .order('name'),
      supabase
        .from('operating_hours')
        .select('weekday, court_id, open_time, close_time, is_closed')
        .eq('venue_id', venueId),
      supabase
        .from('bookings')
        .select('court_id, starts_at, ends_at')
        .eq('venue_id', venueId)
        .in('status', [...BOOKED_STATUSES])
        .gte('starts_at', dayStart)
        .lte('starts_at', dayEnd),
      supabase
        .from('booking_holds')
        .select('court_id, starts_at, ends_at')
        .eq('venue_id', venueId)
        .gt('hold_expires_at', new Date().toISOString())
        .gte('ends_at', dayStart)
        .lte('starts_at', dayEnd),
      supabase
        .from('venue_closures')
        .select('court_id, starts_at, ends_at')
        .eq('venue_id', venueId)
        .gte('ends_at', dayStart)
        .lte('starts_at', dayEnd),
      supabase.from('price_rules').select('*').eq('venue_id', venueId).eq('is_active', true),
      supabase.from('promotions').select('*').eq('venue_id', venueId).eq('is_active', true),
    ]);

  const firstError =
    courtsRes.error ||
    hoursRes.error ||
    bookingsRes.error ||
    holdsRes.error ||
    closuresRes.error ||
    rulesRes.error ||
    promosRes.error;
  if (firstError) {
    return { ok: false, error: permissionError(firstError.message) ? 'permission' : 'unavailable' };
  }

  const courts = (courtsRes.data as Array<Record<string, any>> | null) ?? [];
  const hours = (hoursRes.data as Array<Record<string, any>> | null) ?? [];
  const bookings = (bookingsRes.data as Array<Record<string, any>> | null) ?? [];
  const holds = (holdsRes.data as Array<Record<string, any>> | null) ?? [];
  const closures = (closuresRes.data as Array<Record<string, any>> | null) ?? [];

  let free = 0;
  let total = 0;
  let nextSlot: GeneratedSlot | null = null;

  for (const court of courts) {
    const hour = hours.find(
      (row) => row.weekday === weekday && (!row.court_id || row.court_id === court.id)
    );
    if (!hour || hour.is_closed) continue;

    const reservations = [
      ...bookings
        .filter((row) => row.court_id === court.id)
        .map((row) => ({
          court_id: row.court_id as string,
          start_time: localTime(String(row.starts_at), minutes),
          end_time: localTime(String(row.ends_at), minutes),
          kind: 'booking' as const,
        })),
      ...holds
        .filter((row) => row.court_id === court.id)
        .map((row) => ({
          court_id: row.court_id as string,
          start_time: localTime(String(row.starts_at), minutes),
          end_time: localTime(String(row.ends_at), minutes),
          kind: 'hold' as const,
        })),
      ...closures
        .filter((row) => !row.court_id || row.court_id === court.id)
        .map((row) => ({
          court_id: (row.court_id as string | null) || court.id,
          start_time: localTime(String(row.starts_at), minutes),
          end_time: localTime(String(row.ends_at), minutes),
          kind: 'closure' as const,
        })),
    ];

    const slots = generateCourtSlots(
      {
        id: court.id,
        name: court.name,
        open_time: String(hour.open_time).slice(0, 5),
        close_time: String(hour.close_time).slice(0, 5),
        default_duration_minutes: court.default_duration_minutes,
        buffer_minutes: court.buffer_minutes,
        supported_sports: court.supported_sports || [],
      },
      { date, weekday, nowUtcMs: Date.now(), tzOffsetMinutes: minutes },
      reservations,
      (rulesRes.data as any[]) || [],
      (promosRes.data as any[]) || []
    );

    total += slots.length;
    free += countAvailableSlots(slots);
    const candidate = pickNextSlot(slots);
    if (candidate && (!nextSlot || candidate.start_time < nextSlot.start_time)) nextSlot = candidate;
  }

  return { ok: true, free, total, nextSlot };
}

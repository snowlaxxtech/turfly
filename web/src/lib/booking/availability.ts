import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { generateCourtSlots } from '@/lib/booking/slots';

const TZ_OFFSETS: Record<string, number> = { 'Asia/Kolkata': 330, UTC: 0 };

interface DayPayload {
  venue_id: string;
  timezone: string;
  courts: { id: string; name: string; supported_sports: string[]; default_duration_minutes: number; buffer_minutes: number }[];
  hours: { court_id: string | null; weekday: number; open_time: string; close_time: string; is_closed: boolean }[];
  special_hours: { court_id: string | null; open_time: string | null; close_time: string | null; is_closed: boolean }[];
  busy: { court_id: string; starts_at: string; ends_at: string; kind: 'booking' | 'hold' | 'closure' }[];
  price_rules: any[];
}

export type AvailabilityResult =
  | {
      ok: true;
      slots: ReturnType<typeof generateCourtSlots>;
      timezone: string;
      startingPricePaise: number;
    }
  | { ok: false; status: number; error: string };

/** Server-side availability from the single safe RPC. No PII leaves the DB. */
export async function getPublicDayAvailability(slug: string, courtId: string, date: string): Promise<AvailabilityResult> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, status: 400, error: 'Invalid date' };
  const supabase = await supabaseServerReadClient();
  const { data, error } = await supabase.rpc('public_venue_day', { p_slug: slug, p_date: date });
  if (error) {
    const notFound = (error.message || '').includes('venue_not_found');
    return { ok: false, status: notFound ? 404 : 500, error: notFound ? 'Venue not found' : 'Could not load availability' };
  }

  const [{ data: promoData }, { data: venuePrice }] = await Promise.all([
    supabase.rpc('venue_active_promotions', { p_slug: slug }),
    supabase.from('public_venues').select('starting_price_paise').eq('slug', slug).maybeSingle(),
  ]);
  const promotions = Array.isArray(promoData) ? promoData : [];
  const startingPricePaise = Number((venuePrice as { starting_price_paise?: number } | null)?.starting_price_paise || 0);

  const payload = (Array.isArray(data) ? data[0] : data) as DayPayload;
  const court = payload.courts.find((c) => c.id === courtId);
  if (!court) return { ok: false, status: 404, error: 'Court not found' };

  const special = payload.special_hours.find((h) => !h.court_id || h.court_id === courtId);
  if (special?.is_closed) {
    return { ok: true, slots: [], timezone: payload.timezone, startingPricePaise };
  }

  const hour = payload.hours.find((h) => !h.court_id || h.court_id === courtId);
  const open = (special?.open_time || hour?.open_time || '').slice(0, 5);
  const close = (special?.close_time || hour?.close_time || '').slice(0, 5);
  if (!open || !close || hour?.is_closed) {
    return { ok: true, slots: [], timezone: payload.timezone, startingPricePaise };
  }

  const tzOffset = TZ_OFFSETS[payload.timezone] ?? 330;
  const toLocal = (iso: string) => new Date(new Date(iso).getTime() + tzOffset * 60_000).toISOString().slice(11, 16);
  const busy = payload.busy.filter((b) => b.court_id === courtId).map((b) => ({
    court_id: b.court_id,
    start_time: toLocal(b.starts_at),
    end_time: toLocal(b.ends_at),
    kind: b.kind,
  }));

  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  const slots = generateCourtSlots(
    {
      id: court.id,
      name: court.name,
      open_time: open,
      close_time: close,
      default_duration_minutes: court.default_duration_minutes,
      buffer_minutes: court.buffer_minutes,
      supported_sports: court.supported_sports,
    },
    { date, weekday, nowUtcMs: Date.now(), tzOffsetMinutes: tzOffset, defaultPricePerHourPaise: startingPricePaise },
    busy,
    payload.price_rules as any,
    promotions as any
  );

  return { ok: true, slots, timezone: payload.timezone, startingPricePaise };
}

import { NextResponse } from 'next/server';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { generateCourtSlots } from '@/lib/booking/slots';

const MAX_BATCH_DAYS = 35;
const TZ_OFFSET_MIN = 330;

function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function addIsoDays(dateStr: string, offset: number): string {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

function istDateAndTime(iso: string): { date: string; time: string; ms: number } {
  const utcMs = new Date(iso).getTime();
  const ist = new Date(utcMs + TZ_OFFSET_MIN * 60_000).toISOString();
  return { date: ist.slice(0, 10), time: ist.slice(11, 16), ms: utcMs };
}

/**
 * Owner console availability endpoint. Requires membership in the venue (server-verified);
 * returns slots for all courts of the venue for 1 date or a batched date window (`days`),
 * including holds & closures.
 */
export async function GET(req: Request) {
  const supabase = await supabaseServerActionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });

  const url = new URL(req.url);
  const venueId = url.searchParams.get('venue_id');
  const date = url.searchParams.get('date');
  if (!venueId || !date || !isIsoDate(date)) {
    return NextResponse.json({ error: 'Missing or invalid venue_id or date' }, { status: 400 });
  }

  const rawDays = Number(url.searchParams.get('days') || '1');
  const days = Number.isFinite(rawDays)
    ? Math.max(1, Math.min(MAX_BATCH_DAYS, Math.trunc(rawDays)))
    : 1;

  const [memberRes, ownedRes] = await Promise.all([
    supabase.from('venue_members').select('id').eq('venue_id', venueId).eq('user_id', user.id).maybeSingle(),
    supabase.from('venues').select('id, timezone').eq('id', venueId).eq('owner_user_id', user.id).maybeSingle(),
  ]);
  const member = memberRes.data;
  const owned = ownedRes.data as { id: string; timezone?: string | null } | null;
  if (!member && !owned) return NextResponse.json({ error: 'Not a member of this venue' }, { status: 403 });

  let timezone = owned?.timezone || null;
  if (!owned) {
    const { data: v } = await supabase.from('venues').select('timezone').eq('id', venueId).maybeSingle();
    if (!v) return NextResponse.json({ error: 'Venue not found' }, { status: 404 });
    timezone = (v as { timezone?: string | null }).timezone || null;
  }

  return respond(supabase, venueId, date, days, timezone);
}

async function respond(supabase: any, venueId: string, startDate: string, days: number, timezone: string | null) {
  const endDate = addIsoDays(startDate, days - 1);
  const rangeStartIso = `${startDate}T00:00:00+05:30`;
  // Extend through 06:00 next morning so cross-midnight slots (00:00-05:59) map cleanly to their business day.
  const rangeEndIso = `${addIsoDays(endDate, 1)}T06:00:00+05:30`;
  const nowUtcMs = Date.now();

  const [courtsRes, hoursRes, bookingsRes, holdsRes, closuresRes, rulesRes, promosRes, depsRes] = await Promise.all([
    supabase.from('courts').select('*').eq('venue_id', venueId).eq('is_active', true).order('name'),
    supabase.from('operating_hours').select('weekday, court_id, open_time, close_time, is_closed').eq('venue_id', venueId),
    supabase
      .from('bookings')
      .select('court_id, starts_at, ends_at, status')
      .eq('venue_id', venueId)
      .gte('starts_at', rangeStartIso)
      .lte('starts_at', rangeEndIso)
      .neq('status', 'cancelled_by_customer')
      .neq('status', 'cancelled_by_venue'),
    supabase
      .from('booking_holds')
      .select('court_id, starts_at, ends_at')
      .eq('venue_id', venueId)
      .gt('hold_expires_at', new Date(nowUtcMs).toISOString())
      .gte('starts_at', rangeStartIso)
      .lte('starts_at', rangeEndIso),
    supabase
      .from('venue_closures')
      .select('court_id, starts_at, ends_at')
      .eq('venue_id', venueId)
      .lte('starts_at', rangeEndIso)
      .gte('ends_at', rangeStartIso),
    supabase.from('price_rules').select('*').eq('venue_id', venueId).eq('is_active', true),
    supabase.from('promotions').select('*').eq('venue_id', venueId).eq('is_active', true),
    supabase.from('court_dependencies').select('parent_court_id, child_court_id').eq('venue_id', venueId),
  ]);

  const courts = (courtsRes.data as any[]) || [];
  const hours = (hoursRes.data as any[]) || [];
  const rules = (rulesRes.data as any[]) || [];
  const promos = (promosRes.data as any[]) || [];
  const deps = (depsRes.data as Array<{ parent_court_id: string; child_court_id: string }> | null) || [];

  const conflictCourts = new Map<string, Set<string>>();
  for (const c of courts) {
    conflictCourts.set(c.id, new Set([c.id]));
  }
  for (const d of deps) {
    if (!conflictCourts.has(d.parent_court_id)) conflictCourts.set(d.parent_court_id, new Set([d.parent_court_id]));
    if (!conflictCourts.has(d.child_court_id)) conflictCourts.set(d.child_court_id, new Set([d.child_court_id]));
    conflictCourts.get(d.parent_court_id)!.add(d.child_court_id);
    conflictCourts.get(d.child_court_id)!.add(d.parent_court_id);
  }

  const rawEvents: Array<{ court_id: string; date: string; start_time: string; end_time: string; kind: 'booking' | 'hold' }> = [];
  for (const b of (bookingsRes.data as any[]) || []) {
    const s = istDateAndTime(b.starts_at);
    const e = istDateAndTime(b.ends_at);
    rawEvents.push({ court_id: b.court_id, date: s.date, start_time: s.time, end_time: e.time, kind: 'booking' });
  }
  for (const h of (holdsRes.data as any[]) || []) {
    const s = istDateAndTime(h.starts_at);
    const e = istDateAndTime(h.ends_at);
    rawEvents.push({ court_id: h.court_id, date: s.date, start_time: s.time, end_time: e.time, kind: 'hold' });
  }

  const closures = ((closuresRes.data as any[]) || []).map((c) => ({
    court_id: c.court_id as string | null,
    startMs: new Date(c.starts_at).getTime(),
    endMs: new Date(c.ends_at).getTime(),
  }));

  const byDate: Record<string, any[]> = {};
  for (let offset = 0; offset < days; offset += 1) {
    const dayStr = addIsoDays(startDate, offset);
    const nextDayStr = addIsoDays(dayStr, 1);
    const weekday = new Date(`${dayStr}T12:00:00Z`).getUTCDay();
    const dayStartMs = new Date(`${dayStr}T00:00:00+05:30`).getTime();
    const dayEndMs = new Date(`${dayStr}T23:59:59+05:30`).getTime();
    const dayClosures = closures
      .filter((c) => c.startMs <= dayEndMs && c.endMs >= dayStartMs)
      .map((c) => ({
        court_id: c.court_id,
        start_time: c.startMs <= dayStartMs ? '00:00' : istDateAndTime(new Date(c.startMs).toISOString()).time,
        end_time: c.endMs >= dayEndMs ? '23:59' : istDateAndTime(new Date(c.endMs).toISOString()).time,
        kind: 'closure' as const,
      }));

    const out: any[] = [];
    for (const court of courts) {
      const hour = hours.find((h) => h.weekday === weekday && (!h.court_id || h.court_id === court.id));
      if (!hour || hour.is_closed) continue;
      const openTime = String(hour.open_time).slice(0, 5);
      const closeTime = String(hour.close_time).slice(0, 5);
      const isCrossMidnight = closeTime <= openTime;
      const relatedSet = conflictCourts.get(court.id) || new Set([court.id]);
      const courtReservations = rawEvents
        .filter((ev) => {
          if (!relatedSet.has(ev.court_id)) return false;
          if (ev.date === dayStr) return !(isCrossMidnight && ev.start_time < openTime);
          if (isCrossMidnight && ev.date === nextDayStr && ev.start_time < openTime) return true;
          return false;
        })
        .map((ev) => ({
          court_id: court.id,
          start_time: ev.start_time,
          end_time: ev.end_time,
          kind: ev.kind,
        }));

      out.push(
        ...generateCourtSlots(
          {
            id: court.id,
            name: court.name,
            open_time: openTime,
            close_time: closeTime,
            default_duration_minutes: court.default_duration_minutes,
            buffer_minutes: court.buffer_minutes,
            supported_sports: court.supported_sports,
          },
          { date: dayStr, weekday, nowUtcMs, tzOffsetMinutes: TZ_OFFSET_MIN },
          [
            ...courtReservations,
            ...dayClosures
              .filter((c) => !c.court_id || relatedSet.has(c.court_id))
              .map((c) => ({ ...c, court_id: court.id })),
          ],
          rules,
          promos
        )
      );
    }
    byDate[dayStr] = out;
  }

  return NextResponse.json({
    slots: byDate[startDate] || [],
    ...(days > 1 ? { byDate } : {}),
    timezone: timezone || 'Asia/Kolkata',
  });
}

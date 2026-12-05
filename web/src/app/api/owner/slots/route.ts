import { NextResponse } from 'next/server';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { generateCourtSlots } from '@/lib/booking/slots';

/**
 * Owner console availability endpoint. Requires membership in the venue (server-verified);
 * returns slots for all courts of the venue for one date, including holds & closures.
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
  if (!venueId || !date) return NextResponse.json({ error: 'Missing venue_id or date' }, { status: 400 });

  const { data: member } = await supabase.from('venue_members').select('id').eq('venue_id', venueId).eq('user_id', user.id).maybeSingle();
  const { data: owned } = await supabase.from('venues').select('id, timezone').eq('id', venueId).eq('owner_user_id', user.id).maybeSingle();
  const venue = owned as any;
  if (!member && !venue) return NextResponse.json({ error: 'Not a member of this venue' }, { status: 403 });

  if (!venue) {
    const { data: v } = await supabase.from('venues').select('timezone').eq('id', venueId).maybeSingle();
    if (!v) return NextResponse.json({ error: 'Venue not found' }, { status: 404 });
    return respond(supabase, venueId, date, v.timezone);
  }
  return respond(supabase, venueId, date, venue.timezone);
}

async function respond(supabase: any, venueId: string, date: string, timezone: string) {
  const [courtsRes, hoursRes, bookingsRes, holdsRes, closuresRes, rulesRes, promosRes] = await Promise.all([
    supabase.from('courts').select('*').eq('venue_id', venueId).eq('is_active', true).order('name'),
    supabase.from('operating_hours').select('weekday, court_id, open_time, close_time, is_closed').eq('venue_id', venueId),
    supabase.from('bookings').select('court_id, starts_at, ends_at, status').eq('venue_id', venueId).gte('starts_at', `${date}T00:00:00+05:30`).lte('starts_at', `${date}T23:59:59+05:30`).neq('status', 'cancelled_by_customer').neq('status', 'cancelled_by_venue'),
    supabase.from('booking_holds').select('court_id, starts_at, ends_at').eq('venue_id', venueId).gt('hold_expires_at', new Date().toISOString()),
    supabase.from('venue_closures').select('court_id, starts_at, ends_at').eq('venue_id', venueId),
    supabase.from('price_rules').select('*').eq('venue_id', venueId).eq('is_active', true),
    supabase.from('promotions').select('*').eq('venue_id', venueId).eq('is_active', true),
  ]);

  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  const tzOffset = 330;
  const loc = (iso: string) => new Date(new Date(iso).getTime() + tzOffset * 60_000).toISOString().slice(11, 16);

  const reservations = [
    ...(bookingsRes.data as any[]).map((b) => ({ court_id: b.court_id, start_time: loc(b.starts_at), end_time: loc(b.ends_at), kind: 'booking' as const })),
    ...(holdsRes.data as any[]).map((h) => ({ court_id: h.court_id, start_time: loc(h.starts_at), end_time: loc(h.ends_at), kind: 'hold' as const })),
  ];
  const closures = (closuresRes.data as any[]).map((c) => ({ court_id: c.court_id, start_time: loc(c.starts_at), end_time: loc(c.ends_at) }));

  const out: any[] = [];
  for (const court of (courtsRes.data as any[]) || []) {
    const hour = ((hoursRes.data as any[]) || []).find((h) => h.weekday === weekday && (!h.court_id || h.court_id === court.id));
    if (!hour || hour.is_closed) continue;
    out.push(
      ...generateCourtSlots(
        {
          id: court.id,
          name: court.name,
          open_time: String(hour.open_time).slice(0, 5),
          close_time: String(hour.close_time).slice(0, 5),
          default_duration_minutes: court.default_duration_minutes,
          buffer_minutes: court.buffer_minutes,
          supported_sports: court.supported_sports,
        },
        { date, weekday, nowUtcMs: Date.now(), tzOffsetMinutes: tzOffset },
        [
          ...reservations.filter((r) => r.court_id === court.id),
          ...closures.filter((c) => !c.court_id || c.court_id === court.id).map((c) => ({ ...c, kind: 'closure' as const })),
        ],
        (rulesRes.data as any[]) || [],
        (promosRes.data as any[]) || []
      )
    );
  }
  return NextResponse.json({ slots: out, timezone: timezone || 'Asia/Kolkata' });
}

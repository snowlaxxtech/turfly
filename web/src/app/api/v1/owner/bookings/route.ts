import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';
import {
  logServerFailure,
  publicErrorResponse,
  sanitizePublicErrorCode,
  zodIssues,
} from '@/lib/security/public-error';

const query = z.object({
  venue_id: z.string().uuid().optional(),
  resource_id: z.string().uuid().optional(),
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  status: z.string().max(30).optional(),
  cursor: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export async function GET(req: Request) {
  const limited = await rateLimitAsync(clientKey(req, 'v1_owner_bookings'), 60, 60_000);
  if (!limited.ok) {
    return publicErrorResponse(req, {
      code: 'rate_limited',
      status: 429,
      headers: retryAfterHeaders(limited),
    });
  }

  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return publicErrorResponse(req, { code: 'unauthorized', status: 401 });

  const parsed = query.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) {
    return publicErrorResponse(req, {
      code: 'invalid_query',
      status: 400,
      issues: zodIssues(parsed.error),
    });
  }
  const f = parsed.data;

  // Defense-in-depth: validate venue_members on the server alongside RLS.
  const { data: memberships, error: memErr } = await supabase
    .from('venue_members')
    .select('venue_id')
    .eq('user_id', auth.user.id);
  if (memErr) {
    logServerFailure(req, 'v1_owner_bookings_membership_failed', { code: memErr.code });
    return publicErrorResponse(req, { code: 'service_unavailable', status: 503 });
  }
  const allowedVenueIds = ((memberships as { venue_id: string }[] | null) || []).map((m) => m.venue_id);
  if (f.venue_id && !allowedVenueIds.includes(f.venue_id)) {
    return publicErrorResponse(req, { code: 'forbidden', status: 403 });
  }
  if (allowedVenueIds.length === 0) {
    return NextResponse.json({ data: [], error: null, meta: { count: 0 } });
  }

  let q = supabase
    .from('bookings')
    .select('id, public_code, venue_id, court_id, sport_slug, starts_at, ends_at, status, payment_status, payment_method, booking_source, total_amount_paise, customer_name, customer_phone, created_at')
    .in('venue_id', f.venue_id ? [f.venue_id] : allowedVenueIds)
    .order('starts_at', { ascending: false })
    .limit(f.limit);
  if (f.resource_id) q = q.eq('court_id', f.resource_id);
  if (f.status) q = q.eq('status', f.status as any);
  if (f.start_date) q = q.gte('starts_at', `${f.start_date}T00:00:00+05:30`);
  if (f.end_date) q = q.lte('starts_at', `${f.end_date}T23:59:59+05:30`);
  if (f.cursor) q = q.lt('created_at', f.cursor);

  const { data, error } = await q;
  if (error) {
    logServerFailure(req, 'v1_owner_bookings_failed', { code: error.code });
    return publicErrorResponse(req, { code: 'service_unavailable', status: 503 });
  }
  return NextResponse.json({ data, error: null, meta: { count: data?.length ?? 0 } });
}

const manualSchema = z.object({
  venue_id: z.string().uuid(),
  court_id: z.string().uuid(),
  sport_slug: z.string().min(1).max(40),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start_time: z.string().regex(/^\d{2}:\d{2}$/),
  duration_minutes: z.number().int().min(15).max(300),
  customer_name: z.string().min(2).max(120),
  customer_phone: z.string().min(10).max(15),
  notes: z.string().max(300).optional(),
  source: z.enum(['manual_phone', 'manual_walk_in', 'whatsapp']).default('manual_phone'),
});

export async function POST(req: Request) {
  const limited = await rateLimitAsync(clientKey(req, 'v1_owner_booking_create'), 30, 60_000);
  if (!limited.ok) {
    return publicErrorResponse(req, {
      code: 'rate_limited',
      status: 429,
      headers: retryAfterHeaders(limited),
    });
  }

  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return publicErrorResponse(req, { code: 'unauthorized', status: 401 });

  const parsed = manualSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return publicErrorResponse(req, {
      code: 'invalid_body',
      status: 400,
      issues: zodIssues(parsed.error),
    });
  }

  const { data, error } = await supabase.rpc('create_manual_booking', {
    p_venue_id: parsed.data.venue_id,
    p_court_id: parsed.data.court_id,
    p_sport_slug: parsed.data.sport_slug,
    p_date: parsed.data.date,
    p_start_time: parsed.data.start_time,
    p_duration_minutes: parsed.data.duration_minutes,
    p_customer_name: parsed.data.customer_name,
    p_customer_phone: parsed.data.customer_phone.replace(/\D/g, ''),
    p_notes: parsed.data.notes || null,
    p_source: parsed.data.source,
  });
  if (error) {
    const code = sanitizePublicErrorCode(error.message);
    if (code === 'request_failed') logServerFailure(req, 'v1_owner_booking_create_failed', { code: error.code });
    return publicErrorResponse(req, { code, status: code === 'request_failed' ? 500 : 409 });
  }
  return NextResponse.json({ data, error: null }, { status: 201 });
}

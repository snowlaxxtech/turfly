import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const rainPauseSchema = z.object({
  court_id: z.string().uuid().optional().nullable(),
  window_start: z.string().datetime({ offset: true }),
  window_end: z.string().datetime({ offset: true }),
  reason: z.string().trim().min(3).max(200).default('Heavy rain pause'),
  validity_days: z.coerce.number().int().min(3).max(90).default(14),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ venueId: string }> }
) {
  const { venueId } = await context.params;
  if (!UUID_RE.test(venueId)) {
    return NextResponse.json({ error: 'Invalid venue ID.' }, { status: 400 });
  }

  const limit = await rateLimitAsync(clientKey(request, 'rain_pause'), 10, 60_000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'Too many requests. Try again shortly.' },
      { status: 429, headers: retryAfterHeaders(limit) }
    );
  }

  const supabase = await supabaseServerActionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = rainPauseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Provide a valid rain pause window.' }, { status: 400 });
  }

  if (Date.parse(parsed.data.window_end) <= Date.parse(parsed.data.window_start)) {
    return NextResponse.json({ error: 'Rain window end must be after start.' }, { status: 400 });
  }

  // Defense-in-depth membership + permission check before calling RPC.
  const [{ data: member }, { data: canManage }] = await Promise.all([
    supabase
      .from('venue_members')
      .select('role')
      .eq('venue_id', venueId)
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase.rpc('has_venue_permission', {
      p_venue_id: venueId,
      p_permission: 'manage_bookings',
    }),
  ]);

  if (!member || canManage !== true) {
    return NextResponse.json(
      { error: 'You do not have permission to trigger a rain pause for this venue.' },
      { status: 403 }
    );
  }

  const { data, error } = await supabase.rpc('trigger_rain_pause', {
    p_venue_id: venueId,
    p_court_id: parsed.data.court_id || null,
    p_window_start: parsed.data.window_start,
    p_window_end: parsed.data.window_end,
    p_reason: parsed.data.reason,
    p_validity_days: parsed.data.validity_days,
  });

  if (error) {
    const msg = error.message || '';
    if (msg.toLowerCase().includes('could not find the function') || msg.toLowerCase().includes('schema cache')) {
      return NextResponse.json(
        { error: 'Apply the latest database migration (trigger_rain_pause) to enable rain credits.' },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: 'Could not issue rain credits right now. Please try again.' },
      { status: 400 }
    );
  }

  return NextResponse.json({ ok: true, result: data });
}

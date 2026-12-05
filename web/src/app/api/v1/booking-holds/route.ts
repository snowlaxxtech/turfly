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

const schema = z.object({
  slug: z.string().min(1).max(80),
  court_id: z.string().uuid(),
  sport_slug: z.string().min(1).max(40),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start_time: z.string().regex(/^\d{2}:\d{2}$/),
  duration_minutes: z.number().int().min(15).max(300),
});

export async function POST(req: Request) {
  const limited = await rateLimitAsync(clientKey(req, 'holds'), 20, 60_000);
  if (!limited.ok) {
    return publicErrorResponse(req, {
      code: 'rate_limited',
      status: 429,
      headers: retryAfterHeaders(limited),
    });
  }

  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return publicErrorResponse(req, {
      code: 'invalid_body',
      status: 400,
      issues: zodIssues(parsed.error),
    });
  }

  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return publicErrorResponse(req, { code: 'unauthorized', status: 401 });
  }
  const { data, error } = await supabase.rpc('create_booking_hold', {
    p_slug: parsed.data.slug,
    p_court_id: parsed.data.court_id,
    p_sport_slug: parsed.data.sport_slug,
    p_date: parsed.data.date,
    p_start_time: parsed.data.start_time,
    p_duration_minutes: parsed.data.duration_minutes,
  });
  if (error) {
    const code = sanitizePublicErrorCode(error.message);
    if (code === 'request_failed') logServerFailure(req, 'v1_booking_hold_failed', { code: error.code });
    return publicErrorResponse(req, { code, status: code === 'request_failed' ? 500 : 409 });
  }

  const hold = Array.isArray(data) ? data[0] : data;
  return NextResponse.json({ data: hold, error: null }, { status: 201 });
}

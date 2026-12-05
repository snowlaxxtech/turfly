import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';
import {
  logServerFailure,
  publicErrorResponse,
  zodIssues,
} from '@/lib/security/public-error';

const query = z.object({
  cursor: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export async function GET(req: Request) {
  const limited = await rateLimitAsync(clientKey(req, 'v1_customer_bookings'), 60, 60_000);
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

  let q = supabase
    .from('bookings')
    .select('id, public_code, venue_id, court_id, sport_slug, starts_at, ends_at, status, payment_status, payment_method, total_amount_paise, created_at')
    .eq('user_id', auth.user.id)
    .order('created_at', { ascending: false })
    .limit(parsed.data.limit);
  if (parsed.data.cursor) q = q.lt('created_at', parsed.data.cursor);

  const { data, error } = await q;
  if (error) {
    logServerFailure(req, 'v1_customer_bookings_failed', { code: error.code });
    return publicErrorResponse(req, { code: 'service_unavailable', status: 503 });
  }
  const last = data?.[data.length - 1];
  return NextResponse.json({ data, error: null, meta: { next_cursor: data?.length === parsed.data.limit ? last?.created_at ?? null : null } });
}

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';
import {
  logServerFailure,
  publicErrorResponse,
  sanitizePublicErrorCode,
  zodIssues,
} from '@/lib/security/public-error';
import { supabaseServerActionClient } from '@/lib/supabase/clients';

export const dynamic = 'force-dynamic';

const schema = z.object({
  hold_id: z.string().uuid(),
});

/**
 * Grants a single optional +2 minute hold extension only when no competing
 * checkout is waiting on the same court or a combined parent/child pitch.
 */
export async function POST(req: Request) {
  const limited = await rateLimitAsync(clientKey(req, 'hold_extend'), 10, 60_000);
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

  const { data, error } = await supabase.rpc('extend_booking_hold', {
    p_hold_id: parsed.data.hold_id,
  });
  if (error) {
    const code = sanitizePublicErrorCode(error.message);
    if (code === 'request_failed') {
      logServerFailure(req, 'v1_booking_hold_extend_failed', { code: error.code });
    }
    return publicErrorResponse(req, { code, status: code === 'request_failed' ? 500 : 409 });
  }

  return NextResponse.json({ data, error: null }, { status: 200 });
}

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
  venue_id: z.string().uuid(),
  court_id: z.string().uuid().optional(),
  starts_at: z.string().datetime(),
  ends_at: z.string().datetime(),
  reason: z.string().max(200).default('maintenance'),
});

export async function POST(req: Request) {
  const limited = await rateLimitAsync(clientKey(req, 'v1_owner_availability_blocks'), 30, 60_000);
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

  const parsed = schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return publicErrorResponse(req, {
      code: 'invalid_body',
      status: 400,
      issues: zodIssues(parsed.error),
    });
  }
  if (new Date(parsed.data.ends_at) <= new Date(parsed.data.starts_at)) {
    return publicErrorResponse(req, { code: 'invalid_request', status: 400 });
  }

  const { data, error } = await supabase.rpc('create_closure', {
    p_venue_id: parsed.data.venue_id,
    p_court_id: parsed.data.court_id || null,
    p_starts_at: parsed.data.starts_at,
    p_ends_at: parsed.data.ends_at,
    p_reason: parsed.data.reason,
  });
  if (error) {
    const code = sanitizePublicErrorCode(error.message);
    if (code === 'request_failed') logServerFailure(req, 'v1_owner_availability_block_failed', { code: error.code });
    return publicErrorResponse(req, { code, status: code === 'request_failed' ? 500 : 409 });
  }
  return NextResponse.json({ data: { id: data }, error: null }, { status: 201 });
}

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';
import {
  logServerFailure,
  publicErrorResponse,
  sanitizePublicErrorCode,
} from '@/lib/security/public-error';

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const limited = await rateLimitAsync(clientKey(req, 'v1_customer_cancel'), 20, 60_000);
  if (!limited.ok) {
    return publicErrorResponse(req, {
      code: 'rate_limited',
      status: 429,
      headers: retryAfterHeaders(limited),
    });
  }

  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) {
    return publicErrorResponse(req, { code: 'invalid_request', status: 400 });
  }
  const body = await req.json().catch(() => ({}));
  const reason = z.string().max(300).optional().safeParse(body?.reason);
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return publicErrorResponse(req, { code: 'unauthorized', status: 401 });

  const { data, error } = await supabase.rpc('cancel_own_booking', {
    p_booking_id: id,
    p_reason: reason.success ? reason.data || 'customer cancelled' : 'customer cancelled',
  });
  if (error) {
    const code = sanitizePublicErrorCode(error.message);
    if (code === 'request_failed') logServerFailure(req, 'v1_customer_cancel_failed', { code: error.code });
    return publicErrorResponse(req, { code, status: code === 'request_failed' ? 500 : 409 });
  }
  return NextResponse.json({ data, error: null });
}

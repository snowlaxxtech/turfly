import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';
import {
  logServerFailure,
  publicErrorResponse,
  zodIssues,
} from '@/lib/security/public-error';

const patchSchema = z.object({
  name: z.string().min(3).max(120).optional(),
  tagline: z.string().max(200).nullable().optional(),
  about: z.string().max(3000).nullable().optional(),
  locality: z.string().min(2).max(80).optional(),
  city: z.string().min(2).max(80).optional(),
  state: z.string().min(2).max(80).optional(),
  address: z.string().min(6).max(300).optional(),
  google_maps_url: z.string().url().nullable().optional(),
  public_phone: z.string().regex(/^\+91\d{10}$/).optional(),
  public_email: z.string().email().nullable().optional(),
  cancellation_hours: z.number().int().min(0).max(72).optional(),
  refund_percentage: z.number().int().min(0).max(100).optional(),
});

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const limited = await rateLimitAsync(clientKey(req, 'v1_owner_venue_update'), 30, 60_000);
  if (!limited.ok) {
    return publicErrorResponse(req, {
      code: 'rate_limited',
      status: 429,
      headers: retryAfterHeaders(limited),
    });
  }

  const { id } = await ctx.params;
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return publicErrorResponse(req, { code: 'unauthorized', status: 401 });

  const parsed = patchSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return publicErrorResponse(req, {
      code: 'invalid_body',
      status: 400,
      issues: zodIssues(parsed.error),
    });
  }

  const { data, error } = await supabase
    .from('venues')
    .update({ ...parsed.data, updated_at: new Date().toISOString() } as never)
    .eq('id', id)
    .select('id, name, slug, status, updated_at')
    .maybeSingle();
  if (error) {
    logServerFailure(req, 'v1_owner_venue_update_failed', { code: error.code });
    return publicErrorResponse(req, { code: 'invalid_request', status: 400 });
  }
  if (!data) return publicErrorResponse(req, { code: 'not_found', status: 404 });
  return NextResponse.json({ data, error: null });
}

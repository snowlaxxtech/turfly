import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';
import {
  logServerFailure,
  publicErrorResponse,
  zodIssues,
} from '@/lib/security/public-error';

export async function GET(req: Request) {
  const limited = await rateLimitAsync(clientKey(req, 'v1_owner_venues'), 60, 60_000);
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

  const { data: memberships } = await supabase.from('venue_members').select('venue_id, role').eq('user_id', auth.user.id);
  const ids = ((memberships as any[]) || []).map((m) => m.venue_id);
  const { data, error } = ids.length
    ? await supabase.from('venues').select('id, name, slug, status, city, locality, cover_image, starting_price_paise').in('id', ids).order('name')
    : { data: [], error: null };
  if (error) {
    logServerFailure(req, 'v1_owner_venues_failed', { code: error.code });
    return publicErrorResponse(req, { code: 'service_unavailable', status: 503 });
  }
  return NextResponse.json({ data, error: null });
}

const createSchema = z.object({
  name: z.string().min(3).max(120),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).min(3).max(60),
  locality: z.string().min(2).max(80),
  city: z.string().min(2).max(80),
  state: z.string().min(2).max(80),
  address: z.string().min(6).max(300),
  public_phone: z.string().regex(/^\+91\d{10}$/),
  sports: z.array(z.string().min(1).max(40)).min(1),
});

export async function POST(req: Request) {
  const limited = await rateLimitAsync(clientKey(req, 'v1_owner_venue_create'), 10, 60_000);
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

  const parsed = createSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return publicErrorResponse(req, {
      code: 'invalid_body',
      status: 400,
      issues: zodIssues(parsed.error),
    });
  }

  const venueId = randomUUID();
  const { error } = await supabase
    .from('venues')
    .insert({
      ...parsed.data,
      id: venueId,
      owner_user_id: auth.user.id,
      status: 'draft',
      verified: false,
      featured: false,
      starting_price_paise: 80000,
    } as never);
  if (error) {
    const conflict = error.code === '23505';
    return publicErrorResponse(req, {
      code: conflict ? 'conflict' : 'invalid_request',
      status: conflict ? 409 : 400,
    });
  }
  await supabase.from('venue_members').insert({ venue_id: venueId, user_id: auth.user.id, role: 'owner' } as never);
  return NextResponse.json(
    { data: { id: venueId, name: parsed.data.name, slug: parsed.data.slug, status: 'draft' }, error: null },
    { status: 201 }
  );
}

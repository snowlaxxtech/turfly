import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';
import { verifyVenueDomainForManager } from '@/lib/venue-domain/verify';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  domain_id: z.string().uuid(),
});

export async function POST(request: Request) {
  const limited = await rateLimitAsync(clientKey(request, 'venue_domain_verify'), 10, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { ok: false, status: 'pending', detail: 'Too many checks. Wait a minute and try again.' },
      { status: 429, headers: retryAfterHeaders(limited) },
    );
  }

  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) {
    return NextResponse.json(
      { ok: false, status: 'pending', detail: 'Sign in again to continue.' },
      { status: 401 },
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, status: 'pending', detail: 'Invalid request.' },
      { status: 400 },
    );
  }

  const parsed = bodySchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, status: 'pending', detail: 'Invalid domain.' },
      { status: 400 },
    );
  }

  const result = await verifyVenueDomainForManager(supabase, parsed.data.domain_id);
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}

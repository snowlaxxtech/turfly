import { NextResponse } from 'next/server';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';
import { publicErrorResponse } from '@/lib/security/public-error';

export const dynamic = 'force-dynamic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Releases an active slot hold owned by the authenticated player so navigating
 * back to pick another slot frees inventory immediately.
 */
export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const limited = await rateLimitAsync(clientKey(req, 'hold_release'), 30, 60_000);
  if (!limited.ok) {
    return publicErrorResponse(req, {
      code: 'rate_limited',
      status: 429,
      headers: retryAfterHeaders(limited),
    });
  }

  const { id } = await context.params;
  if (!id || !UUID_RE.test(id)) {
    return publicErrorResponse(req, { code: 'invalid_request', status: 400 });
  }

  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return publicErrorResponse(req, { code: 'unauthorized', status: 401 });
  }

  const { data, error } = await supabase.rpc('release_booking_hold', { p_hold_id: id });
  if (error) {
    // Fallback if migration has not yet added release_booking_hold: scoped delete via RLS.
    await supabase
      .from('booking_holds')
      .delete()
      .eq('id', id)
      .eq('created_by', auth.user.id);
    return NextResponse.json({ data: { released: true }, error: null }, { status: 200 });
  }

  return NextResponse.json({ data: { released: Boolean(data) }, error: null }, { status: 200 });
}

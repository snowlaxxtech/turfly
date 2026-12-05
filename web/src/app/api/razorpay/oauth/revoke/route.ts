import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { revokeSubMerchantToken, RazorpayPartnerError } from '@/lib/payments/razorpay-partner';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const bodySchema = z.object({
  venueId: z.string().uuid(),
});

export async function POST(request: Request) {
  const limited = await rateLimitAsync(clientKey(request, 'rzp-oauth-revoke'), 10, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429, headers: retryAfterHeaders(limited) });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Valid venueId is required.' }, { status: 400 });
  }

  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data: member } = await supabase
    .from('venue_members')
    .select('role')
    .eq('venue_id', parsed.data.venueId)
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (!member || member.role !== 'owner') {
    return NextResponse.json({ error: 'Only the venue owner can disconnect Razorpay.' }, { status: 403 });
  }

  try {
    await revokeSubMerchantToken(parsed.data.venueId);
    return NextResponse.json({ ok: true, status: 'revoked' });
  } catch (err) {
    if (err instanceof RazorpayPartnerError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Could not revoke Razorpay connection.' }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';
import {
  getAggregatorAccountSummary,
  RazorpayAggregatorError,
  syncAggregatorAccountStatus,
} from '@/lib/payments/razorpay-aggregator';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const uuidSchema = z.string().uuid();

export async function GET(request: Request) {
  const limited = await rateLimitAsync(clientKey(request, 'rzp-agg-status'), 30, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many requests.' },
      { status: 429, headers: retryAfterHeaders(limited) }
    );
  }

  const url = new URL(request.url);
  const parsedVenue = uuidSchema.safeParse(url.searchParams.get('venue_id') || '');
  if (!parsedVenue.success) {
    return NextResponse.json({ error: 'Valid venue_id is required.' }, { status: 400 });
  }
  const venueId = parsedVenue.data;
  const shouldSync = url.searchParams.get('sync') === '1';

  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const { data: member } = await supabase
    .from('venue_members')
    .select('role')
    .eq('venue_id', venueId)
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (!member) {
    return NextResponse.json({ error: 'Venue access required.' }, { status: 403 });
  }

  try {
    const account = shouldSync
      ? await syncAggregatorAccountStatus(venueId)
      : await getAggregatorAccountSummary(venueId);
    return NextResponse.json({ ok: true, account });
  } catch (err) {
    if (err instanceof RazorpayAggregatorError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Could not check Razorpay onboarding status.' }, { status: 500 });
  }
}

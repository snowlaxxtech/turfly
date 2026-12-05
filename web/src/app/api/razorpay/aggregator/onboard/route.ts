import { NextResponse } from 'next/server';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';
import {
  aggregatorOnboardSchema,
  onboardTurfOwnerToRazorpay,
  RazorpayAggregatorError,
} from '@/lib/payments/razorpay-aggregator';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request: Request) {
  const limited = await rateLimitAsync(clientKey(request, 'rzp-agg-onboard'), 10, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many onboarding attempts. Try again shortly.' },
      { status: 429, headers: retryAfterHeaders(limited) }
    );
  }

  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const raw = await request.json().catch(() => null);
  const parsed = aggregatorOnboardSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Check your bank and KYC details.' },
      { status: 400 }
    );
  }

  // Revalidate venue ownership server-side before creating a linked settlement account.
  const { data: member } = await supabase
    .from('venue_members')
    .select('role')
    .eq('venue_id', parsed.data.venueId)
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (!member || member.role !== 'owner') {
    return NextResponse.json({ error: 'Only the venue owner can onboard payout accounts.' }, { status: 403 });
  }

  try {
    const summary = await onboardTurfOwnerToRazorpay(parsed.data, auth.user.id);
    return NextResponse.json({ ok: true, account: summary });
  } catch (err) {
    if (err instanceof RazorpayAggregatorError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: 'Could not complete Razorpay onboarding. Try again.' }, { status: 500 });
  }
}

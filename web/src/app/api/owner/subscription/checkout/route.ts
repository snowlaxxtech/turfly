import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';
import {
  createPlatformSubscriptionOrder,
  getPlatformSubscriptionRazorpayConfig,
  PlatformSubscriptionError,
  resolveSubscriptionAmountPaise,
} from '@/lib/payments/platform-subscription';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const bodySchema = z.object({
  venueId: z.string().uuid(),
  billingCycle: z.enum(['monthly', 'annual']).default('monthly'),
  planCode: z.enum(['starter', 'growth']).default('growth'),
});

/**
 * Creates a server-priced Razorpay order on BookTurfly's platform merchant
 * account so venue owners can pay their monthly or annual subscription directly.
 */
export async function POST(request: Request) {
  const limited = await rateLimitAsync(clientKey(request, 'sub-checkout'), 20, 60_000);
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many requests. Try again shortly.' },
      { status: 429, headers: retryAfterHeaders(limited) }
    );
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Select a valid venue and billing cycle.' }, { status: 400 });
  }

  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.json({ error: 'Please sign in as the venue owner first.' }, { status: 401 });
  }

  const { venueId, billingCycle, planCode } = parsed.data;
  const { data: member } = await supabase
    .from('venue_members')
    .select('role')
    .eq('venue_id', venueId)
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (!member || member.role !== 'owner') {
    return NextResponse.json(
      { error: 'Only the venue owner can activate or renew a subscription.' },
      { status: 403 }
    );
  }

  const cfg = getPlatformSubscriptionRazorpayConfig();
  if (!cfg.configured) {
    return NextResponse.json(
      {
        error:
          'Online subscription checkout is awaiting platform Razorpay API keys (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET). Use the plan request form below or contact BookTurfly support.',
        code: 'subscription_checkout_not_configured',
      },
      { status: 501 }
    );
  }

  if (!isServiceRoleConfigured()) {
    return NextResponse.json({ error: 'Server database configuration incomplete.' }, { status: 501 });
  }

  const admin = supabaseAdminClient();
  const [{ data: venueRow }, { data: planRow }, { data: profileRow }] = await Promise.all([
    admin.from('venues').select('id, name, status').eq('id', venueId).maybeSingle(),
    admin
      .from('subscription_plans')
      .select('code, name, monthly_price_paise, annual_price_paise')
      .eq('code', planCode)
      .maybeSingle(),
    admin.from('profiles').select('full_name, phone').eq('id', auth.user.id).maybeSingle(),
  ]);

  if (!venueRow) {
    return NextResponse.json({ error: 'Venue not found.' }, { status: 404 });
  }

  const venueName = String((venueRow as { name?: string }).name || 'BookTurfly Venue');
  const amountPaise = resolveSubscriptionAmountPaise(
    billingCycle,
    planRow as { monthly_price_paise?: number | null; annual_price_paise?: number | null } | null
  );

  try {
    const order = await createPlatformSubscriptionOrder({
      venueId,
      venueName,
      userId: auth.user.id,
      billingCycle,
      planCode,
      amountPaise,
    });

    return NextResponse.json(
      {
        ok: true,
        order_id: order.orderId,
        key_id: order.keyId,
        amount_paise: order.amountPaise,
        currency: order.currency,
        billing_cycle: billingCycle,
        plan_code: planCode,
        venue_name: venueName,
        is_test_mode: order.isTestMode,
        prefill: {
          name: (profileRow as { full_name?: string | null } | null)?.full_name || '',
          email: auth.user.email || '',
          contact: (profileRow as { phone?: string | null } | null)?.phone || '',
        },
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof PlatformSubscriptionError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json(
      { error: 'Could not start Razorpay subscription checkout.' },
      { status: 500 }
    );
  }
}

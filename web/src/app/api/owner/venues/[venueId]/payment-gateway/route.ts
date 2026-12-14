import { NextResponse } from 'next/server';
import { z } from 'zod';
import { resolveAppUrl } from '@/lib/app-url';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import {
  decryptMerchantSecret,
  encryptMerchantSecret,
} from '@/lib/payments/merchant-gateways/crypto';
import { testPhonePeCredentials } from '@/lib/payments/merchant-gateways/phonepe';
import { testPaytmCredentials } from '@/lib/payments/merchant-gateways/paytm';
import { getVenueGatewaySummary } from '@/lib/payments/merchant-gateways/router';
import {
  isDirectMerchantPgEnabled,
  isDirectMerchantProviderEnabled,
} from '@/lib/payments/merchant-gateways/types';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const saveSchema = z.object({
  provider: z.enum(['PHONEPE', 'PAYTM', 'RAZORPAY']),
  merchantId: z.string().trim().max(120).optional(),
  secretKey: z.string().trim().max(256).optional(),
  saltIndex: z.string().trim().regex(/^\d{1,4}$/).default('1'),
  environment: z.enum(['production', 'sandbox']).default('production'),
  verifyNow: z.boolean().default(true),
});

async function requireVenueOwner(venueId: string) {
  if (!UUID_RE.test(venueId)) {
    return { ok: false as const, response: NextResponse.json({ error: 'Invalid venue ID.' }, { status: 400 }) };
  }
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return { ok: false as const, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  }
  const { data: member } = await supabase
    .from('venue_members')
    .select('role')
    .eq('venue_id', venueId)
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (!member || member.role !== 'owner') {
    return {
      ok: false as const,
      response: NextResponse.json({ error: 'Only the venue owner can manage payment gateway credentials.' }, { status: 403 }),
    };
  }
  return { ok: true as const, userId: auth.user.id };
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ venueId: string }> }
) {
  const { venueId } = await context.params;
  const auth = await requireVenueOwner(venueId);
  if (!auth.ok) return auth.response;

  const summary = await getVenueGatewaySummary(venueId);
  return NextResponse.json({
    summary,
    directPgEnabled: isDirectMerchantPgEnabled(),
    phonepeEnabled: isDirectMerchantProviderEnabled('PHONEPE'),
    paytmEnabled: isDirectMerchantProviderEnabled('PAYTM'),
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ venueId: string }> }
) {
  const limited = await rateLimitAsync(clientKey(request, 'owner-pg-config'), 15, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429, headers: retryAfterHeaders(limited) });
  }

  const { venueId } = await context.params;
  const auth = await requireVenueOwner(venueId);
  if (!auth.ok) return auth.response;

  if (!isServiceRoleConfigured()) {
    return NextResponse.json({ error: 'Server database configuration incomplete.' }, { status: 501 });
  }

  const parsed = saveSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Please check your provider fields and try again.' }, { status: 400 });
  }

  const { provider, saltIndex, environment, verifyNow } = parsed.data;
  const admin = supabaseAdminClient();
  const now = new Date().toISOString();

  // Selecting Razorpay keeps Razorpay primary active
  if (provider === 'RAZORPAY') {
    await admin
      .from('venues')
      .update({ payment_provider: 'RAZORPAY', updated_at: now })
      .eq('id', venueId);

    const summary = await getVenueGatewaySummary(venueId);
    return NextResponse.json({
      ok: true,
      verified: true,
      message: 'Razorpay is active as your primary online payment gateway (0% BookTurfly commission; negotiated 0.8% + GST Razorpay partner rate (vs 2.0% + GST published standard)).',
      summary,
    });
  }

  if (!isDirectMerchantProviderEnabled(provider)) {
    const summary = await getVenueGatewaySummary(venueId);
    return NextResponse.json(
      {
        ok: false,
        code: 'provider_disabled',
        error:
          provider === 'PAYTM'
            ? 'Paytm for Business direct setup is currently disabled. Use PhonePe Business (pilot 2 months free), Razorpay, or Pay at Venue.'
            : 'PhonePe Business direct setup is disabled in this environment. Use Razorpay or Pay at Venue.',
        summary,
      },
      { status: 503 }
    );
  }

  // Load any previously saved credentials so owner can re-test without retyping the secret
  const { data: existingRow } = await admin
    .from('venue_pg_credentials')
    .select('provider, merchant_id, secret_key_encrypted')
    .eq('venue_id', venueId)
    .maybeSingle();

  const existing = existingRow as {
    provider?: string;
    merchant_id?: string;
    secret_key_encrypted?: string;
  } | null;

  const merchantId =
    parsed.data.merchantId || (existing?.provider === provider ? existing.merchant_id || '' : '');
  let secretKey = parsed.data.secretKey || '';

  if (!secretKey && existing?.provider === provider && existing.secret_key_encrypted) {
    try {
      secretKey = decryptMerchantSecret(existing.secret_key_encrypted);
    } catch {
      secretKey = '';
    }
  }

  if (!merchantId || merchantId.length < 3) {
    return NextResponse.json(
      { error: provider === 'PHONEPE' ? 'Enter your PhonePe Merchant ID.' : 'Enter your Paytm Production MID.' },
      { status: 400 }
    );
  }
  if (!secretKey || secretKey.length < 8) {
    return NextResponse.json(
      { error: provider === 'PHONEPE' ? 'Enter your PhonePe Salt Key.' : 'Enter your Paytm Merchant Key.' },
      { status: 400 }
    );
  }
  if (provider === 'PAYTM' && ![16, 24, 32].includes(Buffer.byteLength(secretKey, 'utf8'))) {
    return NextResponse.json(
      { error: 'Paytm Merchant Key must be 16, 24, or 32 characters long.' },
      { status: 400 }
    );
  }

  let encryptedSecret: string;
  try {
    encryptedSecret = encryptMerchantSecret(secretKey);
  } catch {
    return NextResponse.json(
      { error: 'Encryption key is not configured on the server (set PAYMENT_ENCRYPTION_KEY or RAZORPAY_TOKEN_ENCRYPTION_KEY).' },
      { status: 501 }
    );
  }

  let isVerified = false;
  let testMessage = 'Credentials saved. Run Test Connection to activate direct UPI.';
  let lastError: string | null = null;

  if (verifyNow) {
    const callbackBaseUrl = resolveAppUrl();
    const creds = {
      venueId,
      provider,
      merchantId,
      secretKey,
      saltIndex,
      environment,
    };
    const testResult =
      provider === 'PHONEPE'
        ? await testPhonePeCredentials({ credentials: creds, callbackBaseUrl })
        : await testPaytmCredentials({ credentials: creds, callbackBaseUrl });

    isVerified = testResult.ok;
    testMessage = testResult.message;
    lastError = testResult.ok ? null : testResult.message;
  }

  const { error: upsertErr } = await admin.from('venue_pg_credentials').upsert(
    {
      venue_id: venueId,
      provider,
      merchant_id: merchantId,
      secret_key_encrypted: encryptedSecret,
      salt_index: saltIndex,
      environment,
      is_verified: isVerified,
      last_verified_at: isVerified ? now : null,
      last_error: lastError,
      updated_by: auth.userId,
      updated_at: now,
    },
    { onConflict: 'venue_id' }
  );

  if (upsertErr) {
    return NextResponse.json({ error: 'Could not save encrypted gateway credentials.' }, { status: 500 });
  }

  await admin
    .from('venues')
    .update({
      payment_provider: isVerified ? provider : 'RAZORPAY',
      pg_is_verified: isVerified,
      updated_at: now,
    })
    .eq('id', venueId);

  const summary = await getVenueGatewaySummary(venueId);

  return NextResponse.json(
    {
      ok: isVerified || !verifyNow,
      verified: isVerified,
      message: testMessage,
      error: isVerified ? undefined : lastError || undefined,
      summary,
    },
    { status: isVerified || !verifyNow ? 200 : 422 }
  );
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ venueId: string }> }
) {
  const { venueId } = await context.params;
  const auth = await requireVenueOwner(venueId);
  if (!auth.ok) return auth.response;

  if (!isServiceRoleConfigured()) {
    return NextResponse.json({ error: 'Server database configuration incomplete.' }, { status: 501 });
  }

  const admin = supabaseAdminClient();
  const now = new Date().toISOString();

  await admin.from('venue_pg_credentials').delete().eq('venue_id', venueId);
  await admin
    .from('venues')
    .update({ payment_provider: 'RAZORPAY', pg_is_verified: false, updated_at: now })
    .eq('id', venueId);

  const summary = await getVenueGatewaySummary(venueId);
  return NextResponse.json({ ok: true, summary });
}

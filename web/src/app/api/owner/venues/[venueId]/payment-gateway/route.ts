import { NextResponse } from 'next/server';
import { z } from 'zod';
import { resolveAppUrl } from '@/lib/app-url';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import {
  decryptMerchantSecret,
  encryptMerchantSecret,
  generatePhonePeWebhookCredentials,
} from '@/lib/payments/merchant-gateways/crypto';
import { testPhonePeCredentials } from '@/lib/payments/merchant-gateways/phonepe';
import { testPaytmCredentials } from '@/lib/payments/merchant-gateways/paytm';
import {
  getVenueGatewaySummary,
  getVenueSubMerchantPhonePeSummary,
} from '@/lib/payments/merchant-gateways/router';
import { verifySubMerchantRazorpayConnection } from '@/lib/payments/razorpay-partner';
import {
  isDirectMerchantPgEnabled,
  isDirectMerchantProviderEnabled,
  type PhonePeCheckoutFlow,
  type PhonePeOnboardingMode,
} from '@/lib/payments/merchant-gateways/types';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const saveSchema = z.object({
  provider: z.enum(['PHONEPE', 'PAYTM', 'RAZORPAY']),
  merchantId: z.string().trim().max(120).optional(),
  clientId: z.string().trim().max(160).optional(),
  clientSecret: z.string().trim().max(256).optional(),
  secretKey: z.string().trim().max(256).optional(),
  clientVersion: z.string().trim().regex(/^\d{1,4}$/).default('1'),
  saltIndex: z.string().trim().regex(/^\d{1,4}$/).default('1'),
  onboardingMode: z.enum(['direct_oauth', 'partner_submerchant', 'legacy_salt']).optional(),
  checkoutFlow: z.enum(['standard_v2', 'custom_v2']).default('standard_v2'),
  webhookUsername: z.string().trim().max(120).optional(),
  webhookPassword: z.string().trim().max(256).optional(),
  rotateWebhookCredentials: z.boolean().default(false),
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
      response: NextResponse.json(
        { error: 'Only the venue owner can manage payment gateway credentials.' },
        { status: 403 }
      ),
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

  const [summary, phonepeSubMerchant] = await Promise.all([
    getVenueGatewaySummary(venueId),
    getVenueSubMerchantPhonePeSummary(venueId),
  ]);

  return NextResponse.json({
    summary,
    phonepeSubMerchant,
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

  // Selecting Razorpay keeps Razorpay primary active, after verifying any connected OAuth token works
  if (provider === 'RAZORPAY') {
    const { data: rzpRow } = await admin
      .from('sub_merchant_razorpay_accounts')
      .select('status')
      .eq('venue_id', venueId)
      .eq('status', 'active')
      .maybeSingle();

    if (rzpRow && verifyNow) {
      const check = await verifySubMerchantRazorpayConnection({ venueId });
      if (!check.ok) {
        const summary = await getVenueGatewaySummary(venueId);
        return NextResponse.json(
          {
            ok: false,
            verified: false,
            code: check.code || 'razorpay_verification_failed',
            error: check.message,
            summary,
          },
          { status: 422 }
        );
      }
    }

    await admin
      .from('venues')
      .update({
        payment_provider: 'RAZORPAY',
        pg_is_verified: Boolean(rzpRow),
        updated_at: now,
      })
      .eq('id', venueId);

    const summary = await getVenueGatewaySummary(venueId);
    return NextResponse.json({
      ok: true,
      verified: Boolean(rzpRow),
      message: rzpRow
        ? 'Razorpay is verified and active as your primary online payment gateway (0% BookTurfly commission; negotiated 0.8% + GST Razorpay partner rate (vs 2.0% + GST published standard)).'
        : 'Razorpay selected. Click Connect with Razorpay above to link your Razorpay merchant account.',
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
            ? 'Paytm for Business direct setup is currently disabled. Use PhonePe Payment Gateway, Razorpay, or Pay at Venue.'
            : 'PhonePe Payment Gateway setup is disabled in this environment. Use Razorpay or Pay at Venue.',
        summary,
      },
      { status: 503 }
    );
  }

  // Load any previously saved credentials so owner can re-test without retyping secrets
  const { data: existingRow } = await admin
    .from('venue_pg_credentials')
    .select(
      'provider, merchant_id, secret_key_encrypted, client_id, client_version, onboarding_mode, checkout_flow, webhook_username, webhook_password_encrypted'
    )
    .eq('venue_id', venueId)
    .maybeSingle();

  const existing = existingRow as {
    provider?: string;
    merchant_id?: string;
    secret_key_encrypted?: string;
    client_id?: string | null;
    client_version?: string | null;
    onboarding_mode?: PhonePeOnboardingMode | null;
    checkout_flow?: PhonePeCheckoutFlow | null;
    webhook_username?: string | null;
    webhook_password_encrypted?: string | null;
  } | null;

  const sameProvider = existing?.provider === provider;

  if (provider === 'PHONEPE') {
    const onboardingMode: PhonePeOnboardingMode =
      parsed.data.onboardingMode ||
      (sameProvider && existing?.onboarding_mode ? existing.onboarding_mode : 'direct_oauth');
    const checkoutFlow: PhonePeCheckoutFlow =
      parsed.data.checkoutFlow ||
      (sameProvider && existing?.checkout_flow ? existing.checkout_flow : 'standard_v2');
    const clientVersion =
      parsed.data.clientVersion ||
      (sameProvider && existing?.client_version ? existing.client_version : '1') ||
      '1';

    const clientId =
      parsed.data.clientId ||
      (sameProvider && existing?.client_id ? existing.client_id : '') ||
      (onboardingMode === 'direct_oauth' ? parsed.data.merchantId || '' : '') ||
      '';
    const merchantId =
      parsed.data.merchantId ||
      (sameProvider && existing?.merchant_id ? existing.merchant_id : '') ||
      clientId;

    let clientSecret = parsed.data.clientSecret || parsed.data.secretKey || '';
    if (!clientSecret && sameProvider && existing?.secret_key_encrypted) {
      try {
        clientSecret = decryptMerchantSecret(existing.secret_key_encrypted);
      } catch {
        clientSecret = '';
      }
    }

    if (onboardingMode === 'partner_submerchant') {
      if (!merchantId || merchantId.length < 3) {
        return NextResponse.json(
          { error: 'Enter your PhonePe Sub-Merchant ID (MID, e.g. M22XXXXXXX).' },
          { status: 400 }
        );
      }
    } else if (onboardingMode === 'direct_oauth') {
      if (!clientId || clientId.length < 3) {
        return NextResponse.json(
          { error: 'Enter your PhonePe PG Client ID (from PhonePe Dashboard -> Developer Settings).' },
          { status: 400 }
        );
      }
      if (!clientSecret || clientSecret.length < 8) {
        return NextResponse.json(
          { error: 'Enter your PhonePe PG Client Secret.' },
          { status: 400 }
        );
      }
    } else {
      if (!merchantId || !clientSecret) {
        return NextResponse.json(
          { error: 'Enter your PhonePe credentials.' },
          { status: 400 }
        );
      }
    }

    // Webhook username & password (auto-generated on first setup or rotation unless explicitly supplied)
    let webhookUsername =
      parsed.data.webhookUsername ||
      (sameProvider && existing?.webhook_username ? existing.webhook_username : '') ||
      '';
    let webhookPasswordPlain = parsed.data.webhookPassword || '';
    let generatedWebhookPasswordOnce: string | undefined;

    if (
      parsed.data.rotateWebhookCredentials ||
      !webhookUsername ||
      (!webhookPasswordPlain && !(sameProvider && existing?.webhook_password_encrypted))
    ) {
      const fresh = generatePhonePeWebhookCredentials(venueId);
      if (!parsed.data.webhookUsername) webhookUsername = fresh.username;
      if (!parsed.data.webhookPassword) {
        webhookPasswordPlain = fresh.password;
        generatedWebhookPasswordOnce = fresh.password;
      }
    } else if (!webhookPasswordPlain && sameProvider && existing?.webhook_password_encrypted) {
      try {
        webhookPasswordPlain = decryptMerchantSecret(existing.webhook_password_encrypted);
      } catch {
        const fresh = generatePhonePeWebhookCredentials(venueId);
        webhookPasswordPlain = fresh.password;
        generatedWebhookPasswordOnce = fresh.password;
      }
    }

    let encryptedSecret = '';
    let encryptedWebhookPassword = '';
    try {
      encryptedSecret = clientSecret ? encryptMerchantSecret(clientSecret) : '';
      encryptedWebhookPassword = encryptMerchantSecret(webhookPasswordPlain);
    } catch {
      return NextResponse.json(
        {
          error:
            'Encryption key is not configured on the server (set ENCRYPTION_KEY, PAYMENT_ENCRYPTION_KEY, or RAZORPAY_TOKEN_ENCRYPTION_KEY).',
        },
        { status: 501 }
      );
    }

    let isVerified = false;
    let testMessage = 'PhonePe PG credentials saved. Run Test Connection to activate UPI Intent & Dynamic QR.';
    let lastError: string | null = null;

    if (verifyNow) {
      const callbackBaseUrl = resolveAppUrl();
      const testResult = await testPhonePeCredentials({
        credentials: {
          venueId,
          provider: 'PHONEPE',
          merchantId: merchantId || clientId,
          secretKey: clientSecret,
          saltIndex: clientVersion,
          environment,
          clientId: onboardingMode === 'direct_oauth' ? clientId : null,
          clientVersion,
          onboardingMode,
          checkoutFlow,
          webhookUsername,
          webhookPassword: webhookPasswordPlain,
        },
        callbackBaseUrl,
      });

      isVerified = testResult.ok;
      testMessage = testResult.message;
      lastError = testResult.ok ? null : testResult.message;
    }

    const { error: upsertErr } = await admin.from('venue_pg_credentials').upsert(
      {
        venue_id: venueId,
        provider: 'PHONEPE',
        merchant_id: merchantId || clientId,
        secret_key_encrypted: encryptedSecret,
        salt_index: clientVersion,
        client_id: onboardingMode === 'direct_oauth' ? clientId : null,
        client_version: clientVersion,
        onboarding_mode: onboardingMode,
        checkout_flow: checkoutFlow,
        webhook_username: webhookUsername,
        webhook_password_encrypted: encryptedWebhookPassword,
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
      return NextResponse.json(
        { error: 'Could not save encrypted PhonePe PG credentials.' },
        { status: 500 }
      );
    }

    await admin
      .from('venues')
      .update({
        payment_provider: isVerified ? 'PHONEPE' : 'RAZORPAY',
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
        webhookCredentials: generatedWebhookPasswordOnce
          ? {
              username: webhookUsername,
              password: generatedWebhookPasswordOnce,
            }
          : undefined,
      },
      { status: isVerified || !verifyNow ? 200 : 422 }
    );
  }

  // =========================================================================
  // Paytm for Business branch (preserved unchanged)
  // =========================================================================
  const merchantId =
    parsed.data.merchantId || (sameProvider ? existing?.merchant_id || '' : '');
  let secretKey = parsed.data.secretKey || '';

  if (!secretKey && sameProvider && existing?.secret_key_encrypted) {
    try {
      secretKey = decryptMerchantSecret(existing.secret_key_encrypted);
    } catch {
      secretKey = '';
    }
  }

  if (!merchantId || merchantId.length < 3) {
    return NextResponse.json({ error: 'Enter your Paytm Production MID.' }, { status: 400 });
  }
  if (!secretKey || ![16, 24, 32].includes(Buffer.byteLength(secretKey, 'utf8'))) {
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
      {
        error:
          'Encryption key is not configured on the server (set PAYMENT_ENCRYPTION_KEY or RAZORPAY_TOKEN_ENCRYPTION_KEY).',
      },
      { status: 501 }
    );
  }

  let isVerified = false;
  let testMessage = 'Credentials saved. Run Test Connection to activate direct UPI.';
  let lastError: string | null = null;

  if (verifyNow) {
    const callbackBaseUrl = resolveAppUrl();
    const testResult = await testPaytmCredentials({
      credentials: {
        venueId,
        provider: 'PAYTM',
        merchantId,
        secretKey,
        saltIndex,
        environment,
      },
      callbackBaseUrl,
    });
    isVerified = testResult.ok;
    testMessage = testResult.message;
    lastError = testResult.ok ? null : testResult.message;
  }

  const { error: upsertErr } = await admin.from('venue_pg_credentials').upsert(
    {
      venue_id: venueId,
      provider: 'PAYTM',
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
      payment_provider: isVerified ? 'PAYTM' : 'RAZORPAY',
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

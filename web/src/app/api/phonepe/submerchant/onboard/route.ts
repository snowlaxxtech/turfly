import { NextResponse } from 'next/server';
import { z } from 'zod';
import { resolveAppUrl } from '@/lib/app-url';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import {
  encryptMerchantSecret,
  generatePhonePeWebhookCredentials,
} from '@/lib/payments/merchant-gateways/crypto';
import { testPhonePeCredentials } from '@/lib/payments/merchant-gateways/phonepe';
import {
  getVenueGatewaySummary,
  getVenueSubMerchantPhonePeSummary,
} from '@/lib/payments/merchant-gateways/router';
import { getPhonePePartnerConfig } from '@/lib/payments/merchant-gateways/types';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;

const onboardSchema = z.object({
  venueId: z.string().uuid(),
  legalBusinessName: z.string().trim().min(2, 'Enter your legal business or proprietor name.').max(160),
  businessType: z
    .enum(['proprietorship', 'partnership', 'llp', 'private_limited', 'public_limited', 'trust'])
    .default('proprietorship'),
  pan: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine((v) => PAN_RE.test(v), 'Enter a valid 10-character Indian PAN (e.g. ABCDE1234F).'),
  gstin: z
    .string()
    .trim()
    .max(20)
    .optional()
    .transform((v) => (v ? v.toUpperCase() : '')),
  contactName: z.string().trim().min(2).max(120),
  contactEmail: z.string().trim().email('Enter a valid email address.').max(160),
  contactPhone: z
    .string()
    .trim()
    .regex(/^(?:\+?91[\s-]?)?[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number.'),
  bankAccountNumber: z
    .string()
    .trim()
    .regex(/^\d{8,18}$/, 'Enter a valid bank account number (8-18 digits).')
    .optional()
    .or(z.literal('')),
  bankIfsc: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .refine((v) => !v || IFSC_RE.test(v), 'Enter a valid 11-character bank IFSC (e.g. HDFC0001234).')
    .optional()
    .or(z.literal('')),
  beneficiaryName: z.string().trim().max(160).optional(),
  subMerchantId: z.string().trim().max(120).optional(),
});

function maskPan(pan: string): string {
  const clean = pan.trim().toUpperCase();
  if (clean.length !== 10) return `${clean.slice(0, 2)}******`;
  return `${clean.slice(0, 5)}****${clean.slice(-1)}`;
}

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
        { error: 'Only the venue owner can submit payment gateway onboarding.' },
        { status: 403 }
      ),
    };
  }
  return { ok: true as const, userId: auth.user.id };
}

export async function GET(request: Request) {
  const venueId = (new URL(request.url).searchParams.get('venue_id') || '').trim();
  const auth = await requireVenueOwner(venueId);
  if (!auth.ok) return auth.response;

  const account = await getVenueSubMerchantPhonePeSummary(venueId);
  const partner = getPhonePePartnerConfig();
  return NextResponse.json({
    account,
    partnerConfigured: partner.configured,
    onboardingUrl: partner.onboardingUrl,
  });
}

export async function POST(request: Request) {
  const limited = await rateLimitAsync(clientKey(request, 'phonepe-submerchant-onboard'), 10, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: 'Too many requests.' }, { status: 429, headers: retryAfterHeaders(limited) });
  }

  if (!isServiceRoleConfigured()) {
    return NextResponse.json({ error: 'Server database configuration incomplete.' }, { status: 501 });
  }

  const parsed = onboardSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Please check your onboarding details.' },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const auth = await requireVenueOwner(input.venueId);
  if (!auth.ok) return auth.response;

  const partner = getPhonePePartnerConfig();
  const admin = supabaseAdminClient();
  const now = new Date().toISOString();
  const subMid = (input.subMerchantId || '').trim() || null;
  const bankLast4 = input.bankAccountNumber ? input.bankAccountNumber.slice(-4) : null;

  let status: 'submitted' | 'kyc_pending' | 'activated' = subMid ? 'kyc_pending' : 'submitted';
  let activationMessage =
    'Onboarding details recorded. Complete PhonePe KYC using the Partner link below (or paste your PhonePe Client ID & Client Secret in Direct API mode for instant activation).';

  // If BookTurfly Partner OAuth is configured AND the merchant already has their Sub-Merchant MID,
  // verify `X-MERCHANT-ID` immediately against PhonePe PG v2!
  if (subMid && partner.configured) {
    const freshWebhook = generatePhonePeWebhookCredentials(input.venueId);
    const testRes = await testPhonePeCredentials({
      credentials: {
        venueId: input.venueId,
        provider: 'PHONEPE',
        merchantId: subMid,
        secretKey: '',
        saltIndex: partner.clientVersion,
        environment: partner.environment,
        onboardingMode: 'partner_submerchant',
        checkoutFlow: 'standard_v2',
      },
      callbackBaseUrl: resolveAppUrl(),
    });

    if (testRes.ok) {
      status = 'activated';
      activationMessage =
        'PhonePe PG Sub-Merchant MID verified and activated! UPI Intent and Dynamic QR payouts now settle directly to your bank account.';

      let encryptedWebhookPw = '';
      try {
        encryptedWebhookPw = encryptMerchantSecret(freshWebhook.password);
      } catch {
        encryptedWebhookPw = '';
      }

      await admin.from('venue_pg_credentials').upsert(
        {
          venue_id: input.venueId,
          provider: 'PHONEPE',
          merchant_id: subMid,
          secret_key_encrypted: '',
          salt_index: partner.clientVersion,
          client_id: null,
          client_version: partner.clientVersion,
          onboarding_mode: 'partner_submerchant',
          checkout_flow: 'standard_v2',
          webhook_username: freshWebhook.username,
          webhook_password_encrypted: encryptedWebhookPw || null,
          environment: partner.environment,
          is_verified: true,
          last_verified_at: now,
          last_error: null,
          updated_by: auth.userId,
          updated_at: now,
        },
        { onConflict: 'venue_id' }
      );

      await admin
        .from('venues')
        .update({
          payment_provider: 'PHONEPE',
          pg_is_verified: true,
          updated_at: now,
        })
        .eq('id', input.venueId);
    } else {
      activationMessage = `Onboarding saved, and Sub-Merchant MID (${subMid}) is awaiting PhonePe Partner mapping (${testRes.message}).`;
    }
  }

  const { error: upsertError } = await admin.from('sub_merchant_phonepe_accounts').upsert(
    {
      venue_id: input.venueId,
      sub_merchant_id: subMid,
      legal_business_name: input.legalBusinessName,
      business_type: input.businessType,
      pan_masked: maskPan(input.pan),
      gstin: input.gstin || null,
      contact_name: input.contactName,
      contact_email: input.contactEmail,
      contact_phone: input.contactPhone,
      bank_account_last4: bankLast4,
      bank_ifsc: input.bankIfsc || null,
      beneficiary_name: input.beneficiaryName || input.legalBusinessName,
      onboarding_status: status,
      onboarding_url: partner.onboardingUrl,
      activated_at: status === 'activated' ? now : null,
      updated_at: now,
    },
    { onConflict: 'venue_id' }
  );

  if (upsertError) {
    return NextResponse.json(
      { error: 'Could not save PhonePe sub-merchant onboarding application.' },
      { status: 500 }
    );
  }

  await admin.from('audit_logs').insert({
    actor: auth.userId,
    action: 'venue.phonepe_submerchant_onboard_submitted',
    entity: 'sub_merchant_phonepe_accounts',
    entity_id: input.venueId,
    venue_id: input.venueId,
    metadata: {
      legal_business_name: input.legalBusinessName,
      business_type: input.businessType,
      pan_masked: maskPan(input.pan),
      sub_merchant_id: subMid,
      onboarding_status: status,
    },
  });

  const [account, summary] = await Promise.all([
    getVenueSubMerchantPhonePeSummary(input.venueId),
    getVenueGatewaySummary(input.venueId),
  ]);

  return NextResponse.json({
    ok: true,
    activated: status === 'activated',
    message: activationMessage,
    account,
    summary,
  });
}

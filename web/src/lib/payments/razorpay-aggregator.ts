import 'server-only';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';

export const RAZORPAY_V2_API_BASE = (
  process.env.RAZORPAY_V2_API_BASE || 'https://api.razorpay.com/v2'
).replace(/\/+$/, '');

export class RazorpayAggregatorError extends Error {
  constructor(
    public readonly code:
      | 'NOT_CONFIGURED'
      | 'INVALID_INPUT'
      | 'PROVIDER_ERROR'
      | 'NOT_FOUND',
    message: string,
    public readonly status = 500
  ) {
    super(message);
    this.name = 'RazorpayAggregatorError';
  }
}

export interface RazorpayAggregatorConfig {
  keyId: string;
  keySecret: string;
  onboardingUiUrl: string | null;
  configured: boolean;
}

export function getRazorpayAggregatorConfig(
  env: Record<string, string | undefined> = process.env
): RazorpayAggregatorConfig {
  const keyId = (env.RAZORPAY_PARTNER_KEY_ID || env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (env.RAZORPAY_PARTNER_KEY_SECRET || env.RAZORPAY_KEY_SECRET || '').trim();
  const rawUiUrl = (env.RAZORPAY_ONBOARDING_UI_URL || '').trim();
  const onboardingUiUrl = /^https:\/\/[^\s]+$/i.test(rawUiUrl) ? rawUiUrl : null;
  return {
    keyId,
    keySecret,
    onboardingUiUrl,
    configured: Boolean(keyId && keySecret),
  };
}

export const aggregatorOnboardSchema = z.object({
  venueId: z.string().uuid(),
  legalBusinessName: z.string().trim().min(3).max(120),
  customerFacingName: z.string().trim().min(2).max(120).optional(),
  businessType: z
    .enum(['individual', 'proprietorship', 'partnership', 'llp', 'private_limited', 'public_limited', 'trust', 'society'])
    .default('proprietorship'),
  ownerName: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  phone: z.string().trim().regex(/^(?:\+91)?[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number.'),
  pan: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'Enter a valid 10-character PAN (e.g. ABCDE1234F).'),
  gst: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, 'Enter a valid 15-character GSTIN.')
    .optional()
    .or(z.literal('')),
  street: z.string().trim().min(4).max(200),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().regex(/^\d{6}$/, 'Enter a valid 6-digit PIN code.'),
  bankAccountNumber: z.string().trim().regex(/^\d{9,18}$/, 'Bank account number must be 9 to 18 digits.'),
  bankIfsc: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Enter a valid 11-character IFSC code (e.g. HDFC0001234).'),
  beneficiaryName: z.string().trim().min(2).max(120),
});

export type AggregatorOnboardInput = z.infer<typeof aggregatorOnboardSchema>;

export interface AggregatorAccountSummary {
  status: 'not_started' | 'created' | 'under_review' | 'needs_clarification' | 'activated' | 'suspended';
  razorpayAccountId: string | null;
  razorpayProductId: string | null;
  legalBusinessName: string | null;
  beneficiaryName: string | null;
  bankAccountLast4: string | null;
  bankIfsc: string | null;
  requirements: Array<{ field: string; reason: string }>;
  onboardingUrl: string | null;
  updatedAt: string | null;
}

function normalizePhone10(phone: string): string {
  return phone.replace(/\D/g, '').slice(-10);
}

function basicAuthHeader(keyId: string, keySecret: string): string {
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`, 'utf8').toString('base64')}`;
}

function idempotencyKey(parts: string[]): string {
  return createHash('sha256').update(parts.join(':')).digest('hex').slice(0, 36);
}

function sanitizeError(payload: unknown, fallback: string): string {
  if (payload && typeof payload === 'object') {
    const err = (payload as Record<string, any>).error;
    if (err && typeof err === 'object' && typeof err.description === 'string') {
      return err.description.slice(0, 200);
    }
  }
  return fallback;
}

function mapRazorpayActivationStatus(
  raw: unknown
): 'created' | 'under_review' | 'needs_clarification' | 'activated' | 'suspended' {
  const s = typeof raw === 'string' ? raw.toLowerCase() : '';
  if (s === 'activated' || s === 'active') return 'activated';
  if (s === 'needs_clarification') return 'needs_clarification';
  if (s === 'suspended') return 'suspended';
  if (s === 'under_review' || s === 'requested') return 'under_review';
  return 'created';
}

function extractRequirements(payload: Record<string, any>): Array<{ field: string; reason: string }> {
  const raw = Array.isArray(payload.requirements) ? payload.requirements : [];
  return raw
    .slice(0, 12)
    .map((item: any) => ({
      field: typeof item?.field_reference === 'string' ? item.field_reference : 'kyc_document',
      reason:
        typeof item?.description === 'string'
          ? item.description
          : typeof item?.reason_code === 'string'
            ? item.reason_code.replace(/_/g, ' ')
            : 'Additional verification required by Razorpay',
    }));
}

async function rzpV2Request(
  path: string,
  method: 'GET' | 'POST' | 'PATCH',
  cfg: RazorpayAggregatorConfig,
  body?: Record<string, unknown>,
  idemKey?: string
): Promise<Record<string, any>> {
  const headers: Record<string, string> = {
    Authorization: basicAuthHeader(cfg.keyId, cfg.keySecret),
    Accept: 'application/json',
  };
  if (body) headers['Content-Type'] = 'application/json';
  if (idemKey && method !== 'GET') headers['X-Idempotency-Key'] = idemKey;

  const res = await fetch(`${RAZORPAY_V2_API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, any>;
  if (!res.ok) {
    throw new RazorpayAggregatorError(
      'PROVIDER_ERROR',
      sanitizeError(data, `Razorpay API error (${res.status})`),
      res.status >= 400 && res.status < 500 ? 400 : 502
    );
  }
  return data;
}

/**
 * Runs the Razorpay Aggregator / Route v2 Onboarding API flow for a turf owner:
 *   1. POST /v2/accounts (create linked sub-merchant account)
 *   2. POST /v2/accounts/:id/stakeholders (add turf owner KYC)
 *   3. POST /v2/accounts/:id/products (request Route / direct settlement product)
 *   4. PATCH /v2/accounts/:id/products/:product_id (configure bank settlement account)
 * Persists only safe non-secret metadata (last4, IFSC, status, requirements) in Postgres.
 */
export async function onboardTurfOwnerToRazorpay(
  input: AggregatorOnboardInput,
  ownerUserId: string
): Promise<AggregatorAccountSummary> {
  const cfg = getRazorpayAggregatorConfig();
  if (!cfg.configured) {
    throw new RazorpayAggregatorError(
      'NOT_CONFIGURED',
      'Razorpay Partner API keys are not configured yet. Set RAZORPAY_PARTNER_KEY_ID and RAZORPAY_PARTNER_KEY_SECRET.',
      501
    );
  }
  if (!isServiceRoleConfigured()) {
    throw new RazorpayAggregatorError('NOT_CONFIGURED', 'Database service role is not configured.', 501);
  }

  const admin = supabaseAdminClient();
  const phone10 = normalizePhone10(input.phone);

  // Check if an account already exists for this venue so retries resume cleanly instead of duplicating.
  const { data: existing } = await admin
    .from('razorpay_aggregator_accounts')
    .select('razorpay_account_id, razorpay_stakeholder_id, razorpay_product_id')
    .eq('venue_id', input.venueId)
    .maybeSingle();

  let accountId: string = existing?.razorpay_account_id || '';
  let stakeholderId: string | null = existing?.razorpay_stakeholder_id || null;
  let productId: string | null = existing?.razorpay_product_id || null;

  const addressBlock = {
    street1: input.street,
    street2: input.city,
    city: input.city,
    state: input.state,
    postal_code: input.postalCode,
    country: 'IN',
  };

  if (!accountId) {
    const accountData = await rzpV2Request(
      '/accounts',
      'POST',
      cfg,
      {
        email: input.email,
        phone: phone10,
        type: 'route',
        reference_id: input.venueId,
        legal_business_name: input.legalBusinessName,
        business_type: input.businessType,
        contact_name: input.ownerName,
        customer_facing_business_name: input.customerFacingName || input.legalBusinessName,
        profile: {
          category: 'sports',
          subcategory: 'sports_clubs_and_grounds',
          addresses: {
            registered: addressBlock,
            operation: addressBlock,
          },
        },
        legal_info: {
          pan: input.pan,
          ...(input.gst ? { gst: input.gst } : {}),
        },
      },
      idempotencyKey(['acc', input.venueId])
    );
    accountId = String(accountData.id || '');
    if (!accountId) {
      throw new RazorpayAggregatorError('PROVIDER_ERROR', 'Razorpay did not return an account ID.', 502);
    }
  }

  if (!stakeholderId) {
    const stakeholderData = await rzpV2Request(
      `/accounts/${encodeURIComponent(accountId)}/stakeholders`,
      'POST',
      cfg,
      {
        name: input.ownerName,
        email: input.email,
        phone: { primary: phone10 },
        relationship: { director: true, executive: true },
        kyc: { pan: input.pan },
        addresses: { residential: addressBlock },
      },
      idempotencyKey(['sth', input.venueId, accountId])
    );
    stakeholderId = typeof stakeholderData.id === 'string' ? stakeholderData.id : null;
  }

  if (!productId) {
    const productData = await rzpV2Request(
      `/accounts/${encodeURIComponent(accountId)}/products`,
      'POST',
      cfg,
      {
        product_name: 'route',
        tnc_accepted: true,
      },
      idempotencyKey(['prd', input.venueId, accountId])
    );
    productId = typeof productData.id === 'string' ? productData.id : null;
  }

  let productState: Record<string, any> = {};
  if (productId) {
    productState = await rzpV2Request(
      `/accounts/${encodeURIComponent(accountId)}/products/${encodeURIComponent(productId)}`,
      'PATCH',
      cfg,
      {
        settlements: {
          account_number: input.bankAccountNumber,
          ifsc_code: input.bankIfsc,
          beneficiary_name: input.beneficiaryName,
        },
        tnc_accepted: true,
      },
      idempotencyKey(['bank', input.venueId, productId, input.bankAccountNumber.slice(-4), input.bankIfsc])
    );
  }

  const onboardingStatus = mapRazorpayActivationStatus(productState.activation_status);
  const requirements = extractRequirements(productState);
  const bankLast4 = input.bankAccountNumber.slice(-4);
  const now = new Date().toISOString();

  await admin.from('razorpay_aggregator_accounts').upsert(
    {
      venue_id: input.venueId,
      owner_user_id: ownerUserId,
      razorpay_account_id: accountId,
      razorpay_stakeholder_id: stakeholderId,
      razorpay_product_id: productId,
      legal_business_name: input.legalBusinessName,
      business_type: input.businessType,
      beneficiary_name: input.beneficiaryName,
      bank_account_last4: bankLast4,
      bank_ifsc: input.bankIfsc,
      onboarding_status: onboardingStatus,
      kyc_requirements: requirements,
      onboarding_url: cfg.onboardingUiUrl,
      updated_at: now,
    },
    { onConflict: 'venue_id' }
  );

  return {
    status: onboardingStatus,
    razorpayAccountId: accountId,
    razorpayProductId: productId,
    legalBusinessName: input.legalBusinessName,
    beneficiaryName: input.beneficiaryName,
    bankAccountLast4: bankLast4,
    bankIfsc: input.bankIfsc,
    requirements,
    onboardingUrl: cfg.onboardingUiUrl,
    updatedAt: now,
  };
}

/**
 * Reads the saved aggregator onboarding summary for a venue (never returns secrets).
 */
export async function getAggregatorAccountSummary(venueId: string): Promise<AggregatorAccountSummary> {
  const cfg = getRazorpayAggregatorConfig();
  const empty: AggregatorAccountSummary = {
    status: 'not_started',
    razorpayAccountId: null,
    razorpayProductId: null,
    legalBusinessName: null,
    beneficiaryName: null,
    bankAccountLast4: null,
    bankIfsc: null,
    requirements: [],
    onboardingUrl: cfg.onboardingUiUrl,
    updatedAt: null,
  };
  if (!isServiceRoleConfigured()) return empty;
  try {
    const admin = supabaseAdminClient();
    const { data } = await admin
      .from('razorpay_aggregator_accounts')
      .select(
        'razorpay_account_id, razorpay_product_id, legal_business_name, beneficiary_name, bank_account_last4, bank_ifsc, onboarding_status, kyc_requirements, onboarding_url, updated_at'
      )
      .eq('venue_id', venueId)
      .maybeSingle();
    if (!data) return empty;
    return {
      status: (data.onboarding_status as AggregatorAccountSummary['status']) || 'created',
      razorpayAccountId: data.razorpay_account_id || null,
      razorpayProductId: data.razorpay_product_id || null,
      legalBusinessName: data.legal_business_name || null,
      beneficiaryName: data.beneficiary_name || null,
      bankAccountLast4: data.bank_account_last4 || null,
      bankIfsc: data.bank_ifsc || null,
      requirements: Array.isArray(data.kyc_requirements) ? data.kyc_requirements : [],
      onboardingUrl: data.onboarding_url || cfg.onboardingUiUrl,
      updatedAt: data.updated_at || null,
    };
  } catch {
    return empty;
  }
}

/**
 * Polls Razorpay v2 API to sync the latest activation status & pending KYC requirements.
 */
export async function syncAggregatorAccountStatus(venueId: string): Promise<AggregatorAccountSummary> {
  const current = await getAggregatorAccountSummary(venueId);
  const cfg = getRazorpayAggregatorConfig();
  if (!current.razorpayAccountId || !current.razorpayProductId || !cfg.configured || !isServiceRoleConfigured()) {
    return current;
  }

  const productState = await rzpV2Request(
    `/accounts/${encodeURIComponent(current.razorpayAccountId)}/products/${encodeURIComponent(current.razorpayProductId)}`,
    'GET',
    cfg
  );
  const nextStatus = mapRazorpayActivationStatus(productState.activation_status);
  const nextRequirements = extractRequirements(productState);
  const now = new Date().toISOString();

  const admin = supabaseAdminClient();
  await admin
    .from('razorpay_aggregator_accounts')
    .update({
      onboarding_status: nextStatus,
      kyc_requirements: nextRequirements,
      updated_at: now,
    })
    .eq('venue_id', venueId);

  return {
    ...current,
    status: nextStatus,
    requirements: nextRequirements,
    updatedAt: now,
  };
}

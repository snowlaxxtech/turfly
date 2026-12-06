import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { SITE_CONFIG } from '@/lib/site-config';
import { isSafeRazorpayId } from './razorpay-partner';
import { structuredLog } from '@/lib/analytics/logger';

export type SubscriptionBillingCycle = 'monthly' | 'annual';

export interface PlatformSubscriptionRazorpayConfig {
  keyId: string;
  keySecret: string;
  webhookSecret: string;
  apiBase: string;
  configured: boolean;
  isTestMode: boolean;
}

export class PlatformSubscriptionError extends Error {
  constructor(
    public readonly code:
      | 'NOT_CONFIGURED'
      | 'INVALID_REQUEST'
      | 'INVALID_SIGNATURE'
      | 'AMOUNT_MISMATCH'
      | 'PAYMENT_NOT_CAPTURED'
      | 'PROVIDER_ERROR',
    message: string,
    public readonly status = 500
  ) {
    super(message);
    this.name = 'PlatformSubscriptionError';
  }
}

/**
 * Reads the platform owner's Razorpay merchant account credentials from env.
 * Subscriptions paid by venue owners settle directly into the BookTurfly
 * platform Razorpay account. Secrets are never hardcoded or exposed to the browser.
 */
export function getPlatformSubscriptionRazorpayConfig(
  env: Record<string, string | undefined> = process.env
): PlatformSubscriptionRazorpayConfig {
  const keyId = (env.RAZORPAY_PLATFORM_KEY_ID || env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (env.RAZORPAY_PLATFORM_KEY_SECRET || env.RAZORPAY_KEY_SECRET || '').trim();
  const webhookSecret = (
    env.RAZORPAY_PLATFORM_WEBHOOK_SECRET ||
    env.RAZORPAY_WEBHOOK_SECRET ||
    ''
  ).trim();
  const apiBase = (
    env.RAZORPAY_API_BASE ||
    env.PAYMENT_PROVIDER_API_BASE ||
    'https://api.razorpay.com/v1'
  )
    .trim()
    .replace(/\/+$/, '');

  return {
    keyId,
    keySecret,
    webhookSecret,
    apiBase,
    configured: Boolean(keyId && keySecret),
    isTestMode: keyId.startsWith('rzp_test_'),
  };
}

/** Server-authoritative subscription price in paise (never trust client amounts). */
export function resolveSubscriptionAmountPaise(
  billingCycle: SubscriptionBillingCycle,
  planRow?: {
    monthly_price_paise?: number | string | null;
    annual_price_paise?: number | string | null;
  } | null
): number {
  if (billingCycle === 'annual') {
    const dbAnnual = Number(planRow?.annual_price_paise ?? 0);
    return Number.isSafeInteger(dbAnnual) && dbAnnual >= 100
      ? dbAnnual
      : SITE_CONFIG.annualPrice * 100;
  }
  const dbMonthly = Number(planRow?.monthly_price_paise ?? 0);
  return Number.isSafeInteger(dbMonthly) && dbMonthly >= 100
    ? dbMonthly
    : SITE_CONFIG.pricePerMonth * 100;
}

export function verifyRazorpayCheckoutSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  keySecret: string;
}): boolean {
  if (!params.orderId || !params.paymentId || !params.signature || !params.keySecret) {
    return false;
  }
  if (!/^[0-9a-f]+$/i.test(params.signature)) return false;
  const expected = createHmac('sha256', params.keySecret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest('hex');
  if (params.signature.length !== expected.length) return false;
  try {
    return timingSafeEqual(
      Buffer.from(params.signature, 'hex'),
      Buffer.from(expected, 'hex')
    );
  } catch {
    return false;
  }
}

function basicAuthHeader(keyId: string, keySecret: string): string {
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;
}

function normalizeRazorpayApiBase(apiBase: string): string {
  const clean = apiBase.replace(/\/+$/, '');
  return clean.endsWith('/v1') ? clean : `${clean}/v1`;
}

export async function createPlatformSubscriptionOrder(params: {
  venueId: string;
  venueName: string;
  userId: string;
  billingCycle: SubscriptionBillingCycle;
  planCode: string;
  amountPaise: number;
  fetchImpl?: typeof fetch;
}): Promise<{
  orderId: string;
  keyId: string;
  amountPaise: number;
  currency: 'INR';
  receipt: string;
  isTestMode: boolean;
}> {
  const cfg = getPlatformSubscriptionRazorpayConfig();
  if (!cfg.configured) {
    throw new PlatformSubscriptionError(
      'NOT_CONFIGURED',
      'Platform subscription Razorpay keys (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) are not configured on this environment yet.',
      501
    );
  }

  if (!Number.isSafeInteger(params.amountPaise) || params.amountPaise < 100) {
    throw new PlatformSubscriptionError('INVALID_REQUEST', 'Invalid subscription amount.', 400);
  }

  const receipt = `sub_${params.venueId.replace(/-/g, '').slice(0, 12)}_${Date.now().toString(36)}`.slice(0, 40);
  const fetchFn = params.fetchImpl ?? fetch;
  const endpoint = `${normalizeRazorpayApiBase(cfg.apiBase)}/orders`;

  const response = await fetchFn(endpoint, {
    method: 'POST',
    headers: {
      Authorization: basicAuthHeader(cfg.keyId, cfg.keySecret),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: params.amountPaise,
      currency: 'INR',
      receipt,
      notes: {
        kind: 'platform_subscription',
        venue_id: params.venueId,
        venue_name: params.venueName.slice(0, 80),
        user_id: params.userId,
        billing_cycle: params.billingCycle,
        plan_code: params.planCode,
      },
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    id?: string;
    amount?: number;
    currency?: string;
    error?: { description?: string };
  };

  if (!response.ok || !payload.id) {
    throw new PlatformSubscriptionError(
      'PROVIDER_ERROR',
      payload.error?.description || `Razorpay order creation failed (${response.status}).`,
      502
    );
  }

  return {
    orderId: payload.id,
    keyId: cfg.keyId,
    amountPaise: typeof payload.amount === 'number' ? payload.amount : params.amountPaise,
    currency: 'INR',
    receipt,
    isTestMode: cfg.isTestMode,
  };
}

export async function fetchPlatformRazorpayPayment(params: {
  paymentId: string;
  fetchImpl?: typeof fetch;
}): Promise<{
  id: string;
  orderId: string | null;
  status: string;
  amountPaise: number;
  currency: string;
  notes: Record<string, string>;
}> {
  const cfg = getPlatformSubscriptionRazorpayConfig();
  if (!cfg.configured) {
    throw new PlatformSubscriptionError(
      'NOT_CONFIGURED',
      'Platform subscription Razorpay keys are not configured.',
      501
    );
  }
  if (!isSafeRazorpayId(params.paymentId) || !params.paymentId.startsWith('pay_')) {
    throw new PlatformSubscriptionError('INVALID_REQUEST', 'Invalid Razorpay payment ID.', 400);
  }

  const fetchFn = params.fetchImpl ?? fetch;
  const endpoint = `${normalizeRazorpayApiBase(cfg.apiBase)}/payments/${encodeURIComponent(params.paymentId)}`;
  const response = await fetchFn(endpoint, {
    headers: {
      Authorization: basicAuthHeader(cfg.keyId, cfg.keySecret),
    },
  });

  const payload = (await response.json().catch(() => ({}))) as {
    id?: string;
    order_id?: string | null;
    status?: string;
    amount?: number;
    currency?: string;
    notes?: Record<string, string>;
    error?: { description?: string };
  };

  if (!response.ok || !payload.id) {
    throw new PlatformSubscriptionError(
      'PROVIDER_ERROR',
      payload.error?.description || `Could not verify payment with Razorpay (${response.status}).`,
      502
    );
  }

  return {
    id: payload.id,
    orderId: typeof payload.order_id === 'string' ? payload.order_id : null,
    status: String(payload.status || ''),
    amountPaise: typeof payload.amount === 'number' ? payload.amount : 0,
    currency: String(payload.currency || 'INR').toUpperCase(),
    notes: payload.notes && typeof payload.notes === 'object' ? payload.notes : {},
  };
}

/**
 * Activates a venue's BookTurfly platform subscription in Postgres after
 * server-side Razorpay verification or signed webhook capture.
 *
 * Intentionally keeps venue approval under Platform Admin review: paying
 * enables immediate console usage and sets subscription status to `active`,
 * while public listing approval remains controlled by the BookTurfly team.
 */
export async function activateVenueSubscriptionFromRazorpay(params: {
  venueId: string;
  billingCycle: SubscriptionBillingCycle;
  planCode?: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  amountPaise: number;
  actorUserId?: string | null;
  source: 'checkout_verify' | 'webhook';
}): Promise<{
  activated: boolean;
  venueStatus: string;
  periodEnd: string;
}> {
  if (!isServiceRoleConfigured()) {
    throw new PlatformSubscriptionError(
      'NOT_CONFIGURED',
      'Server database configuration incomplete.',
      501
    );
  }

  const admin = supabaseAdminClient();
  const now = new Date();
  const nowIso = now.toISOString();
  const periodDays = params.billingCycle === 'annual' ? 365 : 30;
  const periodEnd = new Date(now.getTime() + periodDays * 24 * 60 * 60 * 1000).toISOString();

  const planCode =
    params.planCode === 'starter' || params.planCode === 'growth' ? params.planCode : 'growth';

  const [{ data: venueRow }, { data: planRow }] = await Promise.all([
    admin.from('venues').select('id, status, name').eq('id', params.venueId).maybeSingle(),
    admin
      .from('subscription_plans')
      .select('code, monthly_price_paise, annual_price_paise')
      .eq('code', planCode)
      .maybeSingle(),
  ]);

  if (!venueRow) {
    throw new PlatformSubscriptionError('INVALID_REQUEST', 'Venue not found.', 404);
  }

  const monthlyPaise =
    Number((planRow as { monthly_price_paise?: number } | null)?.monthly_price_paise) ||
    SITE_CONFIG.pricePerMonth * 100;
  const annualPaise =
    Number((planRow as { annual_price_paise?: number } | null)?.annual_price_paise) ||
    SITE_CONFIG.annualPrice * 100;

  const { error: upsertErr } = await admin.from('subscriptions').upsert(
    {
      venue_id: params.venueId,
      plan: planCode,
      status: 'active',
      billing_cycle: params.billingCycle,
      monthly_price_paise: monthlyPaise,
      annual_price_paise: annualPaise,
      current_period_start: nowIso,
      current_period_end: periodEnd,
      provider: 'razorpay',
      provider_subscription_id: params.razorpayPaymentId,
      updated_at: nowIso,
    },
    { onConflict: 'venue_id' }
  );

  if (upsertErr) {
    throw new PlatformSubscriptionError(
      'PROVIDER_ERROR',
      'Payment received, but subscription activation could not be saved. Contact BookTurfly support with your payment ID.',
      500
    );
  }

  try {
    await admin.from('audit_logs').insert({
      actor: params.actorUserId ?? null,
      action: 'subscription.activated_razorpay',
      entity: 'subscriptions',
      entity_id: params.venueId,
      venue_id: params.venueId,
      metadata: {
        source: params.source,
        plan: planCode,
        billing_cycle: params.billingCycle,
        amount_paise: params.amountPaise,
        razorpay_order_id: params.razorpayOrderId,
        razorpay_payment_id: params.razorpayPaymentId,
        current_period_end: periodEnd,
      },
    });
  } catch {
    // Audit logging must not roll back a verified subscription activation.
  }

  structuredLog('info', 'platform_subscription_activated', {
    venue_id: params.venueId,
    billing_cycle: params.billingCycle,
    source: params.source,
    amount_paise: params.amountPaise,
  });

  return {
    activated: true,
    venueStatus: String((venueRow as { status?: string }).status || 'draft'),
    periodEnd,
  };
}

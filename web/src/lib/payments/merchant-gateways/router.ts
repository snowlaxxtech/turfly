import 'server-only';
import { resolveAppUrl } from '@/lib/app-url';
import { structuredLog } from '@/lib/analytics/logger';
import { sendTransactionalEmail, type EmailMessage, type EmailResult } from '@/lib/notifications/email';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import {
  createSubMerchantDynamicQr,
  isRazorpayFatalConnectionError,
} from '@/lib/payments/razorpay-partner';
import { decryptMerchantSecret } from './crypto';
import { createPhonePeDynamicQr, fetchPhonePeTransactionStatus } from './phonepe';
import { createPaytmDynamicQr, fetchPaytmTransactionStatus } from './paytm';
import {
  getPhonePePartnerConfig,
  isDirectMerchantProviderEnabled,
  maskMerchantId,
  MerchantGatewayError,
  type DynamicQrPaymentResult,
  type GatewayEnvironment,
  type GatewayStatusResult,
  type MerchantGatewayCredentials,
  type PhonePeCheckoutFlow,
  type PhonePeOnboardingMode,
  type PhonePeSubMerchantSummary,
  type VenueGatewaySummary,
  type VenuePaymentProvider,
} from './types';

const HOLD_POLL_MIN_AGE_MS = 2 * 60_000;
const NETWORK_BLIP_GRACE_MS = 60_000;

export type HoldReconciliationAction = 'keep_waiting' | 'confirm_booking' | 'release_expired';

export function shouldPollPendingHold(input: {
  createdAtMs: number;
  expiresAtMs: number | null;
  nowMs?: number;
  minAgeMs?: number;
}): boolean {
  const now = input.nowMs ?? Date.now();
  const minAge = input.minAgeMs ?? HOLD_POLL_MIN_AGE_MS;
  if (input.expiresAtMs !== null && now >= input.expiresAtMs) return true;
  return now - input.createdAtMs >= minAge;
}

/**
 * Pure state machine evaluated AFTER polling PhonePe/Paytm Order Status API.
 * Always prioritizes a late provider `captured` confirmation over local expiry,
 * and releases unpaid holds automatically once `expiresAtMs` has passed.
 */
export function evaluateHoldReconciliation(input: {
  providerStatus: 'pending' | 'captured' | 'failed' | 'expired' | null;
  expiresAtMs: number | null;
  nowMs?: number;
}): HoldReconciliationAction {
  const now = input.nowMs ?? Date.now();
  if (input.providerStatus === 'captured') return 'confirm_booking';
  if (input.providerStatus === 'failed' || input.providerStatus === 'expired') {
    return 'release_expired';
  }
  if (input.expiresAtMs !== null) {
    if (input.providerStatus === 'pending' && now >= input.expiresAtMs) {
      return 'release_expired';
    }
    if (input.providerStatus === null && now >= input.expiresAtMs + NETWORK_BLIP_GRACE_MS) {
      return 'release_expired';
    }
  }
  return 'keep_waiting';
}

const CREDENTIAL_FAILURE_CODES = new Set([
  'paytm_invalid_key',
  'phonepe_qr_failed',
  'phonepe_pg_order_failed',
  'PHONEPE_PARTNER_NOT_CONFIGURED',
  'SUBMERCHANT_ID_MISSING',
  'paytm_qr_failed',
  'KEY_NOT_CONFIGURED',
  'UNAUTHORIZED',
  'BAD_REQUEST',
  'INVALID_CHECKSUM',
  'AUTHORIZATION_FAILED',
  'INVALID_CLIENT',
  'MERCHANT_NOT_CONFIGURED',
  '330',
  '331',
  '501',
]);

export function isMerchantGatewayFallbackError(err: unknown): boolean {
  if (err instanceof MerchantGatewayError) {
    if (err.code === 'gateway_fallback_pay_at_venue') return false;
    if (err.status === 400 || err.status === 401 || err.status === 403) return true;
    if (CREDENTIAL_FAILURE_CODES.has(err.code) || CREDENTIAL_FAILURE_CODES.has(err.code.toUpperCase())) {
      return true;
    }
  }
  const message = err instanceof Error ? err.message.toLowerCase() : '';
  return (
    message.includes('salt key') ||
    message.includes('client secret') ||
    message.includes('oauth') ||
    message.includes('merchant key') ||
    message.includes('checksum') ||
    message.includes('unauthorized') ||
    message.includes('authentication failed') ||
    message.includes('invalid key')
  );
}

/**
 * Auto-switches a venue to Pay at Venue fallback when its PhonePe/Paytm API keys
 * break in production, prevents 500 checkout crashes for players, records an audit log,
 * and emails the venue owner with a direct settings link to re-verify keys.
 */
export async function handleBrokenMerchantGateway(params: {
  venueId: string;
  bookingId?: string | null;
  provider: 'PHONEPE' | 'PAYTM';
  errorCode?: string;
  errorMessage: string;
  sendEmailImpl?: (msg: EmailMessage) => Promise<EmailResult>;
}): Promise<{
  bookingFallbackConfirmed: boolean;
  ownerAlertSent: boolean;
}> {
  const safeError = params.errorMessage.replace(/\s+/g, ' ').trim().slice(0, 240);
  const now = new Date().toISOString();
  let bookingFallbackConfirmed = false;
  let ownerAlertSent = false;

  structuredLog('error', 'merchant_gateway_auto_fallback', {
    venue_id: params.venueId,
    booking_id: params.bookingId ?? null,
    provider: params.provider,
    error_code: params.errorCode ?? 'gateway_error',
  });

  if (!isServiceRoleConfigured()) {
    return { bookingFallbackConfirmed, ownerAlertSent };
  }

  const admin = supabaseAdminClient();

  try {
    await Promise.all([
      admin
        .from('venue_pg_credentials')
        .update({
          is_verified: false,
          last_error: `Auto-paused: ${safeError}`,
          updated_at: now,
        })
        .eq('venue_id', params.venueId),
      admin
        .from('venues')
        .update({
          pg_is_verified: false,
          payment_policy: 'pay_at_venue',
          updated_at: now,
        })
        .eq('id', params.venueId),
    ]);

    if (params.bookingId) {
      const { data: updatedBooking } = await admin
        .from('bookings')
        .update({
          status: 'confirmed',
          payment_method: 'pay_at_venue',
          payment_status: 'pay_at_venue',
          updated_at: now,
        })
        .eq('id', params.bookingId)
        .eq('venue_id', params.venueId)
        .in('status', ['held', 'pending_payment'])
        .select('id')
        .maybeSingle();

      bookingFallbackConfirmed = Boolean(updatedBooking);
    }

    await admin.from('audit_logs').insert({
      action: 'venue.pg_auto_fallback_pay_at_venue',
      entity: 'venues',
      entity_id: params.venueId,
      venue_id: params.venueId,
      metadata: {
        provider: params.provider,
        booking_id: params.bookingId ?? null,
        booking_fallback_confirmed: bookingFallbackConfirmed,
        error_code: params.errorCode ?? 'gateway_error',
        error_summary: safeError,
      },
    });
  } catch {
    // Best-effort DB fallback update; never mask the player-safe fallback response
  }

  try {
    const [{ data: venueRow }, { data: ownerMember }] = await Promise.all([
      admin
        .from('venues')
        .select('name, public_email')
        .eq('id', params.venueId)
        .maybeSingle(),
      admin
        .from('venue_members')
        .select('user_id')
        .eq('venue_id', params.venueId)
        .eq('role', 'owner')
        .limit(1)
        .maybeSingle(),
    ]);

    let ownerEmail =
      typeof (venueRow as { public_email?: string | null } | null)?.public_email === 'string'
        ? (venueRow as { public_email?: string | null }).public_email!.trim()
        : '';

    const ownerUserId = (ownerMember as { user_id?: string | null } | null)?.user_id;
    if (!ownerEmail && ownerUserId) {
      const userRes = await admin.auth.admin.getUserById(ownerUserId).catch(() => null);
      ownerEmail = userRes?.data?.user?.email?.trim() || '';
    }

    if (ownerEmail) {
      const venueName = (venueRow as { name?: string | null } | null)?.name || 'your venue';
      const providerLabel = params.provider === 'PHONEPE' ? 'PhonePe Payment Gateway' : 'Paytm for Business';
      const settingsUrl = `${resolveAppUrl().replace(/\/+$/, '')}/owner/venues/${params.venueId}/settings`;
      const sendEmail = params.sendEmailImpl ?? sendTransactionalEmail;
      const emailRes = await sendEmail({
        to: ownerEmail,
        subject: `Action needed: ${providerLabel} keys failed for ${venueName}`,
        text: [
          `Hello,`,
          ``,
          `BookTurfly detected an API key or authentication error on your ${providerLabel} payment gateway for ${venueName}.`,
          `Error reported: ${safeError}`,
          ``,
          `So players are never blocked from booking slots, BookTurfly automatically switched ${venueName} to Pay at Venue fallback.`,
          `No bookings were lost. Please log in to your Owner Console, update your ${providerLabel} credentials, and click Save and Verify to re-enable direct UPI:`,
          settingsUrl,
          ``,
          `BookTurfly Operations`,
        ].join('\n'),
        idempotencyKey: `pg-fallback:${params.venueId}:${now.slice(0, 13)}`,
      });
      ownerAlertSent = Boolean(emailRes.sent);
    }
  } catch {
    // Email failure must never break fallback checkout
  }

  return { bookingFallbackConfirmed, ownerAlertSent };
}

interface VenuePgRow {
  venue_id: string;
  provider: VenuePaymentProvider;
  merchant_id: string;
  secret_key_encrypted: string;
  salt_index: string;
  environment: GatewayEnvironment;
  is_verified: boolean;
  last_verified_at: string | null;
  last_error: string | null;
  client_id?: string | null;
  client_version?: string | null;
  onboarding_mode?: PhonePeOnboardingMode | null;
  checkout_flow?: PhonePeCheckoutFlow | null;
  webhook_username?: string | null;
  webhook_password_encrypted?: string | null;
}

export async function getVenueGatewaySummary(venueId: string): Promise<VenueGatewaySummary> {
  const partnerCfg = getPhonePePartnerConfig();
  const fallback: VenueGatewaySummary = {
    provider: 'RAZORPAY',
    merchantIdMasked: null,
    clientIdMasked: null,
    clientVersion: '1',
    onboardingMode: 'direct_oauth',
    checkoutFlow: 'standard_v2',
    webhookUsername: null,
    hasWebhookPassword: false,
    saltIndex: '1',
    environment: 'production',
    isVerified: false,
    lastVerifiedAt: null,
    lastError: null,
    hasSecretKey: false,
    partnerConfigured: partnerCfg.configured,
    partnerOnboardingUrl: partnerCfg.onboardingUrl,
  };

  if (!isServiceRoleConfigured()) return fallback;

  try {
    const admin = supabaseAdminClient();
    const [{ data: venueRow }, { data: credRow }] = await Promise.all([
      admin
        .from('venues')
        .select('payment_provider, pg_is_verified')
        .eq('id', venueId)
        .maybeSingle(),
      admin
        .from('venue_pg_credentials')
        .select(
          'venue_id, provider, merchant_id, secret_key_encrypted, salt_index, environment, is_verified, last_verified_at, last_error, client_id, client_version, onboarding_mode, checkout_flow, webhook_username, webhook_password_encrypted'
        )
        .eq('venue_id', venueId)
        .maybeSingle(),
    ]);

    const cred = credRow as VenuePgRow | null;
    const venueProvider =
      (venueRow as { payment_provider?: VenuePaymentProvider } | null)?.payment_provider ||
      cred?.provider ||
      'RAZORPAY';

    if (!cred) {
      return {
        ...fallback,
        provider: venueProvider,
        isVerified: Boolean((venueRow as { pg_is_verified?: boolean } | null)?.pg_is_verified),
      };
    }

    return {
      provider: venueProvider,
      merchantIdMasked: maskMerchantId(cred.merchant_id),
      clientIdMasked: maskMerchantId(cred.client_id),
      clientVersion: cred.client_version || '1',
      onboardingMode: cred.onboarding_mode || (cred.client_id ? 'direct_oauth' : 'legacy_salt'),
      checkoutFlow: cred.checkout_flow || 'standard_v2',
      webhookUsername: cred.webhook_username || null,
      hasWebhookPassword: Boolean(cred.webhook_password_encrypted),
      saltIndex: cred.salt_index || '1',
      environment: cred.environment || 'production',
      isVerified: Boolean(cred.is_verified),
      lastVerifiedAt: cred.last_verified_at,
      lastError: cred.last_error,
      hasSecretKey: Boolean(cred.secret_key_encrypted),
      partnerConfigured: partnerCfg.configured,
      partnerOnboardingUrl: partnerCfg.onboardingUrl,
    };
  } catch {
    return fallback;
  }
}

export async function getVenueSubMerchantPhonePeSummary(
  venueId: string
): Promise<PhonePeSubMerchantSummary> {
  const partnerCfg = getPhonePePartnerConfig();
  const empty: PhonePeSubMerchantSummary = {
    venueId,
    subMerchantId: null,
    legalBusinessName: null,
    businessType: 'proprietorship',
    panMasked: null,
    gstin: null,
    contactName: null,
    contactEmail: null,
    contactPhone: null,
    bankAccountLast4: null,
    bankIfsc: null,
    beneficiaryName: null,
    onboardingStatus: 'not_started',
    onboardingUrl: partnerCfg.onboardingUrl,
    notes: null,
    activatedAt: null,
    updatedAt: null,
  };
  if (!isServiceRoleConfigured()) return empty;
  try {
    const admin = supabaseAdminClient();
    const { data } = await admin
      .from('sub_merchant_phonepe_accounts')
      .select(
        'venue_id, sub_merchant_id, legal_business_name, business_type, pan_masked, gstin, contact_name, contact_email, contact_phone, bank_account_last4, bank_ifsc, beneficiary_name, onboarding_status, onboarding_url, notes, activated_at, updated_at'
      )
      .eq('venue_id', venueId)
      .maybeSingle();
    if (!data) return empty;
    const row = data as Record<string, any>;
    return {
      venueId,
      subMerchantId: row.sub_merchant_id || null,
      legalBusinessName: row.legal_business_name || null,
      businessType: row.business_type || 'proprietorship',
      panMasked: row.pan_masked || null,
      gstin: row.gstin || null,
      contactName: row.contact_name || null,
      contactEmail: row.contact_email || null,
      contactPhone: row.contact_phone || null,
      bankAccountLast4: row.bank_account_last4 || null,
      bankIfsc: row.bank_ifsc || null,
      beneficiaryName: row.beneficiary_name || null,
      onboardingStatus: row.onboarding_status || 'submitted',
      onboardingUrl: row.onboarding_url || partnerCfg.onboardingUrl,
      notes: row.notes || null,
      activatedAt: row.activated_at || null,
      updatedAt: row.updated_at || null,
    };
  } catch {
    return empty;
  }
}

export async function getVenueDecryptedGateway(
  venueId: string,
  options?: { allowDisabled?: boolean; allowUnverified?: boolean; ignoreVenueProvider?: boolean }
): Promise<MerchantGatewayCredentials | null> {
  if (!isServiceRoleConfigured()) return null;
  const admin = supabaseAdminClient();
  const [{ data }, { data: venueData }] = await Promise.all([
    admin
      .from('venue_pg_credentials')
      .select(
        'venue_id, provider, merchant_id, secret_key_encrypted, salt_index, environment, is_verified, client_id, client_version, onboarding_mode, checkout_flow, webhook_username, webhook_password_encrypted'
      )
      .eq('venue_id', venueId)
      .maybeSingle(),
    options?.ignoreVenueProvider
      ? Promise.resolve({ data: null })
      : admin.from('venues').select('payment_provider').eq('id', venueId).maybeSingle(),
  ]);

  const activeVenueProvider = (venueData as { payment_provider?: string } | null)?.payment_provider;
  if (!options?.ignoreVenueProvider && activeVenueProvider === 'RAZORPAY') {
    return null;
  }

  const row = data as VenuePgRow | null;
  if (!row || (!options?.allowUnverified && !row.is_verified)) {
    return null;
  }
  if (row.provider !== 'PHONEPE' && row.provider !== 'PAYTM') {
    return null;
  }
  if (!options?.allowDisabled && !isDirectMerchantProviderEnabled(row.provider)) {
    return null;
  }

  const onboardingMode: PhonePeOnboardingMode =
    row.onboarding_mode || (row.client_id ? 'direct_oauth' : 'legacy_salt');

  if (row.provider === 'PHONEPE' && onboardingMode === 'partner_submerchant') {
    if (!row.merchant_id) return null;
  } else if (row.provider === 'PHONEPE' && onboardingMode === 'direct_oauth') {
    if (!row.client_id || !row.secret_key_encrypted) return null;
  } else if (!row.merchant_id || !row.secret_key_encrypted) {
    return null;
  }

  let secretKey = '';
  if (row.secret_key_encrypted) {
    try {
      secretKey = decryptMerchantSecret(row.secret_key_encrypted);
    } catch {
      if (onboardingMode !== 'partner_submerchant') return null;
    }
  }

  let webhookPassword: string | null = null;
  if (row.webhook_password_encrypted) {
    try {
      webhookPassword = decryptMerchantSecret(row.webhook_password_encrypted);
    } catch {
      webhookPassword = null;
    }
  }

  return {
    venueId: row.venue_id,
    provider: row.provider,
    merchantId: row.merchant_id || row.client_id || '',
    secretKey,
    saltIndex: row.salt_index || '1',
    environment: row.environment || 'production',
    clientId: row.client_id || null,
    clientVersion: row.client_version || '1',
    onboardingMode,
    checkoutFlow: row.checkout_flow || 'standard_v2',
    webhookUsername: row.webhook_username || null,
    webhookPassword,
  };
}

async function executeDirectGatewaySlotPayment(
  activeGateway: MerchantGatewayCredentials,
  params: {
    venueId: string;
    bookingId?: string | null;
    lookupToken?: string | null;
    amountPaise: number;
    description: string;
    internalOrderId: string;
    preferredMode?: 'qr' | 'intent';
    deviceOS?: 'ANDROID' | 'IOS';
    fetchImpl?: typeof fetch;
    sendEmailImpl?: (msg: EmailMessage) => Promise<EmailResult>;
  },
  expirySeconds: number
): Promise<DynamicQrPaymentResult> {
  if (params.bookingId && isServiceRoleConfigured()) {
    try {
      const admin = supabaseAdminClient();
      const minValidIso = new Date(Date.now() + 60_000).toISOString();
      const { data: existingPg } = await admin
        .from('venue_pg_transactions')
        .select(
          'merchant_transaction_id, provider_transaction_id, provider_order_id, qr_string, upi_intent_url, checkout_url, amount_paise, expires_at'
        )
        .eq('booking_id', params.bookingId)
        .eq('venue_id', params.venueId)
        .eq('provider', activeGateway.provider)
        .eq('status', 'created')
        .eq('amount_paise', params.amountPaise)
        .gt('expires_at', minValidIso)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      const row = existingPg as {
        merchant_transaction_id?: string | null;
        provider_transaction_id?: string | null;
        provider_order_id?: string | null;
        qr_string?: string | null;
        upi_intent_url?: string | null;
        checkout_url?: string | null;
        amount_paise?: number | null;
        expires_at?: string | null;
      } | null;

      if (
        row?.merchant_transaction_id &&
        (row.checkout_url || row.qr_string || row.upi_intent_url)
      ) {
        const expEpoch = row.expires_at
          ? Math.floor(Date.parse(row.expires_at) / 1000)
          : Math.floor(Date.now() / 1000) + expirySeconds;
        return {
          provider: activeGateway.provider,
          id: row.merchant_transaction_id,
          merchantTransactionId: row.merchant_transaction_id,
          providerTransactionId: row.provider_transaction_id ?? null,
          providerOrderId: row.provider_order_id ?? null,
          qrString: row.qr_string ?? null,
          upiIntentUrl: row.upi_intent_url ?? null,
          checkoutUrl: row.checkout_url ?? null,
          imageUrl: null,
          status: 'created',
          closeBy: Number.isFinite(expEpoch) ? expEpoch : Math.floor(Date.now() / 1000) + expirySeconds,
          amountPaise: row.amount_paise ?? params.amountPaise,
        };
      }
    } catch {
      // Proceed to create a fresh gateway order cleanly
    }
  }

  const callbackBaseUrl = resolveAppUrl();
  const suffix = Date.now().toString(36).toUpperCase();
  const baseRef = (params.bookingId || params.internalOrderId)
    .replace(/[^A-Za-z0-9]/g, '')
    .slice(0, 14)
    .toUpperCase();
  const merchantTransactionId = `BT_${baseRef}_${suffix}`;

  let result: DynamicQrPaymentResult;
  try {
    result =
      activeGateway.provider === 'PHONEPE'
        ? await createPhonePeDynamicQr({
            credentials: activeGateway,
            bookingId: params.bookingId,
            lookupToken: params.lookupToken,
            merchantTransactionId,
            amountPaise: params.amountPaise,
            description: params.description,
            expirySeconds,
            callbackBaseUrl,
            preferredMode: params.preferredMode,
            deviceOS: params.deviceOS,
            fetchImpl: params.fetchImpl,
          })
        : await createPaytmDynamicQr({
            credentials: activeGateway,
            bookingId: params.bookingId,
            merchantTransactionId,
            amountPaise: params.amountPaise,
            description: params.description,
            expirySeconds,
            callbackBaseUrl,
            fetchImpl: params.fetchImpl,
          });
  } catch (err) {
    if (isMerchantGatewayFallbackError(err)) {
      const fallbackRes = await handleBrokenMerchantGateway({
        venueId: params.venueId,
        bookingId: params.bookingId,
        provider: activeGateway.provider,
        errorCode: err instanceof MerchantGatewayError ? err.code : 'gateway_error',
        errorMessage: err instanceof Error ? err.message : 'Merchant gateway rejected payment init.',
        sendEmailImpl: params.sendEmailImpl,
      });
      throw new MerchantGatewayError(
        'gateway_fallback_pay_at_venue',
        fallbackRes.bookingFallbackConfirmed
          ? 'Direct UPI is temporarily paused for this venue. Your slot is confirmed with Pay at Venue instead, and the venue owner has been alerted.'
          : 'Direct UPI is temporarily paused for this venue. Pay at Venue has been enabled instead, and the venue owner has been alerted.',
        422,
        {
          fallback_to_pay_at_venue: true,
          booking_confirmed_pay_at_venue: fallbackRes.bookingFallbackConfirmed,
          owner_alert_sent: fallbackRes.ownerAlertSent,
          provider: activeGateway.provider,
        }
      );
    }
    throw err;
  }

  if (isServiceRoleConfigured()) {
    const admin = supabaseAdminClient();
    await admin.from('venue_pg_transactions').insert({
      venue_id: params.venueId,
      booking_id: params.bookingId || null,
      provider: activeGateway.provider,
      merchant_transaction_id: result.merchantTransactionId,
      provider_transaction_id: result.providerTransactionId || null,
      provider_order_id: result.providerOrderId || null,
      amount_paise: params.amountPaise,
      currency: 'INR',
      qr_string: result.qrString,
      upi_intent_url: result.upiIntentUrl,
      checkout_url: result.checkoutUrl || null,
      status: 'created',
      expires_at: new Date(result.closeBy * 1000).toISOString(),
    });
  }

  return result;
}

/**
 * Strategy Router for slot-hold Dynamic QR + UPI Intent payments.
 *
 * Routes to the venue's verified PhonePe Payment Gateway or Paytm account,
 * and falls back to Razorpay Partner OAuth when Razorpay is selected. If Razorpay
 * fails due to an OAuth mode/token fault and the venue has a verified PhonePe PG
 * credential, automatically fails over to PhonePe PG so players never hit dead ends.
 */
export async function createVenueSlotPayment(params: {
  venueId: string;
  bookingId?: string | null;
  lookupToken?: string | null;
  amountPaise: number;
  description: string;
  internalOrderId: string;
  closeByMinutes?: number;
  preferredMode?: 'qr' | 'intent';
  deviceOS?: 'ANDROID' | 'IOS';
  fetchImpl?: typeof fetch;
  sendEmailImpl?: (msg: EmailMessage) => Promise<EmailResult>;
}): Promise<DynamicQrPaymentResult> {
  const expirySeconds = Math.max(300, Math.min(900, (params.closeByMinutes ?? 5) * 60));
  const activeGateway = await getVenueDecryptedGateway(params.venueId);

  if (activeGateway) {
    return executeDirectGatewaySlotPayment(activeGateway, params, expirySeconds);
  }

  try {
    const rzpQr = await createSubMerchantDynamicQr({
      venueId: params.venueId,
      amountPaise: params.amountPaise,
      description: params.description,
      closeByMinutes: params.closeByMinutes,
      internalOrderId: params.internalOrderId,
      bookingId: params.bookingId || null,
    });

    return {
      provider: 'RAZORPAY',
      id: rzpQr.id,
      merchantTransactionId: rzpQr.id,
      providerTransactionId: rzpQr.id,
      qrString: null,
      upiIntentUrl: null,
      imageUrl: rzpQr.imageUrl,
      status: 'created',
      closeBy: rzpQr.closeBy,
      amountPaise: rzpQr.amountPaise,
    };
  } catch (rzpErr) {
    if (isRazorpayFatalConnectionError(rzpErr)) {
      const backupGateway = await getVenueDecryptedGateway(params.venueId, {
        ignoreVenueProvider: true,
      });
      if (backupGateway) {
        if (isServiceRoleConfigured()) {
          try {
            const admin = supabaseAdminClient();
            const now = new Date().toISOString();
            await Promise.all([
              admin
                .from('venues')
                .update({
                  payment_provider: backupGateway.provider,
                  pg_is_verified: true,
                  updated_at: now,
                })
                .eq('id', params.venueId),
              admin.from('audit_logs').insert({
                action: 'venue.razorpay_failover_to_direct_pg',
                entity: 'venues',
                entity_id: params.venueId,
                venue_id: params.venueId,
                metadata: {
                  failover_provider: backupGateway.provider,
                  reason: rzpErr instanceof Error ? rzpErr.message.slice(0, 180) : 'razorpay_oauth_error',
                },
              }),
            ]);
          } catch {
            // Non-fatal metadata heal
          }
        }
        return executeDirectGatewaySlotPayment(backupGateway, params, expirySeconds);
      }
    }
    throw rzpErr;
  }
}

/**
 * Shared server-authoritative booking confirmation helper invoked only after
 * signed webhook verification or signed S2S status polling confirms capture.
 */
export async function finalizeGatewayTransaction(params: {
  merchantTransactionId: string;
  provider: 'PHONEPE' | 'PAYTM';
  status: 'captured' | 'failed' | 'expired';
  providerTransactionId?: string | null;
  rawCode?: string | null;
  releaseBooking?: boolean;
}): Promise<{ bookingId: string | null; updated: boolean; releasedBooking: boolean }> {
  if (!isServiceRoleConfigured()) return { bookingId: null, updated: false, releasedBooking: false };
  const admin = supabaseAdminClient();
  const now = new Date().toISOString();

  const { data: tx } = await admin
    .from('venue_pg_transactions')
    .update({
      status: params.status,
      provider_transaction_id: params.providerTransactionId ?? undefined,
      raw_status_code: params.rawCode ?? undefined,
      updated_at: now,
    })
    .eq('merchant_transaction_id', params.merchantTransactionId)
    .eq('provider', params.provider)
    .select('booking_id')
    .maybeSingle();

  const bookingId = (tx as { booking_id?: string | null } | null)?.booking_id ?? null;
  let releasedBooking = false;

  if (params.status === 'captured' && bookingId) {
    await admin
      .from('bookings')
      .update({
        status: 'confirmed',
        payment_status: 'paid',
        payment_method: 'upi',
        payment_expires_at: null,
        ...(params.providerTransactionId
          ? { payment_transaction_id: params.providerTransactionId }
          : {}),
        updated_at: now,
      })
      .eq('id', bookingId)
      .in('status', ['pending_payment', 'held', 'confirmed']);
  } else if (
    (params.status === 'expired' || params.status === 'failed') &&
    params.releaseBooking &&
    bookingId
  ) {
    const { data: released } = await admin
      .from('bookings')
      .update({
        status: 'expired',
        payment_status: 'failed',
        updated_at: now,
      })
      .eq('id', bookingId)
      .in('status', ['pending_payment', 'held'])
      .neq('payment_status', 'paid')
      .select('id')
      .maybeSingle();

    releasedBooking = Boolean(released);
  }

  return { bookingId, updated: Boolean(tx), releasedBooking };
}

/**
 * Poll a PhonePe or Paytm transaction status directly if present in `venue_pg_transactions`.
 * Always verifies live status with PhonePe/Paytm BEFORE releasing an expired hold, so
 * delayed webhooks never release a paid slot.
 */
export async function pollVenueSlotPaymentStatus(
  paymentId: string,
  fetchImpl?: typeof fetch
): Promise<{
  provider: 'PHONEPE' | 'PAYTM';
  paymentId: string;
  orderId: string;
  status: string;
  amountPaise: number;
  currency: string;
  releasedBooking?: boolean;
} | null> {
  if (!isServiceRoleConfigured()) return null;
  const admin = supabaseAdminClient();

  const { data: tx } = await admin
    .from('venue_pg_transactions')
    .select(
      'venue_id, booking_id, provider, merchant_transaction_id, provider_transaction_id, amount_paise, currency, status, created_at, expires_at'
    )
    .or(
      `merchant_transaction_id.eq.${paymentId},provider_transaction_id.eq.${paymentId},provider_order_id.eq.${paymentId}`
    )
    .maybeSingle();

  if (!tx) return null;

  const row = tx as {
    venue_id: string;
    booking_id: string | null;
    provider: 'PHONEPE' | 'PAYTM';
    merchant_transaction_id: string;
    provider_transaction_id: string | null;
    amount_paise: number;
    currency: string;
    status: string;
    created_at?: string | null;
    expires_at?: string | null;
  };

  if (['captured', 'failed', 'expired', 'closed'].includes(row.status)) {
    return {
      provider: row.provider,
      paymentId: row.provider_transaction_id || row.merchant_transaction_id,
      orderId: row.merchant_transaction_id,
      status: row.status,
      amountPaise: row.amount_paise,
      currency: row.currency,
      releasedBooking: false,
    };
  }

  const expiresAtMs = row.expires_at ? Date.parse(row.expires_at) : null;
  const creds = await getVenueDecryptedGateway(row.venue_id, { ignoreVenueProvider: true });
  let live: GatewayStatusResult | null = null;

  if (creds && creds.provider === row.provider) {
    try {
      live =
        row.provider === 'PHONEPE'
          ? await fetchPhonePeTransactionStatus({
              credentials: creds,
              merchantTransactionId: row.merchant_transaction_id,
              fetchImpl,
            })
          : await fetchPaytmTransactionStatus({
              credentials: creds,
              merchantTransactionId: row.merchant_transaction_id,
              fetchImpl,
            });
    } catch {
      live = null;
    }
  }

  const action = evaluateHoldReconciliation({
    providerStatus: live?.status ?? null,
    expiresAtMs: expiresAtMs !== null && Number.isFinite(expiresAtMs) ? expiresAtMs : null,
  });

  if (action === 'confirm_booking' && live) {
    await finalizeGatewayTransaction({
      merchantTransactionId: row.merchant_transaction_id,
      provider: row.provider,
      status: 'captured',
      providerTransactionId: live.providerTransactionId,
      rawCode: live.rawCode,
    });
    return {
      provider: row.provider,
      paymentId: live.providerTransactionId || row.merchant_transaction_id,
      orderId: row.merchant_transaction_id,
      status: 'captured',
      amountPaise: live.amountPaise ?? row.amount_paise,
      currency: row.currency,
      releasedBooking: false,
    };
  }

  if (action === 'release_expired') {
    const terminalStatus: 'failed' | 'expired' = live?.status === 'failed' ? 'failed' : 'expired';
    const finalized = await finalizeGatewayTransaction({
      merchantTransactionId: row.merchant_transaction_id,
      provider: row.provider,
      status: terminalStatus,
      providerTransactionId: live?.providerTransactionId ?? row.provider_transaction_id,
      rawCode: live?.rawCode ?? 'HOLD_EXPIRED_UNPAID',
      releaseBooking: true,
    });
    return {
      provider: row.provider,
      paymentId: live?.providerTransactionId || row.merchant_transaction_id,
      orderId: row.merchant_transaction_id,
      status: terminalStatus,
      amountPaise: live?.amountPaise ?? row.amount_paise,
      currency: row.currency,
      releasedBooking: finalized.releasedBooking,
    };
  }

  return {
    provider: row.provider,
    paymentId: row.provider_transaction_id || row.merchant_transaction_id,
    orderId: row.merchant_transaction_id,
    status: row.status,
    amountPaise: row.amount_paise,
    currency: row.currency,
    releasedBooking: false,
  };
}

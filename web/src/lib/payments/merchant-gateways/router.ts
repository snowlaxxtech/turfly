import 'server-only';
import { resolveAppUrl } from '@/lib/app-url';
import { structuredLog } from '@/lib/analytics/logger';
import { sendTransactionalEmail, type EmailMessage, type EmailResult } from '@/lib/notifications/email';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { createSubMerchantDynamicQr } from '@/lib/payments/razorpay-partner';
import { decryptMerchantSecret } from './crypto';
import { createPhonePeDynamicQr, fetchPhonePeTransactionStatus } from './phonepe';
import { createPaytmDynamicQr, fetchPaytmTransactionStatus } from './paytm';
import {
  isDirectMerchantProviderEnabled,
  maskMerchantId,
  MerchantGatewayError,
  type DynamicQrPaymentResult,
  type GatewayEnvironment,
  type GatewayStatusResult,
  type MerchantGatewayCredentials,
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
  'paytm_qr_failed',
  'KEY_NOT_CONFIGURED',
  'UNAUTHORIZED',
  'BAD_REQUEST',
  'INVALID_CHECKSUM',
  'AUTHORIZATION_FAILED',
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
      const providerLabel = params.provider === 'PHONEPE' ? 'PhonePe Business' : 'Paytm for Business';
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
}

export async function getVenueGatewaySummary(venueId: string): Promise<VenueGatewaySummary> {
  const fallback: VenueGatewaySummary = {
    provider: 'RAZORPAY',
    merchantIdMasked: null,
    saltIndex: '1',
    environment: 'production',
    isVerified: false,
    lastVerifiedAt: null,
    lastError: null,
    hasSecretKey: false,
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
        .select('venue_id, provider, merchant_id, secret_key_encrypted, salt_index, environment, is_verified, last_verified_at, last_error')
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
      saltIndex: cred.salt_index || '1',
      environment: cred.environment || 'production',
      isVerified: Boolean(cred.is_verified),
      lastVerifiedAt: cred.last_verified_at,
      lastError: cred.last_error,
      hasSecretKey: Boolean(cred.secret_key_encrypted),
    };
  } catch {
    return fallback;
  }
}

export async function getVenueDecryptedGateway(
  venueId: string,
  options?: { allowDisabled?: boolean }
): Promise<MerchantGatewayCredentials | null> {
  if (!isServiceRoleConfigured()) return null;
  const admin = supabaseAdminClient();
  const { data } = await admin
    .from('venue_pg_credentials')
    .select('venue_id, provider, merchant_id, secret_key_encrypted, salt_index, environment, is_verified')
    .eq('venue_id', venueId)
    .maybeSingle();

  const row = data as VenuePgRow | null;
  if (!row || !row.is_verified || (row.provider !== 'PHONEPE' && row.provider !== 'PAYTM')) {
    return null;
  }
  if (!options?.allowDisabled && !isDirectMerchantProviderEnabled(row.provider)) {
    return null;
  }
  if (!row.merchant_id || !row.secret_key_encrypted) return null;

  return {
    venueId: row.venue_id,
    provider: row.provider,
    merchantId: row.merchant_id,
    secretKey: decryptMerchantSecret(row.secret_key_encrypted),
    saltIndex: row.salt_index || '1',
    environment: row.environment || 'production',
  };
}

/**
 * Strategy Router for slot-hold Dynamic QR + UPI Intent payments.
 *
 * Routes to the venue's verified PhonePe Business or Paytm for Business account
 * (₹0 UPI fee, direct settlement), and safely falls back to the existing
 * Razorpay Partner integration when not configured or when Razorpay is selected.
 */
export async function createVenueSlotPayment(params: {
  venueId: string;
  bookingId?: string | null;
  amountPaise: number;
  description: string;
  internalOrderId: string;
  closeByMinutes?: number;
  fetchImpl?: typeof fetch;
  sendEmailImpl?: (msg: EmailMessage) => Promise<EmailResult>;
}): Promise<DynamicQrPaymentResult> {
  const expirySeconds = Math.max(120, Math.min(900, (params.closeByMinutes ?? 10) * 60));
  const activeGateway = await getVenueDecryptedGateway(params.venueId);

  if (activeGateway) {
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
              merchantTransactionId,
              amountPaise: params.amountPaise,
              description: params.description,
              expirySeconds,
              callbackBaseUrl,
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
        amount_paise: params.amountPaise,
        currency: 'INR',
        qr_string: result.qrString,
        upi_intent_url: result.upiIntentUrl,
        status: 'created',
        expires_at: new Date(result.closeBy * 1000).toISOString(),
      });
    }

    return result;
  }

  // Fallback: existing Razorpay Partner Dynamic QR integration stays untouched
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
      .update({ status: 'confirmed', payment_status: 'paid', updated_at: now })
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
    .or(`merchant_transaction_id.eq.${paymentId},provider_transaction_id.eq.${paymentId}`)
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
  const creds = await getVenueDecryptedGateway(row.venue_id);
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

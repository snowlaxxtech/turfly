import 'server-only';
import { createHash } from 'node:crypto';
import { computePhonePeChecksum, computePhonePeStatusChecksum } from './crypto';
import {
  getPhonePePartnerConfig,
  MerchantGatewayError,
  type DynamicQrPaymentInput,
  type DynamicQrPaymentResult,
  type GatewayEnvironment,
  type GatewayStatusResult,
  type GatewayTestResult,
  type MerchantGatewayCredentials,
  type PhonePeOnboardingMode,
} from './types';

// PhonePe PG v2 official endpoints
const PHONEPE_PG_PROD_AUTH_URL = 'https://api.phonepe.com/apis/identity-manager/v1/oauth/token';
const PHONEPE_PG_PROD_BASE = 'https://api.phonepe.com/apis/pg';
const PHONEPE_PG_SANDBOX_AUTH_URL = 'https://api-preprod.phonepe.com/apis/pg-sandbox/v1/oauth/token';
const PHONEPE_PG_SANDBOX_BASE = 'https://api-preprod.phonepe.com/apis/pg-sandbox';

// Legacy Hermes endpoint retained only for `legacy_salt` backward compatibility
const PHONEPE_LEGACY_PROD_BASE = 'https://api.phonepe.com/apis/hermes';
const REQUEST_TIMEOUT_MS = 12_000;
const TOKEN_REFRESH_BUFFER_SEC = 60;
const MIN_V2_EXPIRE_SECONDS = 300;
const MAX_V2_EXPIRE_SECONDS = 3600;

interface CachedOAuthToken {
  accessToken: string;
  expiresAtSec: number;
}

const oauthTokenCache = new Map<string, CachedOAuthToken>();

export function clearPhonePeOAuthTokenCache(): void {
  oauthTokenCache.clear();
}

export function resolvePhonePeMode(credentials: MerchantGatewayCredentials): PhonePeOnboardingMode {
  if (credentials.onboardingMode === 'partner_submerchant') {
    return 'partner_submerchant';
  }
  if (credentials.onboardingMode === 'legacy_salt') {
    return 'legacy_salt';
  }
  if (credentials.clientId && credentials.clientId.trim().length > 0) {
    return 'direct_oauth';
  }
  return 'legacy_salt';
}

function pgAuthUrlFor(env: GatewayEnvironment): string {
  return env === 'sandbox' ? PHONEPE_PG_SANDBOX_AUTH_URL : PHONEPE_PG_PROD_AUTH_URL;
}

function pgApiBaseUrlFor(env: GatewayEnvironment): string {
  return env === 'sandbox' ? PHONEPE_PG_SANDBOX_BASE : PHONEPE_PG_PROD_BASE;
}

function resolveOAuthInputs(credentials: MerchantGatewayCredentials): {
  clientId: string;
  clientSecret: string;
  clientVersion: string;
  environment: GatewayEnvironment;
  subMerchantId: string | null;
} {
  const mode = resolvePhonePeMode(credentials);
  if (mode === 'partner_submerchant') {
    const partner = getPhonePePartnerConfig();
    if (!partner.configured) {
      throw new MerchantGatewayError(
        'PHONEPE_PARTNER_NOT_CONFIGURED',
        'BookTurfly PhonePe Partner OAuth keys are not configured on the server yet. Connect direct PhonePe PG Client ID & Client Secret or set PHONEPE_PARTNER_CLIENT_ID / PHONEPE_PARTNER_CLIENT_SECRET.',
        503
      );
    }
    const subMid = (credentials.merchantId || '').trim();
    if (!subMid) {
      throw new MerchantGatewayError(
        'SUBMERCHANT_ID_MISSING',
        'Sub-Merchant MID (X-MERCHANT-ID) is required for PhonePe Partner mode.',
        400
      );
    }
    return {
      clientId: partner.clientId,
      clientSecret: partner.clientSecret,
      clientVersion: partner.clientVersion,
      environment: partner.environment,
      subMerchantId: subMid,
    };
  }

  const clientId = (credentials.clientId || '').trim();
  const clientSecret = (credentials.secretKey || '').trim();
  const clientVersion = (credentials.clientVersion || credentials.saltIndex || '1').trim() || '1';
  if (!clientId || !clientSecret) {
    throw new MerchantGatewayError(
      'KEY_NOT_CONFIGURED',
      'PhonePe PG Client ID and Client Secret are required.',
      400
    );
  }
  return {
    clientId,
    clientSecret,
    clientVersion,
    environment: credentials.environment,
    subMerchantId: null,
  };
}

/**
 * Step 1 of PhonePe PG v2: Obtain & cache OAuth `O-Bearer` authorization token.
 * Endpoint: `POST /v1/oauth/token` (`application/x-www-form-urlencoded`).
 */
export async function fetchPhonePeOAuthToken(params: {
  clientId: string;
  clientSecret: string;
  clientVersion: string;
  environment: GatewayEnvironment;
  fetchImpl?: typeof fetch;
}): Promise<string> {
  const { clientId, clientSecret, clientVersion, environment, fetchImpl = fetch } = params;
  const secretFingerprint = createHash('sha256').update(clientSecret, 'utf8').digest('hex').slice(0, 12);
  const cacheKey = `${environment}:${clientId}:${clientVersion}:${secretFingerprint}`;
  const nowSec = Math.floor(Date.now() / 1000);

  const cached = oauthTokenCache.get(cacheKey);
  if (cached && cached.expiresAtSec - TOKEN_REFRESH_BUFFER_SEC > nowSec) {
    return cached.accessToken;
  }

  const body = new URLSearchParams({
    client_id: clientId,
    client_version: clientVersion,
    client_secret: clientSecret,
    grant_type: 'client_credentials',
  });

  const response = await fetchImpl(pgAuthUrlFor(environment), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: body.toString(),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  const data = (await response.json().catch(() => ({}))) as {
    access_token?: string;
    expires_at?: number;
    session_expires_at?: number;
    code?: string;
    message?: string;
    error?: string;
    error_description?: string;
  };

  const accessToken = typeof data.access_token === 'string' ? data.access_token.trim() : '';
  if (!response.ok || !accessToken) {
    throw new MerchantGatewayError(
      data.code || data.error || 'AUTHORIZATION_FAILED',
      data.message ||
        data.error_description ||
        'PhonePe PG rejected OAuth token generation. Check your Client ID, Client Secret, Client Version, and Environment (Production vs Sandbox).',
      response.status >= 400 && response.status < 500 ? 401 : 502
    );
  }

  const rawExpires = data.expires_at || data.session_expires_at || nowSec + 900;
  // Normalize in case a sandbox response ever returns epoch milliseconds
  const expiresAtSec = rawExpires > 9_999_999_999 ? Math.floor(rawExpires / 1000) : rawExpires;

  oauthTokenCache.set(cacheKey, {
    accessToken,
    expiresAtSec: Math.max(nowSec + 120, expiresAtSec),
  });

  return accessToken;
}

function buildPgHeaders(accessToken: string, subMerchantId: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Authorization: `O-Bearer ${accessToken}`,
  };
  if (subMerchantId) {
    headers['X-MERCHANT-ID'] = subMerchantId;
  }
  return headers;
}

function buildRedirectUrl(input: DynamicQrPaymentInput): string {
  const cleanBase = input.callbackBaseUrl.replace(/\/+$/, '');
  if (!input.bookingId) {
    return cleanBase;
  }
  const qs = new URLSearchParams();
  if (input.lookupToken) {
    qs.set('token', input.lookupToken);
  }
  qs.set('phonepe_order', input.merchantTransactionId);
  return `${cleanBase}/checkout/${encodeURIComponent(input.bookingId)}?${qs.toString()}`;
}

/**
 * PhonePe PG v2 Standard Checkout (`POST /checkout/v2/pay`)
 * Strictly restricts payment modes to ONLY `UPI_INTENT` and `UPI_QR` (Dynamic QR).
 */
async function createPhonePeStandardV2Order(
  input: DynamicQrPaymentInput,
  auth: {
    accessToken: string;
    environment: GatewayEnvironment;
    subMerchantId: string | null;
  }
): Promise<DynamicQrPaymentResult> {
  const {
    credentials,
    bookingId,
    merchantTransactionId,
    amountPaise,
    description,
    expirySeconds,
    fetchImpl = fetch,
  } = input;

  const expireAfter = Math.max(
    MIN_V2_EXPIRE_SECONDS,
    Math.min(MAX_V2_EXPIRE_SECONDS, expirySeconds || 300)
  );
  const redirectUrl = buildRedirectUrl(input);

  const payload = {
    merchantOrderId: merchantTransactionId,
    amount: amountPaise,
    expireAfter,
    metaInfo: {
      udf1: credentials.venueId,
      udf2: bookingId || merchantTransactionId,
      udf3: resolvePhonePeMode(credentials),
    },
    paymentFlow: {
      type: 'PG_CHECKOUT',
      message: (description || 'BookTurfly slot booking').slice(0, 100),
      merchantUrls: {
        redirectUrl,
      },
      paymentModeConfig: {
        enabledPaymentModes:
          input.preferredMode === 'qr'
            ? [{ type: 'UPI_QR' }]
            : input.preferredMode === 'intent'
              ? [{ type: 'UPI_INTENT' }]
              : [{ type: 'UPI_INTENT' }, { type: 'UPI_QR' }],
      },
    },
  };

  const response = await fetchImpl(`${pgApiBaseUrlFor(auth.environment)}/checkout/v2/pay`, {
    method: 'POST',
    headers: buildPgHeaders(auth.accessToken, auth.subMerchantId),
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  const data = (await response.json().catch(() => ({}))) as {
    orderId?: string;
    state?: string;
    expireAt?: number;
    redirectUrl?: string;
    code?: string;
    message?: string;
  };

  const checkoutUrl = typeof data.redirectUrl === 'string' ? data.redirectUrl.trim() : '';
  if (!response.ok || !checkoutUrl) {
    throw new MerchantGatewayError(
      data.code || 'phonepe_pg_order_failed',
      data.message || 'PhonePe PG rejected the UPI order creation request.',
      response.status >= 400 && response.status < 500 ? response.status : 502
    );
  }

  const closeBy = data.expireAt
    ? Math.floor((data.expireAt > 9_999_999_999 ? data.expireAt / 1000 : data.expireAt))
    : Math.floor(Date.now() / 1000) + expireAfter;

  return {
    provider: 'PHONEPE',
    id: merchantTransactionId,
    merchantTransactionId,
    providerTransactionId: data.orderId || null,
    providerOrderId: data.orderId || null,
    qrString: null,
    upiIntentUrl: null,
    checkoutUrl,
    imageUrl: null,
    status: 'created',
    closeBy,
    amountPaise,
  };
}

/**
 * PhonePe PG v2 Custom Checkout (`POST /payments/v2/pay`)
 * Returns raw `qrData` (for `UPI_QR`) or `intentUrl` (for `UPI_INTENT`) directly when
 * Custom Checkout S2S is enabled on the merchant/partner MID; gracefully falls back to
 * Standard Checkout v2 (`/checkout/v2/pay`) if Custom Checkout is not enabled on the MID.
 */
async function createPhonePeCustomV2Order(
  input: DynamicQrPaymentInput,
  auth: {
    accessToken: string;
    environment: GatewayEnvironment;
    subMerchantId: string | null;
  }
): Promise<DynamicQrPaymentResult> {
  const {
    credentials,
    bookingId,
    merchantTransactionId,
    amountPaise,
    expirySeconds,
    preferredMode = 'qr',
    deviceOS = 'ANDROID',
    fetchImpl = fetch,
  } = input;

  const expireAfter = Math.max(
    MIN_V2_EXPIRE_SECONDS,
    Math.min(MAX_V2_EXPIRE_SECONDS, expirySeconds || 300)
  );

  const isIntent = preferredMode === 'intent';
  const payload: Record<string, unknown> = {
    merchantOrderId: merchantTransactionId,
    amount: amountPaise,
    expireAfter,
    metaInfo: {
      udf1: credentials.venueId,
      udf2: bookingId || merchantTransactionId,
      udf3: resolvePhonePeMode(credentials),
    },
    paymentFlow: {
      type: 'PG_CHECKOUT',
      paymentMode: isIntent
        ? {
            type: 'UPI_INTENT',
            targetApp: 'PHONEPE',
          }
        : {
            type: 'UPI_QR',
          },
    },
    ...(isIntent
      ? {
          deviceContext: {
            deviceOS,
            ...(deviceOS === 'IOS' ? { merchantCallBackScheme: 'https' } : {}),
          },
        }
      : {}),
  };

  const response = await fetchImpl(`${pgApiBaseUrlFor(auth.environment)}/payments/v2/pay`, {
    method: 'POST',
    headers: buildPgHeaders(auth.accessToken, auth.subMerchantId),
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  const data = (await response.json().catch(() => ({}))) as {
    orderId?: string;
    state?: string;
    expireAt?: number;
    intentUrl?: string;
    qrData?: string;
    redirectUrl?: string;
    code?: string;
    message?: string;
    data?: {
      orderId?: string;
      transactionId?: string;
      paymentInstrument?: {
        intentUrl?: string;
        qrData?: string;
      };
    };
  };

  const qrString = (
    data.qrData ||
    data.data?.paymentInstrument?.qrData ||
    ''
  ).trim();
  const intentUrl = (
    data.intentUrl ||
    data.data?.paymentInstrument?.intentUrl ||
    (qrString.startsWith('upi://') ? qrString : '')
  ).trim();
  const redirectUrl = (data.redirectUrl || '').trim();

  if (response.ok && (qrString || intentUrl || redirectUrl)) {
    const orderId = data.orderId || data.data?.orderId || data.data?.transactionId || null;
    const closeBy = data.expireAt
      ? Math.floor((data.expireAt > 9_999_999_999 ? data.expireAt / 1000 : data.expireAt))
      : Math.floor(Date.now() / 1000) + expireAfter;

    return {
      provider: 'PHONEPE',
      id: merchantTransactionId,
      merchantTransactionId,
      providerTransactionId: orderId,
      providerOrderId: orderId,
      qrString: qrString || (intentUrl.startsWith('upi://') ? intentUrl : null),
      upiIntentUrl: intentUrl || null,
      checkoutUrl: redirectUrl || null,
      imageUrl: null,
      status: 'created',
      closeBy,
      amountPaise,
    };
  }

  // Transparent fallback to Standard Checkout v2 if Custom Checkout isn't enabled on this MID
  return createPhonePeStandardV2Order(input, auth);
}

// =============================================================================
// Legacy V1/V3 Salt-Checksum Fallback (`onboardingMode === 'legacy_salt'`)
// =============================================================================

function legacyPhonePeApiVersion(): string {
  const configured = (process.env.PHONEPE_API_VERSION || 'v3').trim();
  return /^v\d+$/i.test(configured) ? configured : 'v3';
}

function legacyBaseUrlFor(env: GatewayEnvironment): string {
  return env === 'sandbox' ? PHONEPE_PG_SANDBOX_BASE : PHONEPE_LEGACY_PROD_BASE;
}

async function createLegacyPhonePeDynamicQr(
  input: DynamicQrPaymentInput
): Promise<DynamicQrPaymentResult> {
  const {
    credentials,
    bookingId,
    merchantTransactionId,
    amountPaise,
    expirySeconds,
    callbackBaseUrl,
    fetchImpl = fetch,
  } = input;

  const callbackUrl = `${callbackBaseUrl.replace(/\/+$/, '')}/api/webhooks/phonepe/${credentials.venueId}`;
  const payload = {
    merchantId: credentials.merchantId,
    transactionId: merchantTransactionId,
    merchantOrderId: bookingId || merchantTransactionId,
    amount: amountPaise,
    expiresIn: expirySeconds,
    storeId: credentials.venueId.replace(/-/g, '').slice(0, 24),
    terminalId: 'BOOKTURFLY_WEB',
  };

  const endpoint = `/${legacyPhonePeApiVersion()}/qr/init`;
  const base64Payload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64');
  const checksum = computePhonePeChecksum(
    base64Payload,
    endpoint,
    credentials.secretKey,
    credentials.saltIndex
  );

  const response = await fetchImpl(`${legacyBaseUrlFor(credentials.environment)}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-VERIFY': checksum,
      'X-CALLBACK-URL': callbackUrl,
      'X-PROVIDER-ID': 'BOOKTURFLY',
    },
    body: JSON.stringify({ request: base64Payload }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  const data = (await response.json().catch(() => ({}))) as {
    success?: boolean;
    code?: string;
    message?: string;
    data?: {
      qrString?: string;
      transactionId?: string;
      amount?: number;
    };
  };

  const qrString = typeof data.data?.qrString === 'string' ? data.data.qrString.trim() : '';
  if (!response.ok || !data.success || !qrString) {
    throw new MerchantGatewayError(
      data.code || 'phonepe_qr_failed',
      data.message || 'PhonePe rejected the Dynamic QR request. Check your credentials.',
      response.status >= 400 && response.status < 500 ? 400 : 502
    );
  }

  return {
    provider: 'PHONEPE',
    id: merchantTransactionId,
    merchantTransactionId,
    providerTransactionId: data.data?.transactionId || null,
    qrString,
    upiIntentUrl: qrString.startsWith('upi://') ? qrString : null,
    checkoutUrl: null,
    imageUrl: null,
    status: 'created',
    closeBy: Math.floor(Date.now() / 1000) + expirySeconds,
    amountPaise,
  };
}

async function fetchLegacyPhonePeTransactionStatus(params: {
  credentials: MerchantGatewayCredentials;
  merchantTransactionId: string;
  fetchImpl?: typeof fetch;
}): Promise<GatewayStatusResult> {
  const { credentials, merchantTransactionId, fetchImpl = fetch } = params;
  const endpoint = `/${legacyPhonePeApiVersion()}/transaction/${encodeURIComponent(
    credentials.merchantId
  )}/${encodeURIComponent(merchantTransactionId)}/status`;
  const checksum = computePhonePeStatusChecksum(
    endpoint,
    credentials.secretKey,
    credentials.saltIndex
  );

  const response = await fetchImpl(`${legacyBaseUrlFor(credentials.environment)}${endpoint}`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'X-VERIFY': checksum,
      'X-MERCHANT-ID': credentials.merchantId,
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  const data = (await response.json().catch(() => ({}))) as {
    success?: boolean;
    code?: string;
    data?: {
      transactionId?: string;
      providerReferenceId?: string;
      amount?: number;
      paymentState?: string;
    };
  };

  const code = (data.code || '').toUpperCase();
  const state = (data.data?.paymentState || '').toUpperCase();

  let status: GatewayStatusResult['status'] = 'pending';
  if (code === 'PAYMENT_SUCCESS' || state === 'COMPLETED') {
    status = 'captured';
  } else if (code === 'PAYMENT_EXPIRED' || state === 'EXPIRED') {
    status = 'expired';
  } else if (
    code === 'PAYMENT_ERROR' ||
    code === 'PAYMENT_DECLINED' ||
    code === 'TRANSACTION_NOT_FOUND' ||
    state === 'FAILED'
  ) {
    status = 'failed';
  }

  return {
    provider: 'PHONEPE',
    merchantTransactionId,
    providerTransactionId: data.data?.providerReferenceId || data.data?.transactionId || null,
    status,
    rawCode: data.code || data.data?.paymentState || null,
    amountPaise: typeof data.data?.amount === 'number' ? data.data.amount : null,
  };
}

// =============================================================================
// Public PhonePe PG v2 Entry Points
// =============================================================================

export async function createPhonePeDynamicQr(
  input: DynamicQrPaymentInput
): Promise<DynamicQrPaymentResult> {
  const mode = resolvePhonePeMode(input.credentials);
  if (mode === 'legacy_salt') {
    return createLegacyPhonePeDynamicQr(input);
  }

  const oauthInputs = resolveOAuthInputs(input.credentials);
  const accessToken = await fetchPhonePeOAuthToken({
    ...oauthInputs,
    fetchImpl: input.fetchImpl,
  });

  const auth = {
    accessToken,
    environment: oauthInputs.environment,
    subMerchantId: oauthInputs.subMerchantId,
  };

  if (input.credentials.checkoutFlow === 'custom_v2') {
    return createPhonePeCustomV2Order(input, auth);
  }

  return createPhonePeStandardV2Order(input, auth);
}

/**
 * PhonePe PG v2 Order Status API:
 * `GET /checkout/v2/order/{merchantOrderId}/status?details=false`
 */
export async function fetchPhonePeTransactionStatus(params: {
  credentials: MerchantGatewayCredentials;
  merchantTransactionId: string;
  fetchImpl?: typeof fetch;
}): Promise<GatewayStatusResult> {
  const mode = resolvePhonePeMode(params.credentials);
  if (mode === 'legacy_salt') {
    return fetchLegacyPhonePeTransactionStatus(params);
  }

  const { merchantTransactionId, fetchImpl = fetch } = params;
  const oauthInputs = resolveOAuthInputs(params.credentials);
  const accessToken = await fetchPhonePeOAuthToken({
    ...oauthInputs,
    fetchImpl,
  });

  const url = `${pgApiBaseUrlFor(oauthInputs.environment)}/checkout/v2/order/${encodeURIComponent(
    merchantTransactionId
  )}/status?details=false`;

  const response = await fetchImpl(url, {
    method: 'GET',
    headers: buildPgHeaders(accessToken, oauthInputs.subMerchantId),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  const data = (await response.json().catch(() => ({}))) as {
    orderId?: string;
    state?: string;
    amount?: number;
    expireAt?: number;
    code?: string;
    message?: string;
    paymentDetails?: Array<{
      paymentMode?: string;
      transactionId?: string;
      amount?: number;
      state?: string;
    }>;
  };

  const rootState = (data.state || '').toUpperCase();
  const rawCode = (data.code || rootState || '').toUpperCase();
  const latestAttempt = Array.isArray(data.paymentDetails) ? data.paymentDetails[0] : undefined;
  const expireAtSec = data.expireAt
    ? Math.floor(data.expireAt > 9_999_999_999 ? data.expireAt / 1000 : data.expireAt)
    : null;
  const nowSec = Math.floor(Date.now() / 1000);

  let status: GatewayStatusResult['status'] = 'pending';
  if (rootState === 'COMPLETED') {
    status = 'captured';
  } else if (rootState === 'FAILED' || rawCode === 'ORDER_NOT_FOUND' || rawCode === 'TRANSACTION_NOT_FOUND') {
    status = 'failed';
  } else if (rootState === 'EXPIRED' || (rootState === 'PENDING' && expireAtSec !== null && nowSec >= expireAtSec)) {
    status = 'expired';
  }

  return {
    provider: 'PHONEPE',
    merchantTransactionId,
    providerTransactionId: latestAttempt?.transactionId || data.orderId || null,
    providerOrderId: data.orderId || null,
    status,
    rawCode: data.state || data.code || null,
    amountPaise: typeof data.amount === 'number' ? data.amount : latestAttempt?.amount ?? null,
  };
}

/**
 * PhonePe PG v2 Refund Initiation (`POST /payments/v2/refund`)
 */
export async function initiatePhonePePgRefund(params: {
  credentials: MerchantGatewayCredentials;
  merchantRefundId: string;
  originalMerchantOrderId: string;
  amountPaise: number;
  fetchImpl?: typeof fetch;
}): Promise<{ refundId: string | null; state: string }> {
  const { credentials, merchantRefundId, originalMerchantOrderId, amountPaise, fetchImpl = fetch } =
    params;
  const oauthInputs = resolveOAuthInputs(credentials);
  const accessToken = await fetchPhonePeOAuthToken({
    ...oauthInputs,
    fetchImpl,
  });

  const response = await fetchImpl(`${pgApiBaseUrlFor(oauthInputs.environment)}/payments/v2/refund`, {
    method: 'POST',
    headers: buildPgHeaders(accessToken, oauthInputs.subMerchantId),
    body: JSON.stringify({
      merchantRefundId,
      originalMerchantOrderId,
      amount: amountPaise,
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  const data = (await response.json().catch(() => ({}))) as {
    refundId?: string;
    state?: string;
    code?: string;
    message?: string;
  };

  if (!response.ok) {
    throw new MerchantGatewayError(
      data.code || 'phonepe_refund_failed',
      data.message || 'PhonePe PG rejected the refund request.',
      response.status >= 400 && response.status < 500 ? response.status : 502
    );
  }

  return {
    refundId: data.refundId || null,
    state: (data.state || 'PENDING').toUpperCase(),
  };
}

export async function testPhonePeCredentials(params: {
  credentials: MerchantGatewayCredentials;
  callbackBaseUrl: string;
  fetchImpl?: typeof fetch;
}): Promise<GatewayTestResult> {
  try {
    const mode = resolvePhonePeMode(params.credentials);
    const result = await createPhonePeDynamicQr({
      credentials: params.credentials,
      merchantTransactionId: `BTTEST_${Date.now().toString(36).toUpperCase()}`,
      amountPaise: 100, // ₹1 live order verification (no payment required)
      description: 'BookTurfly ₹1 PhonePe PG v2 verification',
      expirySeconds: mode === 'legacy_salt' ? 60 : 300,
      callbackBaseUrl: params.callbackBaseUrl,
      fetchImpl: params.fetchImpl,
    });

    const verifiedOk = Boolean(result.checkoutUrl || result.qrString || result.upiIntentUrl);
    return {
      ok: verifiedOk,
      provider: 'PHONEPE',
      qrString: result.qrString || undefined,
      checkoutUrl: result.checkoutUrl || undefined,
      providerOrderId: result.providerOrderId || undefined,
      message:
        mode === 'partner_submerchant'
          ? 'PhonePe PG Partner Sub-Merchant (X-MERCHANT-ID) verified with a live ₹1 UPI order check.'
          : mode === 'direct_oauth'
            ? 'PhonePe Payment Gateway (PG v2 OAuth) verified with a live ₹1 UPI Intent + Dynamic QR order check.'
            : 'PhonePe connection verified with a live ₹1 Dynamic QR test.',
    };
  } catch (err) {
    return {
      ok: false,
      provider: 'PHONEPE',
      message:
        err instanceof Error
          ? err.message
          : 'Could not verify PhonePe PG credentials. Check Client ID, Client Secret, Client Version, and Environment.',
    };
  }
}

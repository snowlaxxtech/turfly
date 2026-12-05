import 'server-only';
import { computePhonePeChecksum, computePhonePeStatusChecksum } from './crypto';
import {
  MerchantGatewayError,
  type DynamicQrPaymentInput,
  type DynamicQrPaymentResult,
  type GatewayStatusResult,
  type GatewayTestResult,
  type MerchantGatewayCredentials,
} from './types';

const PHONEPE_PROD_BASE = 'https://api.phonepe.com/apis/hermes';
const PHONEPE_SANDBOX_BASE = 'https://api-preprod.phonepe.com/apis/pg-sandbox';
const REQUEST_TIMEOUT_MS = 12_000;

function phonePeApiVersion(): string {
  const configured = (process.env.PHONEPE_API_VERSION || 'v3').trim();
  return /^v\d+$/i.test(configured) ? configured : 'v3';
}

function qrInitEndpoint(): string {
  return `/${phonePeApiVersion()}/qr/init`;
}

function statusEndpoint(merchantId: string, merchantTransactionId: string): string {
  return `/${phonePeApiVersion()}/transaction/${encodeURIComponent(merchantId)}/${encodeURIComponent(merchantTransactionId)}/status`;
}

function baseUrlFor(env: MerchantGatewayCredentials['environment']): string {
  return env === 'sandbox' ? PHONEPE_SANDBOX_BASE : PHONEPE_PROD_BASE;
}

export async function createPhonePeDynamicQr(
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

  const endpoint = qrInitEndpoint();
  const base64Payload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64');
  const checksum = computePhonePeChecksum(
    base64Payload,
    endpoint,
    credentials.secretKey,
    credentials.saltIndex
  );

  const response = await fetchImpl(`${baseUrlFor(credentials.environment)}${endpoint}`, {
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
      data.message || 'PhonePe rejected the Dynamic QR request. Check your Merchant ID, Salt Key, and Salt Index.',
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
    imageUrl: null,
    status: 'created',
    closeBy: Math.floor(Date.now() / 1000) + expirySeconds,
    amountPaise,
  };
}

export async function fetchPhonePeTransactionStatus(params: {
  credentials: MerchantGatewayCredentials;
  merchantTransactionId: string;
  fetchImpl?: typeof fetch;
}): Promise<GatewayStatusResult> {
  const { credentials, merchantTransactionId, fetchImpl = fetch } = params;
  const endpoint = statusEndpoint(credentials.merchantId, merchantTransactionId);
  const checksum = computePhonePeStatusChecksum(
    endpoint,
    credentials.secretKey,
    credentials.saltIndex
  );

  const response = await fetchImpl(`${baseUrlFor(credentials.environment)}${endpoint}`, {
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

export async function testPhonePeCredentials(params: {
  credentials: MerchantGatewayCredentials;
  callbackBaseUrl: string;
  fetchImpl?: typeof fetch;
}): Promise<GatewayTestResult> {
  try {
    const result = await createPhonePeDynamicQr({
      credentials: params.credentials,
      merchantTransactionId: `BTTEST_${Date.now().toString(36).toUpperCase()}`,
      amountPaise: 100, // ₹1 test QR (no payment required)
      description: 'BookTurfly ₹1 connection verification',
      expirySeconds: 60,
      callbackBaseUrl: params.callbackBaseUrl,
      fetchImpl: params.fetchImpl,
    });
    return {
      ok: Boolean(result.qrString),
      provider: 'PHONEPE',
      qrString: result.qrString || undefined,
      message: 'PhonePe Business connection verified with a live ₹1 Dynamic QR test.',
    };
  } catch (err) {
    return {
      ok: false,
      provider: 'PHONEPE',
      message:
        err instanceof Error
          ? err.message
          : 'Could not verify PhonePe credentials. Check Merchant ID, Salt Key, and Salt Index.',
    };
  }
}

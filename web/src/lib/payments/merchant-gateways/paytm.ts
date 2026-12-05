import 'server-only';
import { generatePaytmSignature } from './crypto';
import {
  MerchantGatewayError,
  type DynamicQrPaymentInput,
  type DynamicQrPaymentResult,
  type GatewayStatusResult,
  type GatewayTestResult,
  type MerchantGatewayCredentials,
} from './types';

const PAYTM_PROD_BASE = 'https://securegw.paytm.in';
const PAYTM_SANDBOX_BASE = 'https://securegw-stage.paytm.in';
const QR_CREATE_ENDPOINT = '/paymentservices/qr/create';
const REQUEST_TIMEOUT_MS = 12_000;

function paytmHeadVersion(): string {
  const configured = (process.env.PAYTM_API_VERSION || 'v1').trim();
  return /^v\d+$/i.test(configured) ? configured : 'v1';
}

function orderStatusEndpoint(): string {
  const configured = (process.env.PAYTM_ORDER_STATUS_VERSION || 'v3').trim();
  const version = /^v\d+$/i.test(configured) ? configured : 'v3';
  return `/${version}/order/status`;
}

function baseUrlFor(env: MerchantGatewayCredentials['environment']): string {
  return env === 'sandbox' ? PAYTM_SANDBOX_BASE : PAYTM_PROD_BASE;
}

export async function createPaytmDynamicQr(
  input: DynamicQrPaymentInput
): Promise<DynamicQrPaymentResult> {
  const {
    credentials,
    merchantTransactionId,
    amountPaise,
    description,
    expirySeconds,
    callbackBaseUrl,
    fetchImpl = fetch,
  } = input;

  const callbackUrl = `${callbackBaseUrl.replace(/\/+$/, '')}/api/webhooks/paytm/${credentials.venueId}`;
  const expiresAtDate = new Date(Date.now() + expirySeconds * 1000);
  const body = {
    mid: credentials.merchantId,
    orderId: merchantTransactionId,
    amount: (amountPaise / 100).toFixed(2),
    businessType: 'UPI_QR_CODE',
    posId: `TURF_${credentials.venueId.replace(/-/g, '').slice(0, 16)}`,
    orderDescription: description.slice(0, 100),
    expiryDate: expiresAtDate.toISOString(),
    callbackUrl,
  };

  let signature: string;
  try {
    signature = generatePaytmSignature(JSON.stringify(body), credentials.secretKey);
  } catch (err) {
    throw new MerchantGatewayError(
      'paytm_invalid_key',
      err instanceof Error
        ? err.message
        : 'Paytm Merchant Key must be 16, 24, or 32 characters long.',
      400
    );
  }

  const response = await fetchImpl(`${baseUrlFor(credentials.environment)}${QR_CREATE_ENDPOINT}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      body,
      head: {
        version: paytmHeadVersion(),
        clientId: 'C11',
        signature,
      },
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  const data = (await response.json().catch(() => ({}))) as {
    body?: {
      resultInfo?: { resultStatus?: string; resultCode?: string; resultMsg?: string };
      qrCodeId?: string;
      qrData?: string;
      image?: string;
    };
  };

  const resultStatus = (data.body?.resultInfo?.resultStatus || '').toUpperCase();
  const qrData = typeof data.body?.qrData === 'string' ? data.body.qrData.trim() : '';

  if (!response.ok || resultStatus !== 'SUCCESS' || !qrData) {
    throw new MerchantGatewayError(
      data.body?.resultInfo?.resultCode || 'paytm_qr_failed',
      data.body?.resultInfo?.resultMsg ||
        'Paytm rejected the Dynamic QR request. Check your Production MID and Merchant Key.',
      response.status >= 400 && response.status < 500 ? 400 : 502
    );
  }

  return {
    provider: 'PAYTM',
    id: merchantTransactionId,
    merchantTransactionId,
    providerTransactionId: data.body?.qrCodeId || null,
    qrString: qrData,
    upiIntentUrl: qrData.startsWith('upi://') ? qrData : null,
    imageUrl: data.body?.image ? `data:image/png;base64,${data.body.image}` : null,
    status: 'created',
    closeBy: Math.floor(expiresAtDate.getTime() / 1000),
    amountPaise,
  };
}

export async function fetchPaytmTransactionStatus(params: {
  credentials: MerchantGatewayCredentials;
  merchantTransactionId: string;
  fetchImpl?: typeof fetch;
}): Promise<GatewayStatusResult> {
  const { credentials, merchantTransactionId, fetchImpl = fetch } = params;
  const body = {
    mid: credentials.merchantId,
    orderId: merchantTransactionId,
  };
  const signature = generatePaytmSignature(JSON.stringify(body), credentials.secretKey);

  const response = await fetchImpl(`${baseUrlFor(credentials.environment)}${orderStatusEndpoint()}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      body,
      head: { signature },
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  const data = (await response.json().catch(() => ({}))) as {
    body?: {
      resultInfo?: { resultStatus?: string; resultCode?: string; resultMsg?: string };
      txnId?: string;
      txnAmount?: string;
    };
  };

  const resultStatus = (data.body?.resultInfo?.resultStatus || '').toUpperCase();
  const resultCode = data.body?.resultInfo?.resultCode || null;

  let status: GatewayStatusResult['status'] = 'pending';
  if (resultStatus === 'TXN_SUCCESS') {
    status = 'captured';
  } else if (resultStatus === 'TXN_FAILURE') {
    status = 'failed';
  }

  const parsedRupees = data.body?.txnAmount ? Number.parseFloat(data.body.txnAmount) : Number.NaN;
  const amountPaise = Number.isFinite(parsedRupees) ? Math.round(parsedRupees * 100) : null;

  return {
    provider: 'PAYTM',
    merchantTransactionId,
    providerTransactionId: data.body?.txnId || null,
    status,
    rawCode: resultCode || resultStatus || null,
    amountPaise,
  };
}

export async function testPaytmCredentials(params: {
  credentials: MerchantGatewayCredentials;
  callbackBaseUrl: string;
  fetchImpl?: typeof fetch;
}): Promise<GatewayTestResult> {
  try {
    const result = await createPaytmDynamicQr({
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
      provider: 'PAYTM',
      qrString: result.qrString || undefined,
      message: 'Paytm for Business connection verified with a live ₹1 Dynamic QR test.',
    };
  } catch (err) {
    return {
      ok: false,
      provider: 'PAYTM',
      message:
        err instanceof Error
          ? err.message
          : 'Could not verify Paytm credentials. Check your Production MID and Merchant Key.',
    };
  }
}

import { describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import {
  computePhonePeChecksum,
  computePhonePeStatusChecksum,
  decryptMerchantSecret,
  encryptMerchantSecret,
  generatePaytmSignature,
  serializePaytmFormParams,
  verifyPaytmSignature,
  verifyPhonePeCallbackChecksum,
} from './crypto';
import {
  createPhonePeDynamicQr,
  fetchPhonePeTransactionStatus,
  testPhonePeCredentials,
} from './phonepe';
import {
  createPaytmDynamicQr,
  fetchPaytmTransactionStatus,
  testPaytmCredentials,
} from './paytm';
import { maskMerchantId, type MerchantGatewayCredentials } from './types';

vi.mock('server-only', () => ({}));

const VENUE_ID = '11111111-1111-4111-8111-111111111111';
const PHONEPE_CREDS: MerchantGatewayCredentials = {
  venueId: VENUE_ID,
  provider: 'PHONEPE',
  merchantId: 'M22TURFLY01',
  secretKey: '099eb0cd-02cf-4e2a-8aca-3e6c6aff0399',
  saltIndex: '1',
  environment: 'production',
};

const PAYTM_CREDS: MerchantGatewayCredentials = {
  venueId: VENUE_ID,
  provider: 'PAYTM',
  merchantId: 'TURFLY1234567890',
  secretKey: '1234567890abcdef', // 16-byte AES-128 merchant key
  saltIndex: '1',
  environment: 'production',
};

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('merchant gateway crypto & checksums', () => {
  it('encrypts and decrypts merchant secret keys with AES-256-GCM', () => {
    const encKey = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    const cipher = encryptMerchantSecret(PHONEPE_CREDS.secretKey, encKey);
    expect(cipher).toMatch(/^v1:/);
    expect(cipher).not.toContain(PHONEPE_CREDS.secretKey);
    expect(decryptMerchantSecret(cipher, encKey)).toBe(PHONEPE_CREDS.secretKey);
  });

  it('masks merchant IDs safely for display', () => {
    expect(maskMerchantId('M22TURFLY01')).toBe('M22T***Y01');
    expect(maskMerchantId('ABCDE')).toBe('AB***');
    expect(maskMerchantId('')).toBeNull();
  });

  it('computes and verifies PhonePe X-VERIFY checksums and rejects tampered callbacks', () => {
    const base64 = Buffer.from(JSON.stringify({ code: 'PAYMENT_SUCCESS' }), 'utf8').toString('base64');
    const reqChecksum = computePhonePeChecksum(base64, '/v3/qr/init', PHONEPE_CREDS.secretKey, '1');
    expect(reqChecksum).toMatch(/^[a-f0-9]{64}###1$/);

    const statusChecksum = computePhonePeStatusChecksum('/v3/transaction/M22/TX1/status', PHONEPE_CREDS.secretKey, '2');
    expect(statusChecksum).toMatch(/^[a-f0-9]{64}###2$/);

    const validCallbackVerify =
      createHash('sha256').update(`${base64}${PHONEPE_CREDS.secretKey}`, 'utf8').digest('hex') + '###1';

    expect(verifyPhonePeCallbackChecksum(base64, validCallbackVerify, PHONEPE_CREDS.secretKey, '1')).toBe(true);
    expect(verifyPhonePeCallbackChecksum(base64, validCallbackVerify, 'wrong-salt-key', '1')).toBe(false);
    expect(verifyPhonePeCallbackChecksum(base64, validCallbackVerify, PHONEPE_CREDS.secretKey, '2')).toBe(false);
    expect(verifyPhonePeCallbackChecksum(`${base64}X`, validCallbackVerify, PHONEPE_CREDS.secretKey, '1')).toBe(false);
  });

  it('generates and verifies Paytm AES-CBC + SHA-256 signatures for JSON and form callbacks', () => {
    const jsonBody = JSON.stringify({ mid: PAYTM_CREDS.merchantId, orderId: 'BT_ORD_1', amount: '1200.00' });
    const sig = generatePaytmSignature(jsonBody, PAYTM_CREDS.secretKey);
    expect(verifyPaytmSignature(jsonBody, PAYTM_CREDS.secretKey, sig)).toBe(true);
    expect(verifyPaytmSignature(`${jsonBody} `, PAYTM_CREDS.secretKey, sig)).toBe(false);
    expect(verifyPaytmSignature(jsonBody, 'wrongkey12345678', sig)).toBe(false);

    const serialized = serializePaytmFormParams({
      STATUS: 'TXN_SUCCESS',
      MID: PAYTM_CREDS.merchantId,
      ORDERID: 'BT_ORD_1',
      CHECKSUMHASH: 'ignored',
    });
    expect(serialized).toBe(`${PAYTM_CREDS.merchantId}|BT_ORD_1|TXN_SUCCESS`);
    const formSig = generatePaytmSignature(serialized, PAYTM_CREDS.secretKey);
    expect(verifyPaytmSignature(serialized, PAYTM_CREDS.secretKey, formSig)).toBe(true);
  });
});

describe('PhonePe Business adapter', () => {
  it('generates Dynamic QR with venue-scoped X-CALLBACK-URL and verifies ₹1 test connection', async () => {
    const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const headers = (init?.headers || {}) as Record<string, string>;
      expect(headers['X-CALLBACK-URL']).toBe(`https://bookturfly.in/api/webhooks/phonepe/${VENUE_ID}`);
      expect(headers['X-VERIFY']).toMatch(/^[a-f0-9]{64}###1$/);
      return mockJsonResponse({
        success: true,
        code: 'SUCCESS',
        data: {
          transactionId: 'PP_TX_123',
          qrString: 'upi://pay?pa=turf@ybl&pn=Arena&am=1200.00&cu=INR',
        },
      });
    });

    const qr = await createPhonePeDynamicQr({
      credentials: PHONEPE_CREDS,
      bookingId: 'booking-1',
      merchantTransactionId: 'BT_BOOKING1_ABC',
      amountPaise: 120000,
      description: 'Slot booking',
      expirySeconds: 600,
      callbackBaseUrl: 'https://bookturfly.in',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(qr.provider).toBe('PHONEPE');
    expect(qr.qrString).toContain('upi://pay?');
    expect(qr.upiIntentUrl).toBe(qr.qrString);

    const testRes = await testPhonePeCredentials({
      credentials: PHONEPE_CREDS,
      callbackBaseUrl: 'https://bookturfly.in',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    expect(testRes.ok).toBe(true);
  });

  it('maps PhonePe status API responses cleanly', async () => {
    const fetchMock = vi.fn(async () =>
      mockJsonResponse({
        success: true,
        code: 'PAYMENT_SUCCESS',
        data: {
          providerReferenceId: 'T2612011234',
          amount: 120000,
          paymentState: 'COMPLETED',
        },
      })
    );

    const status = await fetchPhonePeTransactionStatus({
      credentials: PHONEPE_CREDS,
      merchantTransactionId: 'BT_BOOKING1_ABC',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(status.status).toBe('captured');
    expect(status.providerTransactionId).toBe('T2612011234');
    expect(status.amountPaise).toBe(120000);
  });
});

describe('Paytm for Business adapter', () => {
  it('generates signed Dynamic QR with venue-scoped callbackUrl and passes ₹1 test check', async () => {
    const fetchMock = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      const parsed = JSON.parse(String(init?.body || '{}')) as {
        body: Record<string, unknown>;
        head: { signature: string };
      };
      expect(parsed.body.callbackUrl).toBe(`https://bookturfly.in/api/webhooks/paytm/${VENUE_ID}`);
      expect(verifyPaytmSignature(JSON.stringify(parsed.body), PAYTM_CREDS.secretKey, parsed.head.signature)).toBe(true);
      return mockJsonResponse({
        body: {
          resultInfo: { resultStatus: 'SUCCESS', resultCode: '0000', resultMsg: 'Success' },
          qrCodeId: 'QR_PAYTM_99',
          qrData: 'upi://pay?pa=turf@paytm&pn=Arena&am=1200.00&cu=INR',
        },
      });
    });

    const qr = await createPaytmDynamicQr({
      credentials: PAYTM_CREDS,
      merchantTransactionId: 'BT_PAYTM_1',
      amountPaise: 120000,
      description: 'Slot booking',
      expirySeconds: 600,
      callbackBaseUrl: 'https://bookturfly.in',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(qr.provider).toBe('PAYTM');
    expect(qr.qrString).toContain('upi://pay?');
    expect(qr.upiIntentUrl).toBe(qr.qrString);

    const testRes = await testPaytmCredentials({
      credentials: PAYTM_CREDS,
      callbackBaseUrl: 'https://bookturfly.in',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    expect(testRes.ok).toBe(true);
  });

  it('maps Paytm order status API responses cleanly', async () => {
    const fetchMock = vi.fn(async () =>
      mockJsonResponse({
        body: {
          resultInfo: { resultStatus: 'TXN_SUCCESS', resultCode: '01' },
          txnId: '20261201111212800110168',
          txnAmount: '1200.00',
        },
      })
    );

    const status = await fetchPaytmTransactionStatus({
      credentials: PAYTM_CREDS,
      merchantTransactionId: 'BT_PAYTM_1',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(status.status).toBe('captured');
    expect(status.providerTransactionId).toBe('20261201111212800110168');
    expect(status.amountPaise).toBe(120000);
  });
});

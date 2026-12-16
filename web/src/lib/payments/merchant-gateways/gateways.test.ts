import { describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import {
  computePhonePeChecksum,
  computePhonePeStatusChecksum,
  computePhonePeV2WebhookHash,
  decryptMerchantSecret,
  encryptMerchantSecret,
  generatePaytmSignature,
  generatePhonePeWebhookCredentials,
  serializePaytmFormParams,
  verifyPaytmSignature,
  verifyPhonePeCallbackChecksum,
  verifyPhonePeV2WebhookAuth,
} from './crypto';
import {
  clearPhonePeOAuthTokenCache,
  createPhonePeDynamicQr,
  fetchPhonePeTransactionStatus,
  initiatePhonePePgRefund,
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

  it('computes and verifies PhonePe PG v2 SHA256(username:password) webhook Authorization headers', () => {
    const generated = generatePhonePeWebhookCredentials(VENUE_ID);
    expect(generated.username).toMatch(/^bt_pp_/);
    expect(generated.password.length).toBeGreaterThanOrEqual(20);

    const hash = computePhonePeV2WebhookHash(generated.username, generated.password);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(verifyPhonePeV2WebhookAuth(hash, generated.username, generated.password)).toBe(true);
    expect(verifyPhonePeV2WebhookAuth(`SHA256 ${hash.toUpperCase()}`, generated.username, generated.password)).toBe(
      true
    );
    expect(verifyPhonePeV2WebhookAuth(hash, generated.username, 'wrong_password')).toBe(false);
    expect(verifyPhonePeV2WebhookAuth('invalid_header', generated.username, generated.password)).toBe(false);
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

describe('PhonePe Payment Gateway v2 (OAuth, UPI_INTENT + UPI_QR only, Partner Sub-Merchants)', () => {
  const PHONEPE_V2_CREDS: MerchantGatewayCredentials = {
    venueId: VENUE_ID,
    provider: 'PHONEPE',
    merchantId: 'M22TURFLYV2',
    clientId: 'SU2612TURFLYCLIENT',
    clientVersion: '1',
    secretKey: 'pp_v2_secret_key_example_123456',
    saltIndex: '1',
    onboardingMode: 'direct_oauth',
    checkoutFlow: 'standard_v2',
    environment: 'sandbox',
  };

  it('acquires & caches OAuth token, restricts Standard Checkout v2 strictly to UPI_INTENT and UPI_QR, and checks v2 order status', async () => {
    clearPhonePeOAuthTokenCache();
    let oauthCalls = 0;

    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const target = String(url);
      if (target.endsWith('/v1/oauth/token')) {
        oauthCalls += 1;
        expect(String(init?.body)).toContain('grant_type=client_credentials');
        expect(String(init?.body)).toContain('client_id=SU2612TURFLYCLIENT');
        return mockJsonResponse({
          access_token: 'pp_oauth_token_abc123',
          expires_at: Math.floor(Date.now() / 1000) + 1800,
          token_type: 'O-Bearer',
        });
      }

      if (target.endsWith('/checkout/v2/pay')) {
        const headers = (init?.headers || {}) as Record<string, string>;
        expect(headers.Authorization).toBe('O-Bearer pp_oauth_token_abc123');
        const body = JSON.parse(String(init?.body || '{}')) as {
          amount: number;
          expireAfter: number;
          paymentFlow: {
            type: string;
            paymentModeConfig: { enabledPaymentModes: Array<{ type: string }> };
          };
        };
        expect(body.paymentFlow.type).toBe('PG_CHECKOUT');
        expect(body.paymentFlow.paymentModeConfig.enabledPaymentModes).toEqual([
          { type: 'UPI_INTENT' },
          { type: 'UPI_QR' },
        ]);
        expect(body.expireAfter).toBeGreaterThanOrEqual(300);
        return mockJsonResponse({
          orderId: 'OMO2612160001',
          state: 'PENDING',
          expireAt: Date.now() + 300_000,
          redirectUrl: 'https://mercury-uat.phonepe.com/transact/pg_v2?token=tok_xyz',
        });
      }

      if (target.includes('/checkout/v2/order/') && target.includes('/status')) {
        const headers = (init?.headers || {}) as Record<string, string>;
        expect(headers.Authorization).toBe('O-Bearer pp_oauth_token_abc123');
        return mockJsonResponse({
          orderId: 'OMO2612160001',
          state: 'COMPLETED',
          amount: 140000,
          paymentDetails: [
            {
              paymentMode: 'UPI_QR',
              transactionId: 'OM2612169999',
              amount: 140000,
              state: 'COMPLETED',
            },
          ],
        });
      }

      if (target.endsWith('/payments/v2/refund')) {
        return mockJsonResponse({
          refundId: 'OMR261216001',
          state: 'PENDING',
        });
      }

      throw new Error(`Unexpected URL: ${target}`);
    });

    const order = await createPhonePeDynamicQr({
      credentials: PHONEPE_V2_CREDS,
      bookingId: '22222222-2222-4222-8222-222222222222',
      lookupToken: 'tok_lookup_12345678901234567890',
      merchantTransactionId: 'BT_V2_ORDER_1',
      amountPaise: 140000,
      description: 'Evening Football Slot',
      expirySeconds: 300,
      callbackBaseUrl: 'https://bookturfly.in',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(order.provider).toBe('PHONEPE');
    expect(order.providerOrderId).toBe('OMO2612160001');
    expect(order.checkoutUrl).toContain('mercury-uat.phonepe.com/transact/pg_v2');

    // Second API call reuses cached OAuth token (oauthCalls remains 1)
    const status = await fetchPhonePeTransactionStatus({
      credentials: PHONEPE_V2_CREDS,
      merchantTransactionId: 'BT_V2_ORDER_1',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    expect(oauthCalls).toBe(1);
    expect(status.status).toBe('captured');
    expect(status.providerTransactionId).toBe('OM2612169999');
    expect(status.amountPaise).toBe(140000);

    const testCheck = await testPhonePeCredentials({
      credentials: PHONEPE_V2_CREDS,
      callbackBaseUrl: 'https://bookturfly.in',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    expect(testCheck.ok).toBe(true);
    expect(oauthCalls).toBe(1);

    const refund = await initiatePhonePePgRefund({
      credentials: PHONEPE_V2_CREDS,
      merchantRefundId: 'BT_REFUND_1',
      originalMerchantOrderId: 'BT_V2_ORDER_1',
      amountPaise: 140000,
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    expect(refund.refundId).toBe('OMR261216001');
  });

  it('injects X-MERCHANT-ID header in Partner Sub-Merchant mode and supports Custom Checkout v2 QR/Intent with fallback', async () => {
    clearPhonePeOAuthTokenCache();
    process.env.PHONEPE_PARTNER_CLIENT_ID = 'PARTNER_CLIENT_01';
    process.env.PHONEPE_PARTNER_CLIENT_SECRET = 'PARTNER_SECRET_0123456789';
    process.env.PHONEPE_PARTNER_ENV = 'sandbox';

    const partnerCreds: MerchantGatewayCredentials = {
      venueId: VENUE_ID,
      provider: 'PHONEPE',
      merchantId: 'M22SUBMERCHANT99',
      secretKey: '',
      saltIndex: '1',
      onboardingMode: 'partner_submerchant',
      checkoutFlow: 'custom_v2',
      environment: 'sandbox',
    };

    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const target = String(url);
      if (target.endsWith('/v1/oauth/token')) {
        return mockJsonResponse({
          access_token: 'partner_token_xyz',
          expires_at: Math.floor(Date.now() / 1000) + 1800,
        });
      }
      if (target.endsWith('/payments/v2/pay')) {
        const headers = (init?.headers || {}) as Record<string, string>;
        expect(headers['X-MERCHANT-ID']).toBe('M22SUBMERCHANT99');
        expect(headers.Authorization).toBe('O-Bearer partner_token_xyz');
        return mockJsonResponse({
          orderId: 'OMO_CUSTOM_99',
          state: 'PENDING',
          intentUrl: 'upi://pay?pa=submerchant@ybl&pn=Turf&am=700.00&cu=INR',
          qrData: 'upi://pay?pa=submerchant@ybl&pn=Turf&am=700.00&cu=INR',
        });
      }
      throw new Error(`Unexpected URL: ${target}`);
    });

    const res = await createPhonePeDynamicQr({
      credentials: partnerCreds,
      merchantTransactionId: 'BT_SUB_1',
      amountPaise: 70000,
      description: 'Advance UPI',
      expirySeconds: 300,
      callbackBaseUrl: 'https://bookturfly.in',
      preferredMode: 'qr',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(res.qrString).toContain('upi://pay?');
    expect(res.upiIntentUrl).toContain('upi://pay?');
    expect(res.providerOrderId).toBe('OMO_CUSTOM_99');

    delete process.env.PHONEPE_PARTNER_CLIENT_ID;
    delete process.env.PHONEPE_PARTNER_CLIENT_SECRET;
    delete process.env.PHONEPE_PARTNER_ENV;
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

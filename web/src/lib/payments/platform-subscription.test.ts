import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createPlatformSubscriptionOrder,
  fetchPlatformRazorpayPayment,
  getPlatformSubscriptionRazorpayConfig,
  PlatformSubscriptionError,
  resolveSubscriptionAmountPaise,
  verifyRazorpayCheckoutSignature,
} from './platform-subscription';
import { getVenueDecryptedGateway } from './merchant-gateways/router';
import {
  isDirectMerchantPgEnabled,
  isDirectMerchantProviderEnabled,
} from './merchant-gateways/types';
import { POST as razorpayWebhookPost } from '@/app/api/webhooks/razorpay/route';
import { POST as razorpayVerifyPost } from '@/app/api/payments/razorpay-verify/route';
import { POST as razorpayCheckoutPost } from '@/app/api/payments/razorpay-checkout/route';
import { POST as razorpayRefundPost } from '@/app/api/payments/razorpay-refund/route';
import { POST as ownerGatewayPost } from '@/app/api/owner/venues/[venueId]/payment-gateway/route';

vi.mock('server-only', () => ({}));

const VENUE_ID = '11111111-1111-4111-8111-111111111111';
const BOOKING_ID = '22222222-2222-4222-8222-222222222222';
const USER_ID = '33333333-3333-4333-8333-333333333333';
const WEBHOOK_SECRET = 'whsec_test_bookturfly_secret';
const KEY_ID = 'rzp_test_bookturfly123';
const KEY_SECRET = 'rzp_test_secret_987654321';

interface MockState {
  duplicateWebhook: boolean;
  authUserId: string | null;
  memberRole: string | null;
  upserts: Array<{ table: string; values: Record<string, unknown> }>;
  updates: Array<{ table: string; values: Record<string, unknown> }>;
  inserts: Array<{ table: string; values: Record<string, unknown> }>;
}

const mockState: MockState = {
  duplicateWebhook: false,
  authUserId: USER_ID,
  memberRole: 'owner',
  upserts: [],
  updates: [],
  inserts: [],
};

function createFakeAdmin() {
  return {
    from(table: string) {
      const chain = {
        select() {
          return chain;
        },
        update(values: Record<string, unknown>) {
          mockState.updates.push({ table, values });
          return chain;
        },
        upsert(values: Record<string, unknown>) {
          mockState.upserts.push({ table, values });
          return Promise.resolve({ data: values, error: null });
        },
        insert(values: Record<string, unknown>) {
          mockState.inserts.push({ table, values });
          if (table === 'razorpay_webhook_events' && mockState.duplicateWebhook) {
            return Promise.resolve({
              data: null,
              error: { code: '23505', message: 'duplicate key value' },
            });
          }
          return Promise.resolve({ data: values, error: null });
        },
        eq() {
          return chain;
        },
        in() {
          return chain;
        },
        or() {
          return chain;
        },
        maybeSingle() {
          if (table === 'venues') {
            return Promise.resolve({
              data: { id: VENUE_ID, name: 'Greenlane Turf', status: 'pending_review', payment_provider: 'RAZORPAY' },
              error: null,
            });
          }
          if (table === 'subscription_plans') {
            return Promise.resolve({
              data: { code: 'growth', monthly_price_paise: 149900, annual_price_paise: 1499900 },
              error: null,
            });
          }
          if (table === 'razorpay_upi_transactions') {
            return Promise.resolve({
              data: { booking_id: BOOKING_ID, venue_id: VENUE_ID, amount_paise: 150000, status: 'created' },
              error: null,
            });
          }
          return Promise.resolve({ data: null, error: null });
        },
      };
      return chain;
    },
  };
}

vi.mock('@/lib/supabase/admin', () => ({
  isServiceRoleConfigured: () => true,
  supabaseAdminClient: () => createFakeAdmin(),
}));

vi.mock('@/lib/supabase/clients', () => ({
  supabaseServerActionClient: async () => ({
    auth: {
      getUser: async () => ({
        data: { user: mockState.authUserId ? { id: mockState.authUserId, email: 'owner@test.in' } : null },
      }),
    },
    from() {
      const chain = {
        select() {
          return chain;
        },
        eq() {
          return chain;
        },
        maybeSingle: async () => ({
          data: mockState.memberRole ? { role: mockState.memberRole } : null,
          error: null,
        }),
      };
      return chain;
    },
  }),
}));

function signWebhook(body: string, secret = WEBHOOK_SECRET): string {
  return createHmac('sha256', secret).update(body).digest('hex');
}

describe('Platform Razorpay Subscription, Payment APIs, Webhooks & Disabled PhonePe/Paytm Gate', () => {
  beforeEach(() => {
    vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', WEBHOOK_SECRET);
    vi.stubEnv('RAZORPAY_KEY_ID', KEY_ID);
    vi.stubEnv('RAZORPAY_KEY_SECRET', KEY_SECRET);
    vi.stubEnv('DIRECT_MERCHANT_PG_ENABLED', '');
    vi.stubEnv('ENCRYPTION_KEY', 'a'.repeat(64));
    mockState.duplicateWebhook = false;
    mockState.authUserId = USER_ID;
    mockState.memberRole = 'owner';
    mockState.upserts = [];
    mockState.updates = [];
    mockState.inserts = [];
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('resolves platform Razorpay config, server-authoritative pricing, and checkout HMAC signatures', () => {
    const cfg = getPlatformSubscriptionRazorpayConfig();
    expect(cfg.configured).toBe(true);
    expect(cfg.isTestMode).toBe(true);
    expect(cfg.keyId).toBe(KEY_ID);

    expect(resolveSubscriptionAmountPaise('monthly')).toBe(149900);
    expect(resolveSubscriptionAmountPaise('annual')).toBe(1199900);
    expect(resolveSubscriptionAmountPaise('monthly', { monthly_price_paise: 199900 })).toBe(199900);

    const validSig = createHmac('sha256', KEY_SECRET)
      .update('order_Sub001|pay_Sub001')
      .digest('hex');
    expect(
      verifyRazorpayCheckoutSignature({
        orderId: 'order_Sub001',
        paymentId: 'pay_Sub001',
        signature: validSig,
        keySecret: KEY_SECRET,
      })
    ).toBe(true);
    expect(
      verifyRazorpayCheckoutSignature({
        orderId: 'order_Sub001',
        paymentId: 'pay_Sub002',
        signature: validSig,
        keySecret: KEY_SECRET,
      })
    ).toBe(false);
    expect(
      verifyRazorpayCheckoutSignature({
        orderId: 'order_Sub001',
        paymentId: 'pay_Sub001',
        signature: 'not-hex',
        keySecret: KEY_SECRET,
      })
    ).toBe(false);
  });

  it('creates a platform subscription Razorpay order with platform_subscription metadata and handles provider errors', async () => {
    const fetchOk = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toContain('/v1/orders');
      const body = JSON.parse(String(init?.body || '{}'));
      expect(body.amount).toBe(149900);
      expect(body.currency).toBe('INR');
      expect(body.notes.kind).toBe('platform_subscription');
      expect(body.notes.venue_id).toBe(VENUE_ID);
      return new Response(
        JSON.stringify({ id: 'order_SubLive01', amount: 149900, currency: 'INR' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const order = await createPlatformSubscriptionOrder({
      venueId: VENUE_ID,
      venueName: 'Greenlane Turf',
      userId: USER_ID,
      billingCycle: 'monthly',
      planCode: 'growth',
      amountPaise: 149900,
      fetchImpl: fetchOk,
    });
    expect(order.orderId).toBe('order_SubLive01');
    expect(order.keyId).toBe(KEY_ID);
    expect(order.isTestMode).toBe(true);

    const fetchErr = vi.fn(async () =>
      new Response(JSON.stringify({ error: { description: 'Authentication failed' } }), { status: 401 })
    );
    await expect(
      createPlatformSubscriptionOrder({
        venueId: VENUE_ID,
        venueName: 'Greenlane Turf',
        userId: USER_ID,
        billingCycle: 'monthly',
        planCode: 'growth',
        amountPaise: 149900,
        fetchImpl: fetchErr,
      })
    ).rejects.toThrow(PlatformSubscriptionError);

    const fetchPaymentOk = vi.fn(async () =>
      new Response(
        JSON.stringify({
          id: 'pay_SubLive01',
          order_id: 'order_SubLive01',
          status: 'captured',
          amount: 149900,
          currency: 'INR',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    const payment = await fetchPlatformRazorpayPayment({
      paymentId: 'pay_SubLive01',
      fetchImpl: fetchPaymentOk,
    });
    expect(payment.status).toBe('captured');
    expect(payment.amountPaise).toBe(149900);
  });

  it('verifies signed Razorpay webhooks for both booking confirmations and platform subscriptions, and blocks replays/forgeries', async () => {
    const subPayload = JSON.stringify({
      event: 'payment.captured',
      created_at: 1765000000,
      payload: {
        payment: {
          entity: {
            id: 'pay_SubWebhook01',
            order_id: 'order_SubWebhook01',
            amount: 1499900,
            currency: 'INR',
            notes: {
              kind: 'platform_subscription',
              venue_id: VENUE_ID,
              user_id: USER_ID,
              billing_cycle: 'annual',
              plan_code: 'growth',
            },
          },
        },
      },
    });

    // 1. Forged signature -> 401
    const forgedRes = await razorpayWebhookPost(
      new Request('https://bookturfly.in/api/webhooks/razorpay', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-razorpay-signature': '0000000000000000000000000000000000000000000000000000000000000000',
          'x-razorpay-event-id': 'evt_forged_1',
        },
        body: subPayload,
      })
    );
    expect(forgedRes.status).toBe(401);

    // 2. Valid signed platform subscription capture -> 200 + activates subscription in DB
    const subRes = await razorpayWebhookPost(
      new Request('https://bookturfly.in/api/webhooks/razorpay', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-razorpay-signature': signWebhook(subPayload),
          'x-razorpay-event-id': 'evt_sub_captured_1',
        },
        body: subPayload,
      })
    );
    expect(subRes.status).toBe(200);
    const subBody = await subRes.json();
    expect(subBody.ok).toBe(true);
    expect(subBody.kind).toBe('platform_subscription');
    expect(
      mockState.upserts.some(
        (u) => u.table === 'subscriptions' && u.values.status === 'active' && u.values.billing_cycle === 'annual'
      )
    ).toBe(true);

    // 3. Replayed webhook event -> idempotent 200 duplicate:true with zero new upserts
    mockState.duplicateWebhook = true;
    const prevUpsertCount = mockState.upserts.length;
    const replayRes = await razorpayWebhookPost(
      new Request('https://bookturfly.in/api/webhooks/razorpay', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-razorpay-signature': signWebhook(subPayload),
          'x-razorpay-event-id': 'evt_sub_captured_1',
        },
        body: subPayload,
      })
    );
    expect(replayRes.status).toBe(200);
    expect((await replayRes.json()).duplicate).toBe(true);
    expect(mockState.upserts.length).toBe(prevUpsertCount);

    // 4. Valid signed booking payment.captured -> confirms booking & marks paid
    mockState.duplicateWebhook = false;
    const bookingPayload = JSON.stringify({
      event: 'payment.captured',
      created_at: 1765000001,
      payload: {
        payment: {
          entity: {
            id: 'pay_BookWebhook01',
            order_id: 'order_BookWebhook01',
            amount: 150000,
            currency: 'INR',
          },
        },
      },
    });
    const bookRes = await razorpayWebhookPost(
      new Request('https://bookturfly.in/api/webhooks/razorpay', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-razorpay-signature': signWebhook(bookingPayload),
          'x-razorpay-event-id': 'evt_book_captured_1',
        },
        body: bookingPayload,
      })
    );
    expect(bookRes.status).toBe(200);
    expect(
      mockState.updates.some(
        (u) => u.table === 'bookings' && u.values.status === 'confirmed' && u.values.payment_status === 'paid'
      )
    ).toBe(true);

    // 5. Malformed JSON with valid signature -> 400
    const badJson = '{broken-json';
    const badRes = await razorpayWebhookPost(
      new Request('https://bookturfly.in/api/webhooks/razorpay', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-razorpay-signature': signWebhook(badJson),
        },
        body: badJson,
      })
    );
    expect(badRes.status).toBe(400);
  });

  it('keeps PhonePe and Paytm disabled by default and allows enabling PhonePe via env flag', async () => {
    expect(isDirectMerchantProviderEnabled('PHONEPE')).toBe(false);
    expect(isDirectMerchantProviderEnabled('PAYTM')).toBe(false);
    expect(isDirectMerchantPgEnabled()).toBe(false);

    process.env.PHONEPE_PG_ENABLED = 'true';
    expect(isDirectMerchantProviderEnabled('PHONEPE')).toBe(true);
    expect(isDirectMerchantPgEnabled()).toBe(true);
    expect(await getVenueDecryptedGateway(VENUE_ID)).toBeNull();

    const phonepeRes = await ownerGatewayPost(
      new Request(`https://bookturfly.in/api/owner/venues/${VENUE_ID}/payment-gateway`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          provider: 'PHONEPE',
          merchantId: 'M22TEST',
          secretKey: 'secret123456',
          verifyNow: false,
        }),
      }),
      { params: Promise.resolve({ venueId: VENUE_ID }) }
    );
    expect(phonepeRes.status).toBe(200);
    expect((await phonepeRes.json()).ok).toBe(true);

    const paytmRes = await ownerGatewayPost(
      new Request(`https://bookturfly.in/api/owner/venues/${VENUE_ID}/payment-gateway`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ provider: 'PAYTM', merchantId: 'PAYTM123', secretKey: '1234567890abcdef' }),
      }),
      { params: Promise.resolve({ venueId: VENUE_ID }) }
    );
    expect(paytmRes.status).toBe(503);
    expect((await paytmRes.json()).code).toBe('provider_disabled');

    const razorpayRes = await ownerGatewayPost(
      new Request(`https://bookturfly.in/api/owner/venues/${VENUE_ID}/payment-gateway`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ provider: 'RAZORPAY' }),
      }),
      { params: Promise.resolve({ venueId: VENUE_ID }) }
    );
    expect(razorpayRes.status).toBe(200);
    expect((await razorpayRes.json()).ok).toBe(true);
  });

  it('validates and rejects malformed requests on Razorpay checkout, verify, and refund APIs', async () => {
    const badCheckout = await razorpayCheckoutPost(
      new Request('https://bookturfly.in/api/payments/razorpay-checkout', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ merchantId: 'not-a-uuid' }),
      })
    );
    expect(badCheckout.status).toBe(400);

    const badVerify = await razorpayVerifyPost(
      new Request('https://bookturfly.in/api/payments/razorpay-verify', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ merchantId: VENUE_ID, razorpayOrderId: 'bad_prefix' }),
      })
    );
    expect(badVerify.status).toBe(400);

    mockState.authUserId = null;
    const unauthRefund = await razorpayRefundPost(
      new Request('https://bookturfly.in/api/payments/razorpay-refund', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ venueId: VENUE_ID, paymentId: 'pay_Valid123456' }),
      })
    );
    expect(unauthRefund.status).toBe(401);
  });
});

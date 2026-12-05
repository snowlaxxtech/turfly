import { createHmac } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CashfreeProvider, PaymentProviderError } from './adapter';

const secret = 'cf_webhook';
const clientSecret = 'cf_secret';

function provider() {
  return new CashfreeProvider({
    clientId: 'cf_client',
    clientSecret,
    webhookSecret: secret,
    apiBase: 'https://sandbox.cashfree.com/pg',
  });
}

function signedHeaders(
  body: string,
  options: { timestamp?: string; signature?: string } = {}
): Headers {
  const timestamp = options.timestamp || String(Date.now());
  const signature =
    options.signature ||
    createHmac('sha256', secret).update(`${timestamp}${body}`).digest('base64');
  return new Headers({
    'x-webhook-signature': signature,
    'x-webhook-timestamp': timestamp,
  });
}

const capturedBody = JSON.stringify({
  type: 'PAYMENT_SUCCESS_WEBHOOK',
  data: {
    order: { order_id: 'cf_order_1', order_amount: 500.0, order_currency: 'INR' },
    payment: {
      cf_payment_id: 'cf_pay_1',
      payment_status: 'SUCCESS',
      payment_amount: 500.0,
      payment_currency: 'INR',
    },
  },
});

const refundBody = JSON.stringify({
  type: 'REFUND_STATUS_WEBHOOK',
  data: {
    order: { order_id: 'cf_order_1' },
    refund: {
      cf_refund_id: 'cf_refund_1',
      cf_payment_id: 'cf_pay_1',
      refund_status: 'SUCCESS',
      refund_amount: 100.0,
      refund_currency: 'INR',
    },
  },
});

describe('Cashfree webhook boundary', () => {
  it('rejects a missing signature', async () => {
    await expect(provider().verifyWebhook(capturedBody, new Headers())).rejects.toThrow(
      /Invalid webhook signature/
    );
  });

  it('rejects a signature made with the wrong secret', async () => {
    const timestamp = String(Date.now());
    const wrong = createHmac('sha256', 'wrong_secret')
      .update(`${timestamp}${capturedBody}`)
      .digest('base64');
    await expect(
      provider().verifyWebhook(capturedBody, signedHeaders(capturedBody, { timestamp, signature: wrong }))
    ).rejects.toThrow(/Invalid webhook signature/);
  });

  it('rejects a tampered body even with the original signature', async () => {
    const timestamp = String(Date.now());
    const tampered = capturedBody.replace('"payment_amount":500', '"payment_amount":50000');
    await expect(
      provider().verifyWebhook(tampered, signedHeaders(capturedBody, { timestamp }))
    ).rejects.toThrow(/Invalid webhook signature/);
  });

  it('rejects a stale timestamp to prevent replay', async () => {
    const timestamp = String(Date.now() - 10 * 60 * 1000);
    await expect(provider().verifyWebhook(capturedBody, signedHeaders(capturedBody, { timestamp }))).rejects.toMatchObject({
      code: 'STALE_WEBHOOK',
    });
  });

  it('accepts a valid capture and exposes amount/currency for database validation', async () => {
    const result = await provider().verifyWebhook(capturedBody, signedHeaders(capturedBody));
    expect(result).toMatchObject({
      eventId: 'cashfree:payment:cf_pay_1',
      orderStatus: 'captured',
      providerOrderId: 'cf_order_1',
      providerPaymentId: 'cf_pay_1',
      amountPaise: 50000,
      currency: 'INR',
    });
  });

  it('produces a stable event id for duplicate deliveries', async () => {
    const first = await provider().verifyWebhook(capturedBody, signedHeaders(capturedBody));
    const second = await provider().verifyWebhook(capturedBody, signedHeaders(capturedBody));
    expect(first.eventId).toBe(second.eventId);
  });

  it('maps refund success to refunded without comparing the refund amount to the payment total', async () => {
    const result = await provider().verifyWebhook(refundBody, signedHeaders(refundBody));
    expect(result).toMatchObject({
      eventId: 'cashfree:refund:cf_refund_1',
      orderStatus: 'refunded',
      providerOrderId: 'cf_order_1',
      providerPaymentId: 'cf_pay_1',
      amountPaise: null,
      currency: 'INR',
    });
  });

  it('ignores unsupported event types instead of marking a payment failed', async () => {
    const body = JSON.stringify({
      type: 'ORDER_CREATED',
      data: { order: { order_id: 'cf_order_1' } },
    });
    await expect(provider().verifyWebhook(body, signedHeaders(body))).rejects.toMatchObject({
      code: 'UNSUPPORTED_EVENT',
    });
  });

  it('is a PaymentProviderError with a stable code', async () => {
    await expect(provider().verifyWebhook(capturedBody, new Headers())).rejects.toBeInstanceOf(
      PaymentProviderError
    );
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Cashfree REST adapter', () => {
  it('creates an order with paise converted to rupees and no secret leakage', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          order_id: 'cf_order_1',
          payment_session_id: 'cf_session_1',
          order_status: 'ACTIVE',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetchMock);
    const cashfree = provider();

    const order = await cashfree.createOrder({
      bookingId: '123e4567-e89b-12d3-a456-426614174000',
      amountPaise: 50050,
      currency: 'INR',
      userId: null,
      customerEmail: 'player@example.com',
    });

    expect(order).toMatchObject({
      provider: 'cashfree',
      providerOrderId: 'cf_order_1',
      paymentSessionId: 'cf_session_1',
    });
    expect(cashfree.checkoutConfig()).toMatchObject({ payment_session_id: 'cf_session_1' });
    const call = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(call[0]).toBe('https://sandbox.cashfree.com/pg/orders');
    const body = JSON.parse(String(call[1].body));
    expect(body.order_amount).toBe(500.5);
    expect(body.order_currency).toBe('INR');
    expect(body.customer_details.customer_email).toBe('player@example.com');
    expect(JSON.stringify(order)).not.toContain('cf_secret');
  });

  it('maps Cashfree order status safely', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            order_id: 'cf_order_1',
            order_status: 'PAID',
            order_amount: 500.5,
            order_currency: 'INR',
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        )
      )
    );
    const status = await provider().getOrder('cf_order_1');
    expect(status).toMatchObject({
      providerOrderId: 'cf_order_1',
      status: 'captured',
      amountPaise: 50050,
      currency: 'INR',
    });
  });

  it('creates a Cashfree refund through the REST endpoint', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          cf_refund_id: 'cf_refund_1',
          refund_status: 'SUCCESS',
          refund_amount: 500.5,
          refund_currency: 'INR',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const refund = await provider().createRefund({
      providerOrderId: 'cf_order_1',
      amountPaise: 50050,
      idempotencyKey: 'refund_1',
      reason: 'venue cancellation',
    });
    expect(refund).toMatchObject({
      providerRefundId: 'cf_refund_1',
      status: 'completed',
      amountPaise: 50050,
      currency: 'INR',
    });
    const call = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(call[0]).toBe('https://sandbox.cashfree.com/pg/orders/cf_order_1/refunds');
  });
});

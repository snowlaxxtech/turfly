import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { RazorpayProvider } from '@/lib/payments/adapter';

/**
 * Boundary tests for the gateway adapter used by webhooks.
 *
 * The cash UI never handles webhook signatures, but these tests keep the
 * payment boundary honest: invalid signatures must never be accepted and a
 * duplicate delivery must produce the same event id so the database's
 * (provider, event_id) uniqueness can suppress a second credit.
 */

const secret = 'test_webhook_secret';

function provider() {
  return new RazorpayProvider({
    keyId: 'rzp_test_key',
    keySecret: 'rzp_test_secret',
    apiBase: 'https://api.razorpay.test',
    webhookSecret: secret,
  });
}

function signedHeaders(body: string, signature = createHmac('sha256', secret).update(body).digest('hex')) {
  return new Headers({ 'x-razorpay-signature': signature });
}

const capturedBody = JSON.stringify({
  id: 'evt_capture_1',
  event: 'payment.captured',
  payload: {
    payment: {
      entity: {
        id: 'pay_1',
        order_id: 'order_1',
        amount: 50_000,
        currency: 'INR',
      },
    },
  },
});

describe('Razorpay webhook signature boundary', () => {
  it('rejects an invalid signature', async () => {
    await expect(provider().verifyWebhook(capturedBody, signedHeaders(capturedBody, 'deadbeef'))).rejects.toThrow(
      /Invalid webhook signature/
    );
  });

  it('rejects a missing signature', async () => {
    await expect(provider().verifyWebhook(capturedBody, new Headers())).rejects.toThrow(/Invalid webhook signature/);
  });

  it('rejects a tampered body even when the original signature is supplied', async () => {
    const tampered = capturedBody.replace('"amount":50000', '"amount":5000000');
    await expect(provider().verifyWebhook(tampered, signedHeaders(capturedBody))).rejects.toThrow(
      /Invalid webhook signature/
    );
  });

  it('accepts a correctly signed capture and exposes amount/currency for server verification', async () => {
    const result = await provider().verifyWebhook(capturedBody, signedHeaders(capturedBody));
    expect(result).toMatchObject({
      eventId: 'evt_capture_1',
      orderStatus: 'captured',
      providerOrderId: 'order_1',
      providerPaymentId: 'pay_1',
      amountPaise: 50_000,
      currency: 'INR',
    });
  });

  it('produces a stable event id for duplicate deliveries', async () => {
    const first = await provider().verifyWebhook(capturedBody, signedHeaders(capturedBody));
    const second = await provider().verifyWebhook(capturedBody, signedHeaders(capturedBody));
    expect(first.eventId).toBe(second.eventId);
    expect(first.amountPaise).toBe(second.amountPaise);
  });
});

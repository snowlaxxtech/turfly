import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  CashfreeProvider,
  PayAtVenueProvider,
  PaymentProviderError,
  RazorpayProvider,
  UnconfiguredProvider,
  UpiQrProvider,
  paymentProvider,
  paymentProviderByName,
} from './adapter';

const envKeys = [
  'PAYMENT_MODE',
  'PAYMENT_PROVIDER',
  'PAYMENT_PROVIDER_API_BASE',
  'PAYMENT_ALLOW_PLATFORM_MERCHANT',
  'RAZORPAY_KEY_ID',
  'RAZORPAY_KEY_SECRET',
  'RAZORPAY_WEBHOOK_SECRET',
  'RAZORPAY_API_BASE',
  'CASHFREE_CLIENT_ID',
  'CASHFREE_CLIENT_SECRET',
  'CASHFREE_WEBHOOK_SECRET',
  'CASHFREE_API_BASE',
  'CASHFREE_API_VERSION',
  'UPI_QR_VPA',
  'UPI_QR_PAYEE_NAME',
];

let snapshot: Record<string, string | undefined> = {};

beforeEach(() => {
  snapshot = {};
  for (const key of envKeys) snapshot[key] = process.env[key];
  for (const key of envKeys) delete process.env[key];
});

afterEach(() => {
  for (const key of envKeys) {
    if (snapshot[key] === undefined) delete process.env[key];
    else process.env[key] = snapshot[key];
  }
});

function configureCashfree() {
  process.env.PAYMENT_MODE = 'live';
  process.env.PAYMENT_ALLOW_PLATFORM_MERCHANT = 'true';
  process.env.PAYMENT_PROVIDER = 'cashfree';
  process.env.CASHFREE_CLIENT_ID = 'cf_client';
  process.env.CASHFREE_CLIENT_SECRET = 'cf_secret';
  process.env.CASHFREE_WEBHOOK_SECRET = 'cf_webhook';
  process.env.CASHFREE_API_BASE = 'https://sandbox.cashfree.com/pg';
}

function configureRazorpay() {
  process.env.PAYMENT_MODE = 'live';
  process.env.PAYMENT_ALLOW_PLATFORM_MERCHANT = 'true';
  process.env.PAYMENT_PROVIDER = 'razorpay';
  process.env.RAZORPAY_KEY_ID = 'rzp_key';
  process.env.RAZORPAY_KEY_SECRET = 'rzp_secret';
  process.env.RAZORPAY_WEBHOOK_SECRET = 'rzp_webhook';
  process.env.RAZORPAY_API_BASE = 'https://api.razorpay.test';
}

describe('payment provider selection', () => {
  it('defaults to safe unconfigured pay-at-venue only', () => {
    const provider = paymentProvider();
    expect(provider).toBeInstanceOf(UnconfiguredProvider);
    expect(provider.configured).toBe(false);
    expect(provider.enabledMethods()).toEqual(['pay_at_venue']);
    expect(provider.capabilities.webhooks).toBe(false);
  });

  it('rejects online order creation when unconfigured', async () => {
    const provider = paymentProvider();
    await expect(
      provider.createOrder({
        bookingId: '123e4567-e89b-12d3-a456-426614174000',
        amountPaise: 50000,
        currency: 'INR',
        userId: null,
        customerEmail: null,
      })
    ).rejects.toMatchObject({ code: 'NOT_CONFIGURED' });
  });

  it('never enables Cashfree without credentials', () => {
    process.env.PAYMENT_MODE = 'live';
    process.env.PAYMENT_ALLOW_PLATFORM_MERCHANT = 'true';
    process.env.PAYMENT_PROVIDER = 'cashfree';
    const provider = paymentProvider();
    expect(provider).toBeInstanceOf(UnconfiguredProvider);
    expect(provider.configured).toBe(false);
  });

  it('selects Cashfree only when the full credential set exists', () => {
    configureCashfree();
    const provider = paymentProvider();
    expect(provider).toBeInstanceOf(CashfreeProvider);
    expect(provider.name).toBe('cashfree');
    expect(provider.configured).toBe(true);
    expect(provider.capabilities).toMatchObject({
      onlineCheckout: true,
      orderStatus: true,
      refunds: true,
      webhooks: true,
    });
    expect(provider.enabledMethods()).toContain('upi');
    expect(provider.checkoutConfig?.()).toMatchObject({ provider: 'cashfree', mode: 'sandbox' });
    expect(provider.checkoutConfig?.()).not.toHaveProperty('client_secret');
    expect(provider.checkoutConfig?.()).not.toHaveProperty('clientSecret');
  });

  it('never uses a platform merchant account in production', () => {
    const original = process.env.NODE_ENV;
    (process.env as any).NODE_ENV = 'production';
    configureCashfree();
    expect(paymentProvider()).toBeInstanceOf(UnconfiguredProvider);
    (process.env as any).NODE_ENV = original;
  });

  it('never enables Razorpay without credentials', () => {
    process.env.PAYMENT_MODE = 'live';
    process.env.PAYMENT_PROVIDER = 'razorpay';
    expect(paymentProvider()).toBeInstanceOf(UnconfiguredProvider);
  });

  it('selects Razorpay when credentials exist', () => {
    configureRazorpay();
    const provider = paymentProvider();
    expect(provider).toBeInstanceOf(RazorpayProvider);
    expect(provider.name).toBe('razorpay');
    expect(provider.configured).toBe(true);
    expect(provider.capabilities.refunds).toBe(true);
  });

  it('selects a venue-neutral UPI QR adapter only with a merchant VPA', () => {
    process.env.PAYMENT_MODE = 'live';
    expect(paymentProviderByName('upi_qr')).toBeInstanceOf(UnconfiguredProvider);

    process.env.UPI_QR_VPA = 'merchant@upi';
    process.env.UPI_QR_PAYEE_NAME = 'Merchant Turf';
    const provider = paymentProviderByName('upi_qr');
    expect(provider).toBeInstanceOf(UpiQrProvider);
    expect(provider.configured).toBe(true);
    expect(provider.capabilities.upiQr).toBe(true);
    expect(provider.capabilities.webhooks).toBe(false);
  });

  it('exposes pay-at-venue as a capability without online credentials', () => {
    const provider = paymentProviderByName('pay_at_venue');
    expect(provider).toBeInstanceOf(PayAtVenueProvider);
    expect(provider.configured).toBe(true);
    expect(provider.capabilities.payAtVenue).toBe(true);
    expect(provider.capabilities.onlineCheckout).toBe(false);
  });

  it('falls back to unconfigured for unknown provider names', () => {
    process.env.PAYMENT_MODE = 'live';
    const provider = paymentProviderByName('unknown_gateway');
    expect(provider).toBeInstanceOf(UnconfiguredProvider);
    expect(provider.configured).toBe(false);
  });

  it('does not activate live providers in unconfigured mode', () => {
    configureCashfree();
    process.env.PAYMENT_MODE = 'unconfigured';
    expect(paymentProviderByName('cashfree')).toBeInstanceOf(UnconfiguredProvider);
  });

  it('uses PaymentProviderError for unconfigured webhook verification', async () => {
    const provider = new UnconfiguredProvider();
    await expect(provider.verifyWebhook('{}', new Headers())).rejects.toBeInstanceOf(PaymentProviderError);
  });
});

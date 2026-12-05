import { describe, expect, it } from 'vitest';
import { parseEnv } from './env';
import { paymentProvider, UnconfiguredProvider } from './payments/adapter';

describe('env validation', () => {
  it('defaults to unconfigured payment mode', () => {
    const res = parseEnv({});
    expect(res.supabaseConfigured).toBe(false);
    expect(res.paymentConfigured).toBe(false);
  });
  it('mock mode rejected in production', () => {
    const original = (process.env as any).NODE_ENV;
    (process.env as any).NODE_ENV = 'production';
    expect(() => parseEnv({ PAYMENT_MODE: 'mock' } as any)).toThrow();
    (process.env as any).NODE_ENV = original;
  });
  it('live requires provider details', () => {
    const res = parseEnv({ PAYMENT_MODE: 'live' } as any);
    expect(res.paymentConfigured).toBe(false);
    const ok = parseEnv({ PAYMENT_MODE: 'live', PAYMENT_PROVIDER: 'razorpay', PAYMENT_PROVIDER_API_BASE: 'https://api.razorpay.com' } as any);
    expect(ok.paymentConfigured).toBe(true);
  });
});

describe('payment provider boundary', () => {
  it('unconfigured: only pay_at_venue', () => {
    const p = paymentProvider();
    expect(p instanceof UnconfiguredProvider || p.enabledMethods().length === 1).toBe(true);
    expect(p.enabledMethods()).toEqual(['pay_at_venue']);
  });
  it('mock provider forbidden in production', () => {
    (process.env as any).NODE_ENV = 'production';
    (process.env as any).PAYMENT_MODE = 'mock';
    const p = paymentProvider();
    expect(p.configured).toBe(false);
    delete (process.env as any).PAYMENT_MODE;
    (process.env as any).NODE_ENV = 'test';
  });
  it('mock provider works in dev', () => {
    (process.env as any).NODE_ENV = 'development';
    (process.env as any).PAYMENT_MODE = 'mock';
    const p = paymentProvider();
    expect(p.enabledMethods()).toContain('upi');
    delete (process.env as any).PAYMENT_MODE;
    (process.env as any).NODE_ENV = 'test';
  });
});

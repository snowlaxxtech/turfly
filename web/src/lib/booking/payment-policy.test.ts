import { describe, expect, it } from 'vitest';
import { allowedPaymentMethods, normalizeVenuePaymentPolicy } from './payment-policy';

describe('venue payment policy', () => {
  it('normalizes unknown values to pay at venue', () => {
    expect(normalizeVenuePaymentPolicy('full_online')).toBe('full_online');
    expect(normalizeVenuePaymentPolicy('advance_online')).toBe('advance_online');
    expect(normalizeVenuePaymentPolicy('cash_only')).toBe('pay_at_venue');
    expect(normalizeVenuePaymentPolicy(null)).toBe('pay_at_venue');
  });

  it('offers only pay at venue when online is unconfigured', () => {
    const allowed = allowedPaymentMethods({
      policy: 'full_online',
      providerConfigured: false,
      providerMethods: ['pay_at_venue'],
    });
    expect(allowed.methods).toEqual(['pay_at_venue']);
    expect(allowed.online_enabled).toBe(false);
    expect(allowed.pay_at_venue_enabled).toBe(true);
  });

  it('offers online methods for full online venues', () => {
    const allowed = allowedPaymentMethods({
      policy: 'full_online',
      providerConfigured: true,
      providerMethods: ['pay_at_venue', 'upi', 'card'],
    });
    expect(allowed.online_enabled).toBe(true);
    expect(allowed.methods).toEqual(['upi', 'card']);
    expect(allowed.online_method).toBe('upi');
    expect(allowed.pay_at_venue_enabled).toBe(false);
  });

  it('does not pretend to support advance collection without an owner UPI account', () => {
    const allowed = allowedPaymentMethods({
      policy: 'advance_online',
      providerConfigured: true,
      providerMethods: ['pay_at_venue', 'upi'],
    });
    expect(allowed.methods).toEqual(['pay_at_venue']);
    expect(allowed.advance_gap).toBe(true);
    expect(allowed.advance_collection_supported).toBe(false);
  });

  it('offers UPI with balance at venue when the owner UPI account supports advance', () => {
    const allowed = allowedPaymentMethods({
      policy: 'advance_online',
      providerConfigured: true,
      providerMethods: ['pay_at_venue', 'upi'],
      advanceSupported: true,
    });
    expect(allowed.methods).toEqual(['upi']);
    expect(allowed.online_enabled).toBe(true);
    expect(allowed.pay_at_venue_enabled).toBe(false);
    expect(allowed.advance_collection_supported).toBe(true);
    expect(allowed.advance_gap).toBe(false);
  });
});

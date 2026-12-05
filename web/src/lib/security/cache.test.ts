import { describe, expect, it } from 'vitest';
import { NO_STORE_VALUE, applyNoStore, shouldApplyNoStore } from './cache';

describe('private route cache policy', () => {
  it('marks owner, account, admin and personal APIs as no-store', () => {
    for (const pathname of [
      '/owner',
      '/owner/dashboard',
      '/account/bookings',
      '/admin',
      '/platform-admin/venues',
      '/tenant-admin/bookings',
      '/staff/scanner',
      '/auth/callback',
      '/api/owner/slots',
      '/api/v1/owner/bookings',
      '/api/v1/customer/bookings',
      '/api/bookings',
      '/api/v1/bookings',
      '/api/v1/booking-holds',
      '/api/webhooks/razorpay',
    ]) {
      expect(shouldApplyNoStore(pathname), pathname).toBe(true);
    }
  });

  it('preserves public caching and does not use raw prefix matching', () => {
    for (const pathname of [
      '/',
      '/explore',
      '/t/alpha',
      '/venues/alpha',
      '/sitemap.xml',
      '/api/slots',
      '/api/v1/public/venues',
      '/api/v1/public/venues/alpha/availability',
      '/ownerish',
      '/accounting',
    ]) {
      expect(shouldApplyNoStore(pathname), pathname).toBe(false);
    }
  });

  it('writes no-store headers for browsers and legacy caches', () => {
    const headers = new Headers();
    applyNoStore(headers);
    expect(headers.get('cache-control')).toBe(NO_STORE_VALUE);
    expect(headers.get('pragma')).toBe('no-cache');
    expect(headers.get('expires')).toBe('0');
  });
});

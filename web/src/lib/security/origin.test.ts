import { describe, expect, it } from 'vitest';
import {
  buildRequestOrigin,
  checkApiOrigin,
  isWebhookPath,
  normalizeOrigin,
  shouldEnforceApiOrigin,
  type OriginCheckInput,
} from './origin';

const base: OriginCheckInput = {
  method: 'POST',
  pathname: '/api/bookings',
  origin: 'https://turfly.in',
  referer: null,
  secFetchSite: null,
  authorization: null,
  hasCookies: true,
  allowedOrigins: ['https://turfly.in', 'https://app.turfly.in'],
};

describe('origin normalisation', () => {
  it('canonicalises case and default ports and rejects non-origin values', () => {
    expect(normalizeOrigin('https://Example.com:443/')).toBe('https://example.com');
    expect(normalizeOrigin('http://localhost:3000')).toBe('http://localhost:3000');
    expect(normalizeOrigin('null')).toBeNull();
    expect(normalizeOrigin('javascript:alert(1)')).toBeNull();
    expect(normalizeOrigin('https://example.com/path')).toBeNull();
    expect(normalizeOrigin('https://user:pass@example.com')).toBeNull();
    expect(buildRequestOrigin('https', 'example.com:443')).toBe('https://example.com');
  });
});

describe('API origin scope', () => {
  it('covers only mutating API requests', () => {
    expect(shouldEnforceApiOrigin('POST', '/api/bookings')).toBe(true);
    expect(shouldEnforceApiOrigin('PATCH', '/api/v1/owner/venues/1')).toBe(true);
    expect(shouldEnforceApiOrigin('DELETE', '/api/v1/customer/bookings/1/cancel')).toBe(true);
    expect(shouldEnforceApiOrigin('GET', '/api/bookings')).toBe(false);
    expect(shouldEnforceApiOrigin('OPTIONS', '/api/bookings')).toBe(false);
    expect(shouldEnforceApiOrigin('POST', '/owner/login')).toBe(false);
  });

  it('exempts both webhook route families', () => {
    expect(isWebhookPath('/api/webhooks/razorpay')).toBe(true);
    expect(isWebhookPath('/api/v1/webhooks/razorpay')).toBe(true);
    expect(isWebhookPath('/api/webhooks')).toBe(true);
    expect(isWebhookPath('/api/v1/webhooks')).toBe(true);
    expect(isWebhookPath('/api/webhooks-x')).toBe(false);
    expect(shouldEnforceApiOrigin('POST', '/api/v1/webhooks/razorpay')).toBe(false);
  });
});

describe('API origin guard', () => {
  it('allows an exact same-origin mutation', () => {
    expect(checkApiOrigin(base)).toEqual({ ok: true });
  });

  it('allows a configured app origin', () => {
    expect(checkApiOrigin({ ...base, origin: 'https://app.turfly.in' })).toEqual({ ok: true });
  });

  it('rejects cross-origin mutations with ambient cookies', () => {
    expect(checkApiOrigin({ ...base, origin: 'https://evil.example' })).toEqual({
      ok: false,
      reason: 'origin_mismatch',
    });
  });

  it('rejects an opaque Origin', () => {
    expect(checkApiOrigin({ ...base, origin: 'null' })).toEqual({
      ok: false,
      reason: 'invalid_origin',
    });
  });

  it('allows missing Origin for same-origin fetch metadata or referer', () => {
    expect(checkApiOrigin({ ...base, origin: null, secFetchSite: 'same-origin' })).toEqual({ ok: true });
    expect(checkApiOrigin({ ...base, origin: null, referer: 'https://turfly.in/explore' })).toEqual({ ok: true });
  });

  it('rejects missing Origin with cookies and no same-origin signal', () => {
    expect(checkApiOrigin({ ...base, origin: null })).toEqual({
      ok: false,
      reason: 'missing_origin',
    });
    expect(checkApiOrigin({ ...base, origin: null, secFetchSite: 'same-site' })).toEqual({
      ok: false,
      reason: 'same_site',
    });
    expect(checkApiOrigin({ ...base, origin: null, secFetchSite: 'cross-site' })).toEqual({
      ok: false,
      reason: 'cross_site',
    });
  });

  it('does not block cookie-less API clients', () => {
    expect(checkApiOrigin({ ...base, origin: null, hasCookies: false })).toEqual({ ok: true });
  });

  it('exempts Bearer-token API clients', () => {
    expect(
      checkApiOrigin({
        ...base,
        origin: 'https://evil.example',
        authorization: 'Bearer abc.def',
      })
    ).toEqual({ ok: true });
  });

  it('does not let a malformed Authorization header bypass the guard', () => {
    expect(
      checkApiOrigin({ ...base, origin: 'https://evil.example', authorization: 'Basic abc' })
    ).toEqual({ ok: false, reason: 'origin_mismatch' });
  });

  it('leaves safe methods and webhooks untouched', () => {
    expect(checkApiOrigin({ ...base, method: 'GET', origin: 'https://evil.example' })).toEqual({ ok: true });
    expect(
      checkApiOrigin({ ...base, pathname: '/api/webhooks/razorpay', origin: 'https://evil.example' })
    ).toEqual({ ok: true });
  });
});

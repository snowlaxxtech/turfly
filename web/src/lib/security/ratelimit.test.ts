import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clientIp,
  clientKey,
  rateLimit,
  rateLimitBucketKey,
  retryAfterHeaders,
} from '../ratelimit';

let keyCounter = 0;
function uniqueKey(prefix = 'test') {
  keyCounter += 1;
  return `${prefix}-${keyCounter}`;
}

describe('rate limiter', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('enforces the fixed window and returns a usable Retry-After', () => {
    const key = uniqueKey();
    expect(rateLimit(key, 2, 60_000)).toEqual({ ok: true, retryAfter: 0 });
    expect(rateLimit(key, 2, 60_000)).toEqual({ ok: true, retryAfter: 0 });

    const blocked = rateLimit(key, 2, 60_000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfter).toBeGreaterThanOrEqual(1);
    expect(retryAfterHeaders(blocked)).toEqual({
      'Retry-After': String(blocked.retryAfter),
    });
  });

  it('resets after the window elapses', () => {
    const key = uniqueKey();
    expect(rateLimit(key, 1, 1_000).ok).toBe(true);
    expect(rateLimit(key, 1, 1_000).ok).toBe(false);
    vi.advanceTimersByTime(1_001);
    expect(rateLimit(key, 1, 1_000).ok).toBe(true);
  });

  it('keeps buckets independent', () => {
    const first = uniqueKey();
    const second = uniqueKey();
    expect(rateLimit(first, 1, 60_000).ok).toBe(true);
    expect(rateLimit(second, 1, 60_000).ok).toBe(true);
    expect(rateLimit(first, 1, 60_000).ok).toBe(false);
    expect(rateLimit(second, 1, 60_000).ok).toBe(false);
  });

  it('namespaces and normalises keys', () => {
    expect(rateLimitBucketKey('Owner-OTP:ABC')).toBe('turfly:owner-otp:abc');
    expect(rateLimitBucketKey('  weird key\n')).toBe('turfly:weirdkey');
    expect(rateLimitBucketKey('')).toBe('turfly:unknown');
  });

  it('returns an empty header object for allowed requests', () => {
    expect(retryAfterHeaders({ ok: true, retryAfter: 0 })).toEqual({});
    expect(retryAfterHeaders({ ok: false, retryAfter: 0 })).toEqual({});
    expect(retryAfterHeaders({ ok: false, retryAfter: 2.2 })).toEqual({ 'Retry-After': '3' });
  });

  it('prefers edge-set client IP headers and validates the value', () => {
    const request = new Request('https://turfly.in/api/bookings', {
      headers: {
        'cf-connecting-ip': '203.0.113.9',
        'x-real-ip': '198.51.100.4',
        'x-forwarded-for': '192.0.2.10, 10.0.0.1',
      },
    });
    expect(clientIp(request)).toBe('203.0.113.9');
    expect(clientKey(request, 'Bookings')).toBe('bookings:203.0.113.9');
  });

  it('falls back to a safe unknown client key for malformed IPs', () => {
    const request = new Request('https://turfly.in/api/bookings', {
      headers: { 'x-forwarded-for': 'not an ip' },
    });
    expect(clientIp(request)).toBe('unknown');
    expect(clientKey(request, 'scope with spaces')).toBe('scopewithspaces:unknown');
  });
});

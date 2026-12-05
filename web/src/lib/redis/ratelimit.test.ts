import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRateLimitAsync, rateLimit, type RateLimitStore } from '../ratelimit';

let keyCounter = 0;
function uniqueKey(prefix = 'redis-test') {
  keyCounter += 1;
  return `${prefix}-${keyCounter}`;
}

describe('distributed rate limiter', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('uses the distributed store when it is available', async () => {
    const limit = vi.fn(async () => ({ success: true, reset: Date.now() + 60_000 }));
    const factory = vi.fn(() => ({ limit }) as RateLimitStore);
    const rateLimitAsync = createRateLimitAsync(factory);

    const key = uniqueKey();
    expect(await rateLimitAsync(key, 10, 60_000)).toEqual({ ok: true, retryAfter: 0 });
    expect(factory).toHaveBeenCalledWith(10, 60_000);
    expect(limit).toHaveBeenCalledWith(`turfly:${key}`);
  });

  it('derives Retry-After from the distributed reset timestamp', async () => {
    const limit = vi.fn(async () => ({ success: false, reset: Date.now() + 2_500 }));
    const rateLimitAsync = createRateLimitAsync(() => ({ limit }));

    const result = await rateLimitAsync(uniqueKey(), 5, 60_000);
    expect(result).toEqual({ ok: false, retryAfter: 3 });
  });

  it('falls back to the bounded memory limiter when Redis is absent', async () => {
    const rateLimitAsync = createRateLimitAsync(() => null);
    const key = uniqueKey();

    expect((await rateLimitAsync(key, 1, 60_000)).ok).toBe(true);
    const blocked = await rateLimitAsync(key, 1, 60_000);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfter).toBeGreaterThanOrEqual(1);
  });

  it('falls back to memory when the distributed store throws', async () => {
    const rateLimitAsync = createRateLimitAsync(() => ({
      limit: async () => {
        throw new Error('network down');
      },
    }));
    const key = uniqueKey();

    expect((await rateLimitAsync(key, 1, 60_000)).ok).toBe(true);
    expect((await rateLimitAsync(key, 1, 60_000)).ok).toBe(false);
  });

  it('falls back to memory when the store factory throws', async () => {
    const rateLimitAsync = createRateLimitAsync(() => {
      throw new Error('client unavailable');
    });
    const key = uniqueKey();

    expect((await rateLimitAsync(key, 1, 60_000)).ok).toBe(true);
    expect((await rateLimitAsync(key, 1, 60_000)).ok).toBe(false);
  });

  it('normalises limits and windows before creating a store', async () => {
    const factory = vi.fn(() => null);
    const rateLimitAsync = createRateLimitAsync(factory);

    await rateLimitAsync(uniqueKey(), Number.NaN, Number.NaN);
    expect(factory).toHaveBeenCalledWith(1, 60_000);

    await rateLimitAsync(uniqueKey(), 2.9, 1_000.7);
    expect(factory).toHaveBeenCalledWith(2, 1_000);
  });

  it('shares the fallback bucket with the synchronous compatibility API', async () => {
    const rateLimitAsync = createRateLimitAsync(() => null);
    const key = uniqueKey();

    expect(rateLimit(key, 1, 60_000).ok).toBe(true);
    expect((await rateLimitAsync(key, 1, 60_000)).ok).toBe(false);
  });
});

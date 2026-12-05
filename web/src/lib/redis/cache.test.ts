import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CACHE_TTL_DEFAULT_SECONDS,
  CACHE_TTL_MAX_SECONDS,
  CACHE_TTL_MIN_SECONDS,
  CachePolicyError,
  createTenantCache,
  normalizeCacheTtlSeconds,
  tenantCacheKey,
  type CacheRedisClient,
} from './cache';
import { RedisKeyError } from './keys';

const SCOPE = { tenantId: 'tenant-a', venueId: 'venue-1' };

function createFakeClient() {
  const store = new Map<string, unknown>();
  const get = vi.fn(async (key: string) => (store.has(key) ? store.get(key) : null));
  const set = vi.fn(
    async (key: string, value: unknown, opts?: { ex?: number; nx?: boolean }) => {
      if (opts?.nx && store.has(key)) return null;
      store.set(key, value);
      return 'OK';
    }
  );
  const del = vi.fn(async (...keys: string[]) => {
    let deleted = 0;
    for (const key of keys) {
      if (store.delete(key)) deleted += 1;
    }
    return deleted;
  });
  const scan = vi.fn(async (_cursor: string | number, opts?: { match?: string }) => {
    const match = opts?.match ?? '*';
    const prefix = match.endsWith('*') ? match.slice(0, -1) : match;
    return ['0', [...store.keys()].filter((key) => key.startsWith(prefix))] as [
      string,
      string[],
    ];
  });

  return {
    client: { get, set, del, scan } as unknown as CacheRedisClient,
    store,
    get,
    set,
    del,
    scan,
  };
}

describe('tenant-aware cache', () => {
  beforeEach(() => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('round-trips JSON-safe values and applies TTL seconds', async () => {
    const fake = createFakeClient();
    const cache = createTenantCache(() => fake.client);
    const value = { slug: 'alpha', sports: ['football'], active: true };

    expect(await cache.set(SCOPE, 'venue-profile', 'profile', value, 120)).toBe(true);
    expect(await cache.get(SCOPE, 'venue-profile', 'profile')).toEqual(value);

    const redisKey = tenantCacheKey(SCOPE, 'venue-profile', 'profile');
    expect(fake.set).toHaveBeenCalledWith(
      redisKey,
      { v: 1, value },
      { ex: 120 }
    );
    expect(fake.store.has(redisKey)).toBe(true);

    expect(await cache.delete(SCOPE, 'venue-profile', 'profile')).toBe(true);
    expect(await cache.get(SCOPE, 'venue-profile', 'profile')).toBeNull();
  });

  it('namespaces every key by tenant and venue without exposing the raw key', () => {
    const first = tenantCacheKey(SCOPE, 'venue-profile', 'raw-key-value');
    const otherTenant = tenantCacheKey(
      { tenantId: 'tenant-b', venueId: 'venue-1' },
      'venue-profile',
      'raw-key-value'
    );
    const otherVenue = tenantCacheKey(
      { tenantId: 'tenant-a', venueId: 'venue-2' },
      'venue-profile',
      'raw-key-value'
    );

    expect(first).toContain(':t:tenant-a:v:venue-1:');
    expect(first).not.toContain('raw-key-value');
    expect(new Set([first, otherTenant, otherVenue]).size).toBe(3);
    expect(tenantCacheKey(SCOPE, 'venue-profile', 'raw-key-value')).toBe(first);
    expect(() => tenantCacheKey({}, 'venue-profile', 'raw-key-value')).toThrow(RedisKeyError);
  });

  it('bounds cache TTL values', () => {
    expect(normalizeCacheTtlSeconds(undefined)).toBe(CACHE_TTL_DEFAULT_SECONDS);
    expect(normalizeCacheTtlSeconds(Number.NaN)).toBe(CACHE_TTL_DEFAULT_SECONDS);
    expect(normalizeCacheTtlSeconds(0)).toBe(CACHE_TTL_MIN_SECONDS);
    expect(normalizeCacheTtlSeconds(-10)).toBe(CACHE_TTL_MIN_SECONDS);
    expect(normalizeCacheTtlSeconds(10 ** 9)).toBe(CACHE_TTL_MAX_SECONDS);
  });

  it('rejects PII, tokens, payment data and private namespaces', async () => {
    const fake = createFakeClient();
    const cache = createTenantCache(() => fake.client);

    await expect(cache.set(SCOPE, 'customers', 'one', { id: 'c1' })).rejects.toBeInstanceOf(
      CachePolicyError
    );
    await expect(
      cache.set(SCOPE, 'platform-admin', 'one', { total: 1 })
    ).rejects.toBeInstanceOf(CachePolicyError);
    await expect(
      cache.set(SCOPE, 'venue-profile', 'one', { email: 'fan@example.com' })
    ).rejects.toMatchObject({ code: 'unsafe_value' });
    await expect(
      cache.set(SCOPE, 'venue-profile', 'two', { access_token: 'abc' })
    ).rejects.toMatchObject({ code: 'unsafe_value' });
    await expect(
      cache.set(SCOPE, 'venue-profile', 'three', { payment_id: 'pay_123' })
    ).rejects.toMatchObject({ code: 'unsafe_value' });
    await expect(
      cache.set(
        SCOPE,
        'venue-profile',
        'four',
        'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0.signature'
      )
    ).rejects.toMatchObject({ code: 'unsafe_value' });

    expect(fake.set).not.toHaveBeenCalled();
  });

  it('rejects values that are not JSON serializable', async () => {
    const fake = createFakeClient();
    const cache = createTenantCache(() => fake.client);

    await expect(cache.set(SCOPE, 'venue-profile', 'bigint', { count: 1n })).rejects.toMatchObject(
      { code: 'not_json_safe' }
    );

    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    await expect(cache.set(SCOPE, 'venue-profile', 'cyclic', cyclic)).rejects.toBeInstanceOf(
      CachePolicyError
    );

    await expect(
      cache.set(SCOPE, 'venue-profile', 'function', () => 'nope')
    ).rejects.toMatchObject({ code: 'not_json_safe' });
  });

  it('is a safe no-op when Redis is not configured', async () => {
    const cache = createTenantCache(() => null);

    expect(await cache.get(SCOPE, 'venue-profile', 'profile')).toBeNull();
    expect(await cache.set(SCOPE, 'venue-profile', 'profile', { slug: 'alpha' })).toBe(false);
    expect(await cache.delete(SCOPE, 'venue-profile', 'profile')).toBe(false);
    expect(await cache.invalidateScope(SCOPE)).toBe(0);
    expect(await cache.invalidateNamespace(SCOPE, 'venue-profile')).toBe(0);
  });

  it('invalidates a scope and namespace without touching other tenants', async () => {
    const fake = createFakeClient();
    const cache = createTenantCache(() => fake.client);
    const otherVenue = { tenantId: 'tenant-a', venueId: 'venue-2' };
    const otherTenant = { tenantId: 'tenant-b', venueId: 'venue-1' };

    await cache.set(SCOPE, 'venue-profile', 'one', { slug: 'one' });
    await cache.set(SCOPE, 'availability', 'two', { open: true });
    await cache.set(otherVenue, 'venue-profile', 'three', { slug: 'three' });
    await cache.set(otherTenant, 'venue-profile', 'four', { slug: 'four' });

    expect(await cache.invalidateNamespace(SCOPE, 'venue-profile')).toBe(1);
    expect(await cache.get(SCOPE, 'venue-profile', 'one')).toBeNull();
    expect(await cache.get(SCOPE, 'availability', 'two')).toEqual({ open: true });

    expect(await cache.invalidateScope(SCOPE)).toBe(1);
    expect(await cache.get(SCOPE, 'availability', 'two')).toBeNull();
    expect(await cache.get(otherVenue, 'venue-profile', 'three')).toEqual({ slug: 'three' });
    expect(await cache.get(otherTenant, 'venue-profile', 'four')).toEqual({ slug: 'four' });
  });
});

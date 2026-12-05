import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  IDEMPOTENCY_TTL_DEFAULT_SECONDS,
  IDEMPOTENCY_TTL_MAX_SECONDS,
  IDEMPOTENCY_TTL_MIN_SECONDS,
  IdempotencyError,
  createIdempotencyStore,
  idempotencyCacheKey,
  normalizeIdempotencyKey,
  normalizeIdempotencyOperation,
  normalizeIdempotencyTtlSeconds,
  type IdempotencyRedisClient,
} from './idempotency';
import { RedisKeyError } from './keys';

const SCOPE = { tenantId: 'tenant-a', venueId: 'venue-1' };

function createFakeClient() {
  const store = new Map<string, unknown>();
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

  return {
    client: { set, del } as unknown as IdempotencyRedisClient,
    store,
    set,
    del,
  };
}

describe('idempotency helpers', () => {
  beforeEach(() => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('namespaces and hashes keys by tenant, venue and operation', () => {
    const key = idempotencyCacheKey(SCOPE, 'booking.create', 'client-key-123');
    expect(key).toContain('turfly:idem:v1:t:tenant-a:v:venue-1:booking.create:');
    expect(key).not.toContain('client-key-123');
    expect(idempotencyCacheKey(SCOPE, 'booking.create', 'client-key-123')).toBe(key);
    expect(
      idempotencyCacheKey(
        { tenantId: 'tenant-b', venueId: 'venue-1' },
        'booking.create',
        'client-key-123'
      )
    ).not.toBe(key);
    expect(
      idempotencyCacheKey(SCOPE, 'booking.cancel', 'client-key-123')
    ).not.toBe(key);
    expect(() => idempotencyCacheKey({}, 'booking.create', 'client-key-123')).toThrow(
      RedisKeyError
    );
  });

  it('validates operations and caller keys', () => {
    expect(normalizeIdempotencyOperation('Booking.Create')).toBe('booking.create');
    expect(() => normalizeIdempotencyOperation('has space')).toThrow(IdempotencyError);
    expect(() => normalizeIdempotencyOperation('')).toThrow(IdempotencyError);
    expect(normalizeIdempotencyKey('abc-123:def_ghi.jkl~mno')).toBe('abc-123:def_ghi.jkl~mno');
    expect(() => normalizeIdempotencyKey('')).toThrow(IdempotencyError);
    expect(() => normalizeIdempotencyKey('with/slash')).toThrow(IdempotencyError);
    expect(() => normalizeIdempotencyKey('x'.repeat(129))).toThrow(IdempotencyError);
  });

  it('bounds idempotency TTL values', () => {
    expect(normalizeIdempotencyTtlSeconds(undefined)).toBe(IDEMPOTENCY_TTL_DEFAULT_SECONDS);
    expect(normalizeIdempotencyTtlSeconds(Number.NaN)).toBe(IDEMPOTENCY_TTL_DEFAULT_SECONDS);
    expect(normalizeIdempotencyTtlSeconds(0)).toBe(IDEMPOTENCY_TTL_MIN_SECONDS);
    expect(normalizeIdempotencyTtlSeconds(10 ** 9)).toBe(IDEMPOTENCY_TTL_MAX_SECONDS);
  });

  it('claims once, reports duplicates and allows release for retry', async () => {
    const fake = createFakeClient();
    const store = createIdempotencyStore(() => fake.client);

    const first = await store.claim(SCOPE, 'booking.create', 'client-key-123', 600);
    expect(first.status).toBe('claimed');
    expect(first.ttlSeconds).toBe(600);
    expect(fake.set).toHaveBeenCalledWith(
      first.key,
      { v: 1, at: expect.any(Number) },
      { nx: true, ex: 600 }
    );

    const second = await store.claim(SCOPE, 'booking.create', 'client-key-123', 600);
    expect(second.status).toBe('duplicate');

    const stored = fake.store.get(first.key);
    expect(JSON.stringify(stored)).not.toContain('client-key-123');

    expect(await store.release(SCOPE, 'booking.create', 'client-key-123')).toBe(true);
    expect((await store.claim(SCOPE, 'booking.create', 'client-key-123')).status).toBe(
      'claimed'
    );
  });

  it('returns unavailable without Redis and never fails silently', async () => {
    const store = createIdempotencyStore(() => null);

    const claim = await store.claim(SCOPE, 'booking.create', 'client-key-123');
    expect(claim.status).toBe('unavailable');
    expect(claim.key).toContain('turfly:idem:v1:');
    expect(await store.release(SCOPE, 'booking.create', 'client-key-123')).toBe(false);
  });

  it('returns an error status when Redis throws', async () => {
    const client = {
      set: vi.fn(async () => {
        throw new Error('network down');
      }),
      del: vi.fn(async () => 0),
    } as unknown as IdempotencyRedisClient;
    const store = createIdempotencyStore(() => client);

    const claim = await store.claim(SCOPE, 'booking.create', 'client-key-123');
    expect(claim.status).toBe('error');
    expect(await store.release(SCOPE, 'booking.create', 'client-key-123')).toBe(false);
  });
});

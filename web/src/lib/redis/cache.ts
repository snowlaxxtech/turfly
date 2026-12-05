/**
 * Tenant-aware cache for non-private, JSON-safe values.
 *
 * Keys always include the tenant and/or venue scope. Values containing PII,
 * tokens, payment data, customer records or private admin data are rejected
 * before anything is written. Cache failures never break the request path.
 */
import { createHash } from 'node:crypto';
import type { Redis } from '@upstash/redis';
import { structuredLog } from '@/lib/analytics/logger';
import {
  containsLikelyPiiValue,
  containsPiiKey,
  isPlainObject,
  looksLikePiiString,
} from '@/lib/analytics/pii';
import { getRedisClient } from './client';
import {
  normalizeKeyPart,
  normalizeNamespace,
  scopedKeyPrefix,
  type TenantScope,
} from './keys';

export const CACHE_TTL_DEFAULT_SECONDS = 60;
export const CACHE_TTL_MIN_SECONDS = 5;
export const CACHE_TTL_MAX_SECONDS = 86_400;
export const CACHE_MAX_VALUE_BYTES = 64_000;

const FORBIDDEN_NAMESPACE =
  /(token|secret|password|passwd|otp|payment|refund|payout|card|invoice|customer|guest|booking|hold|session|admin|private|pii|phone|email|contact|staff|(^|[._-])auth([._-]|$)|(^|[._-])user(s)?([._-]|$))/i;

const SENSITIVE_VALUE_KEY =
  /(^|_)(password|passwd|secret|token|otp|authorization|cookie|api[_-]?key|service[_-]?role|card|card_number|cvv|upi|ifsc|account_number|payment|payment_id|razorpay|refund|payout|aadhaar|pan|session)(_|$)/i;

const MAX_SCAN_ITERATIONS = 100;

export type CacheRedisClient = Pick<Redis, 'get' | 'set' | 'del' | 'scan'>;
export type CacheClientProvider = () => CacheRedisClient | null;

export type CachePolicyErrorCode = 'unsafe_value' | 'not_json_safe' | 'value_too_large';

export class CachePolicyError extends Error {
  readonly code: CachePolicyErrorCode;

  constructor(code: CachePolicyErrorCode, message: string) {
    super(message);
    this.name = 'CachePolicyError';
    this.code = code;
  }
}

interface CacheEnvelope {
  v: 1;
  value: unknown;
}

export interface TenantCache {
  get<T>(scope: TenantScope, namespace: string, key: string): Promise<T | null>;
  set<T>(
    scope: TenantScope,
    namespace: string,
    key: string,
    value: T,
    ttlSeconds?: number
  ): Promise<boolean>;
  delete(scope: TenantScope, namespace: string, key: string): Promise<boolean>;
  invalidateScope(scope: TenantScope): Promise<number>;
  invalidateNamespace(scope: TenantScope, namespace: string): Promise<number>;
}

export function normalizeCacheTtlSeconds(ttlSeconds?: number): number {
  if (ttlSeconds === undefined || !Number.isFinite(ttlSeconds)) {
    return CACHE_TTL_DEFAULT_SECONDS;
  }
  return Math.min(
    CACHE_TTL_MAX_SECONDS,
    Math.max(CACHE_TTL_MIN_SECONDS, Math.floor(ttlSeconds))
  );
}

export function tenantCachePrefix(scope: TenantScope): string {
  return scopedKeyPrefix('cache', scope);
}

export function tenantCacheKey(scope: TenantScope, namespace: string, key: string): string {
  const prefix = tenantCachePrefix(scope);
  const safeNamespace = normalizeNamespace(namespace);
  if (FORBIDDEN_NAMESPACE.test(safeNamespace)) {
    throw new CachePolicyError(
      'unsafe_value',
      `Cache namespace "${safeNamespace}" is reserved for private or sensitive data.`
    );
  }
  const safeKey = normalizeKeyPart(key);
  if (looksLikePiiString(safeKey)) {
    throw new CachePolicyError('unsafe_value', 'Cache keys must not contain personal data.');
  }
  const digest = createHash('sha256').update(safeKey).digest('hex').slice(0, 32);
  return `${prefix}:${safeNamespace}:${digest}`;
}

function containsSensitiveValueKey(value: unknown, depth = 0): boolean {
  if (depth > 6) return true;
  if (Array.isArray(value)) {
    return value.some((item) => containsSensitiveValueKey(item, depth + 1));
  }
  if (!isPlainObject(value)) return false;
  for (const [key, child] of Object.entries(value)) {
    if (SENSITIVE_VALUE_KEY.test(key)) return true;
    if (containsSensitiveValueKey(child, depth + 1)) return true;
  }
  return false;
}

export function assertCacheableValue(value: unknown): void {
  if (
    containsPiiKey(value) ||
    containsLikelyPiiValue(value) ||
    containsSensitiveValueKey(value)
  ) {
    throw new CachePolicyError(
      'unsafe_value',
      'Cache values must not contain personal, token or payment data.'
    );
  }
}

function toJsonSafeValue(value: unknown): unknown {
  assertCacheableValue(value);

  let serialized: string | undefined;
  try {
    serialized = JSON.stringify(value);
  } catch {
    throw new CachePolicyError('not_json_safe', 'Cache values must be JSON serializable.');
  }
  if (serialized === undefined) {
    throw new CachePolicyError('not_json_safe', 'Cache values must be JSON serializable.');
  }
  if (serialized.length > CACHE_MAX_VALUE_BYTES) {
    throw new CachePolicyError('value_too_large', 'Cache value exceeds the size limit.');
  }
  try {
    return JSON.parse(serialized) as unknown;
  } catch {
    throw new CachePolicyError('not_json_safe', 'Cache values must be JSON serializable.');
  }
}

function defaultClient(): CacheRedisClient | null {
  return getRedisClient();
}

async function invalidatePrefix(client: CacheRedisClient, prefix: string): Promise<number> {
  let cursor: string | number = '0';
  let deleted = 0;
  let iterations = 0;

  try {
    do {
      const [nextCursor, keys] = (await client.scan(cursor, {
        match: `${prefix}*`,
        count: 100,
      })) as [string, string[]];
      cursor = nextCursor;
      if (keys.length > 0) deleted += await client.del(...keys);
      iterations += 1;
      if (iterations >= MAX_SCAN_ITERATIONS) {
        structuredLog('warn', 'cache.invalidate_truncated', {});
        break;
      }
    } while (String(cursor) !== '0');
  } catch {
    structuredLog('warn', 'cache.invalidate_failed', {});
  }

  return deleted;
}

export function createTenantCache(getClient: CacheClientProvider = defaultClient): TenantCache {
  return {
    async get<T>(scope: TenantScope, namespace: string, key: string): Promise<T | null> {
      const redisKey = tenantCacheKey(scope, namespace, key);
      const client = getClient();
      if (!client) return null;

      try {
        const stored = await client.get<CacheEnvelope>(redisKey);
        if (!isPlainObject(stored) || stored.v !== 1 || !('value' in stored)) return null;
        return stored.value === null || stored.value === undefined ? null : (stored.value as T);
      } catch {
        structuredLog('warn', 'cache.get_failed', {});
        return null;
      }
    },

    async set<T>(
      scope: TenantScope,
      namespace: string,
      key: string,
      value: T,
      ttlSeconds?: number
    ): Promise<boolean> {
      const redisKey = tenantCacheKey(scope, namespace, key);
      const safeValue = toJsonSafeValue(value);
      const ttl = normalizeCacheTtlSeconds(ttlSeconds);
      const client = getClient();
      if (!client) return false;

      try {
        const result = await client.set(
          redisKey,
          { v: 1, value: safeValue } satisfies CacheEnvelope,
          { ex: ttl }
        );
        return result === 'OK';
      } catch {
        structuredLog('warn', 'cache.set_failed', {});
        return false;
      }
    },

    async delete(scope: TenantScope, namespace: string, key: string): Promise<boolean> {
      const redisKey = tenantCacheKey(scope, namespace, key);
      const client = getClient();
      if (!client) return false;

      try {
        return (await client.del(redisKey)) > 0;
      } catch {
        structuredLog('warn', 'cache.delete_failed', {});
        return false;
      }
    },

    async invalidateScope(scope: TenantScope): Promise<number> {
      const client = getClient();
      if (!client) return 0;
      return invalidatePrefix(client, tenantCachePrefix(scope));
    },

    async invalidateNamespace(scope: TenantScope, namespace: string): Promise<number> {
      const prefix = `${tenantCachePrefix(scope)}:${normalizeNamespace(namespace)}`;
      const client = getClient();
      if (!client) return 0;
      return invalidatePrefix(client, prefix);
    },
  };
}

export const tenantCache = createTenantCache();

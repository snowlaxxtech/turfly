/**
 * Idempotency key helpers for money and inventory mutations.
 *
 * Redis is a fast distributed pre-check, not the source of truth. Database
 * unique constraints and transactions must still enforce idempotency. Keys are
 * namespaced by tenant and/or venue and the caller-supplied key is hashed.
 */
import type { Redis } from '@upstash/redis';
import { structuredLog } from '@/lib/analytics/logger';
import { getRedisClient } from './client';
import { hashKeyPart, normalizeKeyPart, scopedKeyPrefix, type TenantScope } from './keys';

export const IDEMPOTENCY_TTL_DEFAULT_SECONDS = 86_400;
export const IDEMPOTENCY_TTL_MIN_SECONDS = 60;
export const IDEMPOTENCY_TTL_MAX_SECONDS = 604_800;
export const IDEMPOTENCY_KEY_MAX_LENGTH = 128;

const OPERATION_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._~:-]+$/;

export type IdempotencyErrorCode = 'invalid_operation' | 'invalid_key';

export class IdempotencyError extends Error {
  readonly code: IdempotencyErrorCode;

  constructor(code: IdempotencyErrorCode, message: string) {
    super(message);
    this.name = 'IdempotencyError';
    this.code = code;
  }
}

export type IdempotencyClaimStatus = 'claimed' | 'duplicate' | 'unavailable' | 'error';

export interface IdempotencyClaim {
  status: IdempotencyClaimStatus;
  key: string;
  ttlSeconds: number;
}

export type IdempotencyRedisClient = Pick<Redis, 'set' | 'del'>;
export type IdempotencyClientProvider = () => IdempotencyRedisClient | null;

export function normalizeIdempotencyTtlSeconds(ttlSeconds?: number): number {
  if (ttlSeconds === undefined || !Number.isFinite(ttlSeconds)) {
    return IDEMPOTENCY_TTL_DEFAULT_SECONDS;
  }
  return Math.min(
    IDEMPOTENCY_TTL_MAX_SECONDS,
    Math.max(IDEMPOTENCY_TTL_MIN_SECONDS, Math.floor(ttlSeconds))
  );
}

export function normalizeIdempotencyOperation(operation: string): string {
  const value = operation.trim().toLowerCase();
  if (!OPERATION_PATTERN.test(value)) {
    throw new IdempotencyError(
      'invalid_operation',
      'Idempotency operations must be 1-64 lowercase letters, numbers, dots, dashes or underscores.'
    );
  }
  return value;
}

export function normalizeIdempotencyKey(key: string): string {
  let value: string;
  try {
    value = normalizeKeyPart(key, IDEMPOTENCY_KEY_MAX_LENGTH);
  } catch {
    throw new IdempotencyError(
      'invalid_key',
      `Idempotency keys must be 1-${IDEMPOTENCY_KEY_MAX_LENGTH} characters.`
    );
  }
  if (!IDEMPOTENCY_KEY_PATTERN.test(value)) {
    throw new IdempotencyError(
      'invalid_key',
      'Idempotency keys may contain letters, numbers, dots, dashes, underscores, colons and tildes.'
    );
  }
  return value;
}

export function idempotencyPrefix(scope: TenantScope): string {
  return scopedKeyPrefix('idem', scope);
}

export function idempotencyCacheKey(
  scope: TenantScope,
  operation: string,
  key: string
): string {
  return `${idempotencyPrefix(scope)}:${normalizeIdempotencyOperation(
    operation
  )}:${hashKeyPart(normalizeIdempotencyKey(key))}`;
}

let unavailableLogged = false;

function logUnavailable(): void {
  if (unavailableLogged) return;
  unavailableLogged = true;
  structuredLog(
    process.env.NODE_ENV === 'production' ? 'warn' : 'info',
    'idempotency.redis_unavailable',
    {}
  );
}

function defaultClient(): IdempotencyRedisClient | null {
  return getRedisClient();
}

export function createIdempotencyStore(
  getClient: IdempotencyClientProvider = defaultClient
) {
  return {
    key(scope: TenantScope, operation: string, key: string): string {
      return idempotencyCacheKey(scope, operation, key);
    },

    async claim(
      scope: TenantScope,
      operation: string,
      key: string,
      ttlSeconds?: number
    ): Promise<IdempotencyClaim> {
      const redisKey = idempotencyCacheKey(scope, operation, key);
      const ttl = normalizeIdempotencyTtlSeconds(ttlSeconds);
      const client = getClient();
      if (!client) {
        logUnavailable();
        return { status: 'unavailable', key: redisKey, ttlSeconds: ttl };
      }

      try {
        const result = await client.set(
          redisKey,
          { v: 1, at: Date.now() },
          { nx: true, ex: ttl }
        );
        return {
          status: result === 'OK' ? 'claimed' : 'duplicate',
          key: redisKey,
          ttlSeconds: ttl,
        };
      } catch {
        structuredLog('warn', 'idempotency.claim_failed', {});
        return { status: 'error', key: redisKey, ttlSeconds: ttl };
      }
    },

    async release(scope: TenantScope, operation: string, key: string): Promise<boolean> {
      const redisKey = idempotencyCacheKey(scope, operation, key);
      const client = getClient();
      if (!client) {
        logUnavailable();
        return false;
      }

      try {
        return (await client.del(redisKey)) > 0;
      } catch {
        structuredLog('warn', 'idempotency.release_failed', {});
        return false;
      }
    },
  };
}

export const idempotencyStore = createIdempotencyStore();

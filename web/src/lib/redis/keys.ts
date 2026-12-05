import { createHash } from 'node:crypto';

export const REDIS_KEY_BASE = 'turfly';

const SCOPE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

export type RedisKeyErrorCode =
  | 'invalid_scope'
  | 'invalid_namespace'
  | 'invalid_key';

export class RedisKeyError extends Error {
  readonly code: RedisKeyErrorCode;

  constructor(code: RedisKeyErrorCode, message: string) {
    super(message);
    this.name = 'RedisKeyError';
    this.code = code;
  }
}

export interface TenantScope {
  tenantId?: string | null;
  venueId?: string | null;
}

export interface NormalizedScope {
  tenant: string | null;
  venue: string | null;
}

function cleanSegment(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export function normalizeTenantScope(scope: TenantScope): NormalizedScope {
  const tenant = cleanSegment(scope.tenantId);
  const venue = cleanSegment(scope.venueId);
  if (!tenant && !venue) {
    throw new RedisKeyError(
      'invalid_scope',
      'A tenantId or venueId is required for every tenant-aware Redis key.'
    );
  }
  if (tenant && !SCOPE_SEGMENT.test(tenant)) {
    throw new RedisKeyError('invalid_scope', 'tenantId contains unsupported characters.');
  }
  if (venue && !SCOPE_SEGMENT.test(venue)) {
    throw new RedisKeyError('invalid_scope', 'venueId contains unsupported characters.');
  }
  return { tenant, venue };
}

export function scopedKeyPrefix(base: string, scope: TenantScope): string {
  const { tenant, venue } = normalizeTenantScope(scope);
  const parts = [REDIS_KEY_BASE, base, 'v1'];
  if (tenant) parts.push('t', tenant);
  if (venue) parts.push('v', venue);
  return parts.join(':');
}

export function normalizeNamespace(namespace: string): string {
  const value = namespace.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{0,63}$/.test(value)) {
    throw new RedisKeyError(
      'invalid_namespace',
      'Cache namespaces must be 1-64 lowercase letters, numbers, dots, dashes or underscores.'
    );
  }
  return value;
}

export function normalizeKeyPart(value: string, maxLength = 512): string {
  if (typeof value !== 'string') {
    throw new RedisKeyError('invalid_key', 'Key must be a string.');
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLength) {
    throw new RedisKeyError('invalid_key', `Key must be 1-${maxLength} characters.`);
  }
  return trimmed;
}

export function hashKeyPart(value: string): string {
  return createHash('sha256').update(value).digest('hex').slice(0, 32);
}

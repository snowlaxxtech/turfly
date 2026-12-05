/**
 * Public entry point for tenant-aware Redis cache helpers.
 * Implementation lives in ./redis/cache.ts and is server-only.
 */
export {
  CACHE_MAX_VALUE_BYTES,
  CACHE_TTL_DEFAULT_SECONDS,
  CACHE_TTL_MAX_SECONDS,
  CACHE_TTL_MIN_SECONDS,
  CachePolicyError,
  assertCacheableValue,
  createTenantCache,
  normalizeCacheTtlSeconds,
  tenantCache,
  tenantCacheKey,
  tenantCachePrefix,
  type CacheClientProvider,
  type CachePolicyErrorCode,
  type CacheRedisClient,
  type TenantCache,
} from './redis/cache';
export type { TenantScope } from './redis/keys';

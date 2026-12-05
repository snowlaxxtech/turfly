// Bounded fixed-window rate limiter.
//
// `rateLimit` is the synchronous, process-local fallback kept for existing API
// routes. It is correct for a single Node instance / local development, but it
// is NOT a distributed limiter. Prefer `rateLimitAsync` for security-sensitive
// limits when Upstash Redis is configured; it uses a distributed sliding window
// and falls back to this bounded store with an explicit operational log.
//
// The map is bounded so a spoofed header/identifier cannot grow memory without
// limit. Identifiers (IPs) are validated and never logged.

import { Ratelimit } from '@upstash/ratelimit';
import { structuredLog } from './analytics/logger';
import { getRedisClient, isRedisConfigured } from './redis/client';

const NAMESPACE = 'turfly';
const MAX_BUCKETS = 10_000;
const SWEEP_INTERVAL_MS = 60_000;

export interface RateLimitResult {
  ok: boolean;
  retryAfter: number;
}

export interface RateLimitStore {
  limit(identifier: string): Promise<{ success: boolean; reset: number }>;
}

export type RateLimitStoreFactory = (
  limit: number,
  windowMs: number
) => RateLimitStore | null;

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();
let lastSweepAt = 0;
let fallbackLogged = false;

function normalizeLimit(limit: number): number {
  return Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 1;
}

function normalizeWindow(windowMs: number): number {
  return Number.isFinite(windowMs) && windowMs > 0 ? Math.floor(windowMs) : 60_000;
}

function logOperationalFallback(reason: string): void {
  if (fallbackLogged) return;
  fallbackLogged = true;
  structuredLog(
    process.env.NODE_ENV === 'production' ? 'warn' : 'info',
    'ratelimit.memory_fallback',
    { reason }
  );
}

function safeKeyPart(value: string): string {
  const cleaned = value
    .toLowerCase()
    .replace(/[^a-z0-9:._-]/g, '')
    .slice(0, 96);
  return cleaned || 'unknown';
}

/** Stable, collision-resistant namespace for every limiter key. */
export function rateLimitBucketKey(key: string): string {
  return `${NAMESPACE}:${safeKeyPart(key)}`;
}

function evictExpired(now: number): void {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

function evictSoonestToExpire(): void {
  let oldestKey: string | null = null;
  let oldestResetAt = Number.POSITIVE_INFINITY;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt < oldestResetAt) {
      oldestResetAt = bucket.resetAt;
      oldestKey = key;
    }
  }
  if (oldestKey !== null) buckets.delete(oldestKey);
}

function maintain(now: number): void {
  if (now - lastSweepAt >= SWEEP_INTERVAL_MS || buckets.size >= MAX_BUCKETS) {
    evictExpired(now);
    lastSweepAt = now;
  }
  while (buckets.size >= MAX_BUCKETS) evictSoonestToExpire();
}

function memoryRateLimit(
  key: string,
  safeLimit: number,
  safeWindow: number
): RateLimitResult {
  const now = Date.now();
  maintain(now);

  const bucketKey = rateLimitBucketKey(key);
  const bucket = buckets.get(bucketKey);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(bucketKey, { count: 1, resetAt: now + safeWindow });
    return { ok: true, retryAfter: 0 };
  }

  if (bucket.count >= safeLimit) {
    return {
      ok: false,
      retryAfter: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    };
  }

  bucket.count += 1;
  return { ok: true, retryAfter: 0 };
}

const distributedStores = new Map<string, Ratelimit>();

function upstashStore(limit: number, windowMs: number): RateLimitStore | null {
  const storeKey = `${limit}:${windowMs}`;
  const existing = distributedStores.get(storeKey);
  if (existing) return existing;

  const client = getRedisClient();
  if (!client) return null;

  const store = new Ratelimit({
    redis: client,
    limiter: Ratelimit.slidingWindow(limit, `${windowMs} ms`),
    prefix: `turfly:ratelimit:${limit}:${windowMs}`,
    timeout: 1_500,
  });
  distributedStores.set(storeKey, store);
  return store;
}

export function createRateLimitAsync(
  storeFactory: RateLimitStoreFactory = upstashStore
): (key: string, limit: number, windowMs: number) => Promise<RateLimitResult> {
  return async function rateLimitAsync(
    key: string,
    limit: number,
    windowMs: number
  ): Promise<RateLimitResult> {
    const safeLimit = normalizeLimit(limit);
    const safeWindow = normalizeWindow(windowMs);

    let store: RateLimitStore | null = null;
    try {
      store = storeFactory(safeLimit, safeWindow);
    } catch {
      structuredLog('warn', 'ratelimit.store_unavailable', {});
      store = null;
    }

    if (!store) {
      logOperationalFallback(
        isRedisConfigured() ? 'redis_client_unavailable' : 'redis_not_configured'
      );
      return memoryRateLimit(key, safeLimit, safeWindow);
    }

    try {
      const result = await store.limit(rateLimitBucketKey(key));
      if (result.success) return { ok: true, retryAfter: 0 };
      const resetInMs = Number.isFinite(result.reset)
        ? result.reset - Date.now()
        : safeWindow;
      return { ok: false, retryAfter: Math.max(1, Math.ceil(resetInMs / 1000)) };
    } catch {
      structuredLog('warn', 'ratelimit.redis_failed_fallback', {});
      return memoryRateLimit(key, safeLimit, safeWindow);
    }
  };
}

/**
 * Distributed-aware limiter for security-sensitive call sites. Callers must
 * `await` this function. Without Upstash credentials it uses the same bounded
 * process-local store as `rateLimit` and logs the operational fallback.
 */
export const rateLimitAsync = createRateLimitAsync();

/**
 * Synchronous compatibility API used by existing routes and server actions.
 * Process-local only. When Redis is configured but this sync API is called,
 * the fallback is logged so the call site can be migrated to `rateLimitAsync`.
 */
export function rateLimit(
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const configured = isRedisConfigured();
  if (configured || process.env.NODE_ENV === 'production') {
    logOperationalFallback(configured ? 'sync_api_uses_memory' : 'redis_not_configured');
  }
  return memoryRateLimit(key, normalizeLimit(limit), normalizeWindow(windowMs));
}

/**
 * `Retry-After` header for a 429 response. Returns an empty object for allowed
 * results so callers can spread it unconditionally.
 */
export function retryAfterHeaders(
  result: { ok: boolean; retryAfter: number }
): Record<string, string> {
  if (result.ok || !Number.isFinite(result.retryAfter) || result.retryAfter <= 0) return {};
  return { 'Retry-After': String(Math.max(1, Math.ceil(result.retryAfter))) };
}

function normalizeIp(value: string | null): string | null {
  if (!value) return null;
  let ip = value.trim().toLowerCase();
  if (!ip) return null;

  if (ip.startsWith('[')) {
    const end = ip.indexOf(']');
    if (end === -1) return null;
    ip = ip.slice(1, end);
  } else if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(ip)) {
    ip = ip.slice(0, ip.lastIndexOf(':'));
  }

  // Normalise IPv4-mapped IPv6 to its IPv4 form for stable buckets.
  ip = ip.replace(/^::ffff:/, '');
  if (!/^[0-9a-f:.]{2,64}$/.test(ip)) return null;
  return ip;
}

function firstHeaderIp(value: string | null): string | null {
  const first = value?.split(',')[0]?.trim() || '';
  return normalizeIp(first);
}

/**
 * Best-effort client IP.
 *
 * Prefer headers set/overwritten by the hosting edge. `x-forwarded-for` is only
 * a fallback because an untrusted client can supply it unless the proxy
 * overwrites the chain. Never use this value for authorisation.
 */
export function clientIp(req: Pick<Request, 'headers'>): string {
  const cf = firstHeaderIp(req.headers.get('cf-connecting-ip'));
  if (cf) return cf;
  const real = firstHeaderIp(req.headers.get('x-real-ip'));
  if (real) return real;
  const forwarded = firstHeaderIp(req.headers.get('x-forwarded-for'));
  if (forwarded) return forwarded;
  return 'unknown';
}

export function clientKey(req: Pick<Request, 'headers'>, scope: string): string {
  const safeScope = scope
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 32) || 'default';
  return `${safeScope}:${clientIp(req)}`;
}

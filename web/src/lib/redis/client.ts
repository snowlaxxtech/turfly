import 'server-only';
/**
 * Server-only Upstash Redis client factory.
 *
 * Upstash Redis is approved for distributed rate limits, idempotency keys and
 * tenant-aware cache only. The REST token is a server secret: never import this
 * module from a Client Component and never log the URL or token.
 *
 * When credentials are absent the factory returns null instead of throwing so a
 * local or credential-less deployment keeps working with its documented
 * fallbacks. Callers that enforce security limits must log and use their bounded
 * local fallback rather than failing open silently.
 */
import { Redis } from '@upstash/redis';
import { structuredLog } from '@/lib/analytics/logger';

export const REDIS_URL_ENV = 'UPSTASH_REDIS_REST_URL';
export const REDIS_TOKEN_ENV = 'UPSTASH_REDIS_REST_TOKEN';

export type RedisEnv = Record<string, string | undefined>;

export type RedisConfig =
  | { status: 'configured'; url: string; token: string }
  | { status: 'not_configured'; missing: string[]; invalidUrl: boolean };

export interface RedisStatus {
  status: 'configured' | 'not_configured';
  missing: string[];
  invalidUrl: boolean;
}

function isLoopbackHost(hostname: string): boolean {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]' ||
    hostname === '::1'
  );
}

export function isSafeRedisUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.username || parsed.password) return false;
    if (parsed.protocol === 'https:') return true;
    return (
      parsed.protocol === 'http:' &&
      process.env.NODE_ENV !== 'production' &&
      isLoopbackHost(parsed.hostname)
    );
  } catch {
    return false;
  }
}

export function readRedisConfig(source: RedisEnv = process.env): RedisConfig {
  assertServerOnly();
  const url = source[REDIS_URL_ENV]?.trim() ?? '';
  const token = source[REDIS_TOKEN_ENV]?.trim() ?? '';
  const missing: string[] = [];
  if (!url) missing.push(REDIS_URL_ENV);
  if (!token) missing.push(REDIS_TOKEN_ENV);

  if (missing.length > 0) {
    return { status: 'not_configured', missing, invalidUrl: false };
  }
  if (!isSafeRedisUrl(url)) {
    return { status: 'not_configured', missing: [], invalidUrl: true };
  }
  return { status: 'configured', url, token };
}

export function redisStatus(source: RedisEnv = process.env): RedisStatus {
  const config = readRedisConfig(source);
  if (config.status === 'configured') {
    return { status: 'configured', missing: [], invalidUrl: false };
  }
  return { status: 'not_configured', missing: config.missing, invalidUrl: config.invalidUrl };
}

export function isRedisConfigured(source: RedisEnv = process.env): boolean {
  return readRedisConfig(source).status === 'configured';
}

function assertServerOnly(): void {
  if (typeof window !== 'undefined' || typeof document !== 'undefined') {
    throw new Error(
      'Upstash Redis is server-only. Do not import @/lib/redis from a client component.'
    );
  }
}

let cachedClient: Redis | null | undefined;
let notConfiguredLogged = false;

function logNotConfigured(config: Extract<RedisConfig, { status: 'not_configured' }>): void {
  if (notConfiguredLogged) return;
  notConfiguredLogged = true;
  structuredLog(
    process.env.NODE_ENV === 'production' ? 'warn' : 'info',
    'redis.not_configured',
    { missing: config.missing.slice(), invalidUrl: config.invalidUrl }
  );
}

/**
 * Returns a shared Upstash client, or null when the deployment is not
 * configured. Never throws for missing credentials.
 */
export function getRedisClient(source?: RedisEnv): Redis | null {
  assertServerOnly();
  const useCache = source === undefined;
  if (useCache && cachedClient !== undefined) return cachedClient;

  const config = readRedisConfig(source ?? process.env);
  if (config.status === 'not_configured') {
    logNotConfigured(config);
    if (useCache) cachedClient = null;
    return null;
  }

  try {
    const client = new Redis({
      url: config.url,
      token: config.token,
      retry: { retries: 1, backoff: () => 100 },
    });
    if (useCache) cachedClient = client;
    return client;
  } catch {
    structuredLog('error', 'redis.client_init_failed', {});
    if (useCache) cachedClient = null;
    return null;
  }
}

/** Test-only hook; never creates network connections. */
export function resetRedisClientForTests(): void {
  cachedClient = undefined;
  notConfiguredLogged = false;
}

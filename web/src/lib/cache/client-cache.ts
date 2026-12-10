'use client';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const MEMORY_CACHE = new Map<string, CacheEntry<unknown>>();
const DEFAULT_TTL_MS = 45_000;

export function readClientCache<T>(key: string): T | null {
  const entry = MEMORY_CACHE.get(key) as CacheEntry<T> | undefined;
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    MEMORY_CACHE.delete(key);
    return null;
  }
  return entry.value;
}

export function writeClientCache<T>(key: string, value: T, ttlMs = DEFAULT_TTL_MS): void {
  MEMORY_CACHE.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
}

export function invalidateClientCache(prefix: string): void {
  for (const key of MEMORY_CACHE.keys()) {
    if (key.startsWith(prefix)) MEMORY_CACHE.delete(key);
  }
}

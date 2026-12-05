import { Redis } from '@upstash/redis';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  REDIS_TOKEN_ENV,
  REDIS_URL_ENV,
  getRedisClient,
  isRedisConfigured,
  isSafeRedisUrl,
  readRedisConfig,
  redisStatus,
  resetRedisClientForTests,
} from './client';

const CONFIGURED = {
  [REDIS_URL_ENV]: 'https://example.upstash.io',
  [REDIS_TOKEN_ENV]: 'secret-token-value',
};

describe('Upstash Redis configuration', () => {
  beforeEach(() => {
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    resetRedisClientForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    resetRedisClientForTests();
  });

  it('reports NOT_CONFIGURED when credentials are absent', () => {
    expect(readRedisConfig({})).toEqual({
      status: 'not_configured',
      missing: [REDIS_URL_ENV, REDIS_TOKEN_ENV],
      invalidUrl: false,
    });
    expect(isRedisConfigured({})).toBe(false);
    expect(getRedisClient({})).toBeNull();
  });

  it('requires both URL and token', () => {
    expect(readRedisConfig({ [REDIS_URL_ENV]: CONFIGURED[REDIS_URL_ENV] })).toEqual({
      status: 'not_configured',
      missing: [REDIS_TOKEN_ENV],
      invalidUrl: false,
    });
    expect(readRedisConfig({ [REDIS_TOKEN_ENV]: 'token' })).toEqual({
      status: 'not_configured',
      missing: [REDIS_URL_ENV],
      invalidUrl: false,
    });
  });

  it('never exposes credentials through the status helper', () => {
    const status = redisStatus(CONFIGURED);
    expect(status).toEqual({ status: 'configured', missing: [], invalidUrl: false });
    expect(JSON.stringify(status)).not.toContain('secret-token-value');
    expect(JSON.stringify(status)).not.toContain('example.upstash.io');
  });

  it('rejects unsafe or malformed URLs and embedded credentials', () => {
    expect(isSafeRedisUrl('https://example.upstash.io')).toBe(true);
    expect(isSafeRedisUrl('http://localhost:8079')).toBe(true);
    expect(isSafeRedisUrl('http://example.upstash.io')).toBe(false);
    expect(isSafeRedisUrl('ftp://example.upstash.io')).toBe(false);
    expect(isSafeRedisUrl('https://user:pass@example.upstash.io')).toBe(false);
    expect(isSafeRedisUrl('not a url')).toBe(false);
    expect(readRedisConfig({ [REDIS_URL_ENV]: 'not a url', [REDIS_TOKEN_ENV]: 'token' })).toEqual({
      status: 'not_configured',
      missing: [],
      invalidUrl: true,
    });
  });

  it('creates a client without network access when configured', () => {
    const client = getRedisClient(CONFIGURED);
    expect(client).toBeInstanceOf(Redis);
  });
});

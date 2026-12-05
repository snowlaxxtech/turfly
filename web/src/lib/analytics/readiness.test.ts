import { describe, expect, it, vi } from 'vitest';
import {
  buildHealthBody,
  buildReadinessBody,
  classifySupabaseProbe,
  healthHttpStatus,
  probeSupabaseRest,
  readSupabaseProbeConfig,
  readinessHttpStatus,
} from './readiness';

const NOW = new Date('2026-11-01T00:00:00.000Z');
const ENV = {
  NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'public-anon-key',
};

describe('health and readiness status logic', () => {
  it('builds a liveness body without dependency details', () => {
    const body = buildHealthBody(NOW);
    expect(body).toEqual({
      status: 'ok',
      service: 'turfly-web',
      timestamp: NOW.toISOString(),
    });
    expect(healthHttpStatus()).toBe(200);
  });

  it('classifies probe status codes', () => {
    expect(classifySupabaseProbe(200, 12)).toMatchObject({ ready: true, reason: 'ok' });
    expect(classifySupabaseProbe(204, 12).ready).toBe(true);
    expect(classifySupabaseProbe(401, 12)).toMatchObject({
      ready: false,
      reason: 'unauthorized',
    });
    expect(classifySupabaseProbe(403, 12).ready).toBe(false);
    expect(classifySupabaseProbe(429, 12)).toMatchObject({
      ready: false,
      reason: 'dependency_error',
    });
    expect(classifySupabaseProbe(500, 12)).toMatchObject({
      ready: false,
      reason: 'dependency_error',
    });
    expect(classifySupabaseProbe(404, 12)).toMatchObject({
      ready: false,
      reason: 'unexpected_response',
    });
    expect(classifySupabaseProbe(0, 12)).toMatchObject({
      ready: false,
      reason: 'network_error',
    });
  });

  it('maps readiness to 200/503 and never exposes stacks or secrets', () => {
    const ready = classifySupabaseProbe(200, 4);
    const failed = classifySupabaseProbe(500, 9);
    expect(readinessHttpStatus(ready)).toBe(200);
    expect(readinessHttpStatus(failed)).toBe(503);

    const body = buildReadinessBody(failed, NOW);
    const serialised = JSON.stringify(body);
    expect(body.status).toBe('not_ready');
    expect(body.checks.supabase).toMatchObject({
      status: 'fail',
      latency_ms: 9,
      reason: 'dependency_error',
    });
    expect(serialised).not.toContain('stack');
    expect(serialised).not.toContain('password');
    expect(serialised).not.toContain('example.supabase.co');
  });

  it('reads config without logging or returning credentials', () => {
    expect(readSupabaseProbeConfig({})).toEqual({ ok: false, reason: 'not_configured' });
    expect(
      readSupabaseProbeConfig({
        NEXT_PUBLIC_SUPABASE_URL: 'not-a-url',
        NEXT_PUBLIC_SUPABASE_ANON_KEY: 'key',
      })
    ).toEqual({ ok: false, reason: 'invalid_configuration' });

    const config = readSupabaseProbeConfig(ENV);
    expect(config.ok).toBe(true);
    if (config.ok) {
      expect(config.config.url).toBe('https://example.supabase.co');
      expect(config.config.key).toBe('public-anon-key');
    }
  });
});

describe('Supabase REST readiness probe', () => {
  it('probes the public venue view with a short GET request', async () => {
    const fetchImpl = vi.fn(async () => new Response(null, { status: 200 }));
    const result = await probeSupabaseRest(ENV, { fetchImpl: fetchImpl as typeof fetch });

    expect(result).toMatchObject({ ready: true, reason: 'ok', statusCode: 200 });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://example.supabase.co/rest/v1/public_venues?select=slug&limit=1');
    expect(init.method).toBe('GET');
    expect(init.redirect).toBe('error');
    const headers = init.headers as Record<string, string>;
    expect(headers.apikey).toBe('public-anon-key');
    expect(headers.Authorization).toBe('Bearer public-anon-key');
  });

  it('returns 503-equivalent failure for unauthorized and server errors', async () => {
    const unauthorized = await probeSupabaseRest(ENV, {
      fetchImpl: (async () => new Response(null, { status: 401 })) as typeof fetch,
    });
    expect(unauthorized).toMatchObject({ ready: false, reason: 'unauthorized' });
    expect(readinessHttpStatus(unauthorized)).toBe(503);

    const failed = await probeSupabaseRest(ENV, {
      fetchImpl: (async () => new Response(null, { status: 503 })) as typeof fetch,
    });
    expect(failed).toMatchObject({ ready: false, reason: 'dependency_error' });
    expect(readinessHttpStatus(failed)).toBe(503);
  });

  it('does not call the network when Supabase is not configured', async () => {
    const fetchImpl = vi.fn();
    const result = await probeSupabaseRest({}, { fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(result).toMatchObject({ ready: false, reason: 'not_configured' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('maps network failures and timeouts without throwing', async () => {
    const network = await probeSupabaseRest(ENV, {
      fetchImpl: (async () => {
        throw new Error('network down');
      }) as typeof fetch,
    });
    expect(network).toMatchObject({ ready: false, reason: 'network_error' });

    const timeout = await probeSupabaseRest(ENV, {
      timeoutMs: 250,
      fetchImpl: ((_url: string, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        })) as typeof fetch,
    });
    expect(timeout).toMatchObject({ ready: false, reason: 'timeout' });
  });
});

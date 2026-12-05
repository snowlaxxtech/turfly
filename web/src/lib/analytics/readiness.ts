/**
 * Pure liveness/readiness helpers plus a short Supabase REST probe.
 *
 * Readiness never exposes configuration values, response bodies or stack
 * traces. Missing credentials are a dependency failure (503), not a crash.
 */

export const READY_TIMEOUT_MS = 1_500;

export type ReadinessReason =
  | 'ok'
  | 'not_configured'
  | 'invalid_configuration'
  | 'timeout'
  | 'network_error'
  | 'unauthorized'
  | 'dependency_error'
  | 'unexpected_response';

export interface ReadinessResult {
  ready: boolean;
  reason: ReadinessReason;
  latencyMs: number;
  statusCode?: number;
}

export interface HealthBody {
  status: 'ok';
  service: 'turfly-web';
  timestamp: string;
}

export interface ReadyBody {
  status: 'ready' | 'not_ready';
  service: 'turfly-web';
  timestamp: string;
  checks: {
    supabase: {
      status: 'ok' | 'fail';
      latency_ms: number;
      reason: ReadinessReason;
    };
  };
}

export function buildHealthBody(now: Date = new Date()): HealthBody {
  return {
    status: 'ok',
    service: 'turfly-web',
    timestamp: now.toISOString(),
  };
}

export function healthHttpStatus(): 200 {
  return 200;
}

export function classifySupabaseProbe(statusCode: number, latencyMs = 0): ReadinessResult {
  const latency = Number.isFinite(latencyMs) ? Math.max(0, Math.round(latencyMs)) : 0;
  if (!Number.isFinite(statusCode) || statusCode <= 0) {
    return { ready: false, reason: 'network_error', latencyMs: latency };
  }
  if (statusCode >= 200 && statusCode < 400) {
    return { ready: true, reason: 'ok', latencyMs: latency, statusCode };
  }
  if (statusCode === 401 || statusCode === 403) {
    return { ready: false, reason: 'unauthorized', latencyMs: latency, statusCode };
  }
  if (statusCode === 408 || statusCode === 425 || statusCode === 429 || statusCode >= 500) {
    return { ready: false, reason: 'dependency_error', latencyMs: latency, statusCode };
  }
  return { ready: false, reason: 'unexpected_response', latencyMs: latency, statusCode };
}

export function readinessHttpStatus(result: ReadinessResult): 200 | 503 {
  return result.ready ? 200 : 503;
}

export function buildReadinessBody(
  result: ReadinessResult,
  now: Date = new Date()
): ReadyBody {
  return {
    status: result.ready ? 'ready' : 'not_ready',
    service: 'turfly-web',
    timestamp: now.toISOString(),
    checks: {
      supabase: {
        status: result.ready ? 'ok' : 'fail',
        latency_ms: result.latencyMs,
        reason: result.reason,
      },
    },
  };
}

export interface SupabaseProbeConfig {
  url: string;
  key: string;
}

export type SupabaseProbeConfigResult =
  | { ok: true; config: SupabaseProbeConfig }
  | { ok: false; reason: 'not_configured' | 'invalid_configuration' };

export function readSupabaseProbeConfig(
  env: Record<string, string | undefined> = process.env
): SupabaseProbeConfigResult {
  const rawUrl = env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!rawUrl || !key) return { ok: false, reason: 'not_configured' };

  try {
    const url = new URL(rawUrl);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
      return { ok: false, reason: 'invalid_configuration' };
    }
    return {
      ok: true,
      config: { url: url.toString().replace(/\/+$/, ''), key },
    };
  } catch {
    return { ok: false, reason: 'invalid_configuration' };
  }
}

export interface ProbeDependencies {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/**
 * HEAD the Supabase REST root with the public anon/publishable key. Redirects
 * are refused so a misconfigured URL cannot follow to another origin.
 */
export async function probeSupabaseRest(
  env: Record<string, string | undefined> = process.env,
  deps: ProbeDependencies = {}
): Promise<ReadinessResult> {
  const config = readSupabaseProbeConfig(env);
  if (!config.ok) {
    return { ready: false, reason: config.reason, latencyMs: 0 };
  }

  const fetchImpl = deps.fetchImpl ?? fetch;
  const timeoutMs = Math.max(250, Math.min(deps.timeoutMs ?? READY_TIMEOUT_MS, 5_000));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = Date.now();

  try {
    const response = await fetchImpl(`${config.config.url}/rest/v1/public_venues?select=slug&limit=1`, {
      method: 'GET',
      redirect: 'error',
      cache: 'no-store',
      signal: controller.signal,
      headers: {
        apikey: config.config.key,
        Authorization: `Bearer ${config.config.key}`,
        Accept: 'application/json',
      },
    });
    return classifySupabaseProbe(response.status, Date.now() - startedAt);
  } catch {
    return {
      ready: false,
      reason: controller.signal.aborted ? 'timeout' : 'network_error',
      latencyMs: Math.max(0, Date.now() - startedAt),
    };
  } finally {
    clearTimeout(timer);
  }
}

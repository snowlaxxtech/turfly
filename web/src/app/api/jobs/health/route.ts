import { NextResponse } from 'next/server';
import { getRequestId, structuredLog } from '@/lib/analytics/logger';
import { verifyWorkerRequest } from '@/lib/jobs/auth';
import { getJobHealth } from '@/lib/jobs/service';
import { clientKey, rateLimit } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const revalidate = 0;

const RATE_LIMIT = 120;
const RATE_WINDOW_MS = 60_000;

const NO_STORE = {
  'Cache-Control': 'no-store',
  Pragma: 'no-cache',
  'X-Content-Type-Options': 'nosniff',
} as const;

function jsonError(
  code: string,
  status: number,
  requestId: string,
  extraHeaders: Record<string, string> = {}
) {
  return NextResponse.json(
    { data: null, error: { code, request_id: requestId } },
    { status, headers: { ...NO_STORE, 'X-Request-Id': requestId, ...extraHeaders } }
  );
}

/**
 * Internal queue health. It requires the worker/cron secret when configured and
 * returns 503 with a reason when jobs or pgmq are unavailable. It never returns
 * payloads, message bodies, customer data or credentials.
 */
export async function GET(req: Request) {
  const requestId = getRequestId(req);

  const limited = rateLimit(clientKey(req, 'jobs_health'), RATE_LIMIT, RATE_WINDOW_MS);
  if (!limited.ok) {
    structuredLog('warn', 'jobs_health_rate_limited', {
      request_id: requestId,
      retry_after_s: limited.retryAfter,
    });
    return jsonError('rate_limited', 429, requestId, {
      'Retry-After': String(limited.retryAfter),
    });
  }

  const auth = verifyWorkerRequest(req.headers);
  if (!auth.ok) {
    if (auth.reason === 'not_configured') {
      structuredLog('warn', 'jobs_health_disabled', {
        request_id: requestId,
        reason: 'worker_secret_not_configured',
      });
      return jsonError('jobs_not_configured', 503, requestId);
    }

    structuredLog('warn', 'jobs_health_unauthorized', {
      request_id: requestId,
      reason: auth.reason,
    });
    return jsonError('unauthorized', 401, requestId);
  }

  try {
    const health = await getJobHealth();
    const unavailable = health.backend !== 'pgmq' || health.status === 'unavailable';

    structuredLog(unavailable ? 'warn' : 'info', 'jobs_health_checked', {
      request_id: requestId,
      status: health.status,
      backend: health.backend,
      reason: health.reason,
      queue_count: health.queues.length,
      total_depth: health.totals.depth,
      dead_letters: health.totals.deadLetters,
    });

    return NextResponse.json(
      {
        data: health,
        error: unavailable
          ? { code: health.reason ?? 'jobs_backend_unavailable', request_id: requestId }
          : null,
      },
      {
        status: unavailable ? 503 : 200,
        headers: { ...NO_STORE, 'X-Request-Id': requestId },
      }
    );
  } catch {
    structuredLog('error', 'jobs_health_failed', {
      request_id: requestId,
      reason: 'unexpected_health_error',
    });
    return jsonError('jobs_health_failed', 500, requestId);
  }
}

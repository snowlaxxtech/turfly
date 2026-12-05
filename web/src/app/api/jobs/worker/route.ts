import { NextResponse } from 'next/server';
import { getRequestId, structuredLog } from '@/lib/analytics/logger';
import { verifyWorkerRequest } from '@/lib/jobs/auth';
import { runJobs } from '@/lib/jobs/service';
import { clientKey, rateLimit } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const revalidate = 0;

const RATE_LIMIT = 30;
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

async function handleWorkerRequest(req: Request) {
  const requestId = getRequestId(req);

  const limited = rateLimit(clientKey(req, 'jobs_worker'), RATE_LIMIT, RATE_WINDOW_MS);
  if (!limited.ok) {
    structuredLog('warn', 'jobs_worker_rate_limited', {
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
      structuredLog('warn', 'jobs_worker_disabled', {
        request_id: requestId,
        reason: 'worker_secret_not_configured',
      });
      return jsonError('jobs_not_configured', 503, requestId);
    }

    structuredLog('warn', 'jobs_worker_unauthorized', {
      request_id: requestId,
      reason: auth.reason,
    });
    return jsonError('unauthorized', 401, requestId);
  }

  try {
    const summary = await runJobs();
    const backendUnavailable =
      summary.backend === 'unavailable' ||
      summary.reason === 'jobs_schema_missing' ||
      summary.reason === 'not_configured';

    structuredLog(summary.ok ? 'info' : 'warn', 'jobs_worker_run', {
      request_id: requestId,
      backend: summary.backend,
      reason: summary.reason,
      processed: summary.processed,
      succeeded: summary.succeeded,
      retried: summary.retried,
      dead_lettered: summary.deadLettered,
      discarded: summary.discarded,
      errors: summary.errors,
    });

    return NextResponse.json(
      {
        data: summary,
        error: backendUnavailable
          ? { code: summary.reason ?? 'jobs_backend_unavailable', request_id: requestId }
          : null,
      },
      {
        status: backendUnavailable ? 503 : 200,
        headers: { ...NO_STORE, 'X-Request-Id': requestId },
      }
    );
  } catch {
    structuredLog('error', 'jobs_worker_failed', {
      request_id: requestId,
      reason: 'unexpected_worker_error',
    });
    return jsonError('jobs_worker_failed', 500, requestId);
  }
}

/** Vercel Cron uses GET with a bearer CRON_SECRET. */
export async function GET(req: Request) {
  return handleWorkerRequest(req);
}

export async function POST(req: Request) {
  return handleWorkerRequest(req);
}

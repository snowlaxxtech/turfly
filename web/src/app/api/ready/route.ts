import { NextResponse } from 'next/server';
import { getRequestId, structuredLog } from '@/lib/analytics/logger';
import {
  buildReadinessBody,
  probeSupabaseRest,
  readinessHttpStatus,
} from '@/lib/analytics/readiness';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const revalidate = 0;

/**
 * Readiness: a short probe of Supabase REST. Returns 503 when the dependency
 * is missing, unauthorized, slow or failing. Never returns stack traces,
 * response bodies, credentials or internal URLs.
 */
export async function GET(req: Request) {
  const requestId = getRequestId(req);
  const result = await probeSupabaseRest();
  const status = readinessHttpStatus(result);

  if (!result.ready) {
    structuredLog('warn', 'readiness_failed', {
      request_id: requestId,
      reason: result.reason,
      latency_ms: result.latencyMs,
    });
  }

  return NextResponse.json(buildReadinessBody(result), {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Request-Id': requestId,
    },
  });
}

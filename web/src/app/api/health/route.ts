import { NextResponse } from 'next/server';
import { getRequestId } from '@/lib/analytics/logger';
import { buildHealthBody, healthHttpStatus } from '@/lib/analytics/readiness';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const revalidate = 0;

/** Liveness: process is serving requests. No dependency checks, no secrets. */
export async function GET(req: Request) {
  return NextResponse.json(buildHealthBody(), {
    status: healthHttpStatus(),
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Request-Id': getRequestId(req),
    },
  });
}

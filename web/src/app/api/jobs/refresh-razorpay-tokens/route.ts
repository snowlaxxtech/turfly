import { NextResponse } from 'next/server';
import { verifyWorkerRequest } from '@/lib/jobs/auth';
import { refreshExpiringRazorpayTokens } from '@/lib/payments/razorpay-partner';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const revalidate = 0;

/**
 * Proactive 90-day Razorpay Technology Partner OAuth token refresh cron.
 * Scheduled daily (e.g. Vercel Cron `0 2 * * *`) to track expiring sub-merchant
 * OAuth access tokens (within 14 days of their 90-day validity) and rotate both
 * access_token and refresh_token automatically before expiry.
 */
async function handleRefreshCron(request: Request) {
  const auth = verifyWorkerRequest(request.headers);
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.reason === 'not_configured' ? 'Worker secret not configured.' : 'Unauthorized' },
      { status: auth.reason === 'not_configured' ? 503 : 401 }
    );
  }

  const url = new URL(request.url);
  const daysParam = Number(url.searchParams.get('days') || '14');
  const refreshWithinDays = Number.isFinite(daysParam) && daysParam >= 1 && daysParam <= 89 ? daysParam : 14;

  const summary = await refreshExpiringRazorpayTokens({ refreshWithinDays, limit: 50 });

  return NextResponse.json({
    ok: true,
    refresh_within_days: refreshWithinDays,
    scanned: summary.scanned,
    refreshed: summary.refreshed,
    failed: summary.failed,
  });
}

export async function GET(request: Request) {
  return handleRefreshCron(request);
}

export async function POST(request: Request) {
  return handleRefreshCron(request);
}

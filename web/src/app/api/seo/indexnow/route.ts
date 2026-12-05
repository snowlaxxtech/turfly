import { NextResponse } from 'next/server';
import { resolveAppUrl } from '@/lib/app-url';
import { getGuardContext } from '@/lib/auth/guards';
import { verifyWorkerRequest } from '@/lib/jobs/auth';
import { absoluteUrl, STATIC_INDEXABLE_PATHS } from '@/lib/seo';
import { submitIndexNowUrls } from '@/lib/seo/indexnow';
import { supabaseServerReadClient } from '@/lib/supabase/clients';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const revalidate = 0;

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
  Pragma: 'no-cache',
  'X-Content-Type-Options': 'nosniff',
} as const;

async function isAuthorizedPlatformAdmin(): Promise<boolean> {
  const guard = await getGuardContext();
  if (!guard.user || !guard.isPlatformAdmin) return false;
  try {
    const supabase = await supabaseServerReadClient();
    const { data: assurance, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error || assurance?.currentLevel !== 'aal2') return false;
    return true;
  } catch {
    return false;
  }
}

async function isAuthorizedRequest(req: Request): Promise<boolean> {
  const workerAuth = verifyWorkerRequest(req.headers);
  if (workerAuth.ok) return true;
  return isAuthorizedPlatformAdmin();
}

function defaultKeySiteUrls(): string[] {
  const appUrl = resolveAppUrl();
  return STATIC_INDEXABLE_PATHS.map((entry) => absoluteUrl(appUrl, entry.path));
}

export async function POST(req: Request) {
  const authorized = await isAuthorizedRequest(req);
  if (!authorized) {
    return NextResponse.json(
      { data: null, error: { code: 'unauthorized' } },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  let requestedUrls: string[] | undefined;
  let requestedHost: string | undefined;

  const contentType = req.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      const body = (await req.json()) as { urls?: unknown; host?: unknown } | null;
      if (body && Array.isArray(body.urls)) {
        requestedUrls = body.urls.filter((item): item is string => typeof item === 'string');
      }
      if (body && typeof body.host === 'string' && body.host.trim()) {
        requestedHost = body.host.trim();
      }
    } catch {
      return NextResponse.json(
        { data: null, error: { code: 'invalid_json' } },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
  }

  const urls = requestedUrls && requestedUrls.length > 0 ? requestedUrls : defaultKeySiteUrls();
  const result = await submitIndexNowUrls(urls, requestedHost);

  return NextResponse.json(
    {
      data: result,
      error: result.ok ? null : { code: result.error || 'indexnow_failed' },
    },
    {
      status: result.ok ? 200 : result.status >= 400 ? result.status : 502,
      headers: NO_STORE_HEADERS,
    }
  );
}

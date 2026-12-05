import { NextResponse } from 'next/server';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import {
  buildTruecallerDeepLink,
  generateTruecallerNonce,
  getTruecallerConfig,
} from '@/lib/verification/truecaller';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const SESSION_TTL_MS = 10 * 60_000;

export async function POST(request: Request) {
  const limited = await rateLimitAsync(clientKey(request, 'truecaller-start'), 20, 60_000);
  if (!limited.ok) {
    return NextResponse.json({ error: 'Too many verification attempts.' }, { status: 429, headers: retryAfterHeaders(limited) });
  }

  const cfg = getTruecallerConfig();
  if (!cfg.configured) {
    return NextResponse.json(
      { error: 'Truecaller SDK is not configured. Set TRUECALLER_APP_KEY in environment.' },
      { status: 501 }
    );
  }
  if (!isServiceRoleConfigured()) {
    return NextResponse.json({ error: 'Server database configuration incomplete.' }, { status: 501 });
  }

  let userId: string | null = null;
  try {
    const supabase = await supabaseServerActionClient();
    const { data: auth } = await supabase.auth.getUser();
    userId = auth.user?.id ?? null;
  } catch {
    userId = null;
  }

  const requestNonce = generateTruecallerNonce();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  const admin = supabaseAdminClient();

  const { error } = await admin.from('phone_verification_sessions').insert({
    request_nonce: requestNonce,
    provider: 'truecaller',
    user_id: userId,
    status: 'pending',
    expires_at: expiresAt,
  });

  if (error) {
    return NextResponse.json({ error: 'Could not start mobile verification session.' }, { status: 500 });
  }

  const deepLink = buildTruecallerDeepLink({ requestNonce, config: cfg });
  return NextResponse.json({
    provider: 'truecaller',
    requestNonce,
    deepLink,
    expiresAt,
  });
}

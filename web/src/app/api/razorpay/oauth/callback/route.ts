import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { structuredLog } from '@/lib/analytics/logger';
import {
  OAUTH_CONTEXT_COOKIE_NAME,
  timingSafeEqualString,
  verifyOAuthStateDetailed,
  type OAuthStatePayload,
} from '@/lib/payments/razorpay-crypto';
import {
  exchangeRazorpayAuthCode,
  RazorpayPartnerError,
  verifySubMerchantRazorpayConnection,
} from '@/lib/payments/razorpay-partner';
import { safeRedirectPath } from '@/lib/url-safety';
import { resolveTrustedAppOrigin } from '@/lib/security/app-origin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function clearOAuthCookie(response: NextResponse, origin: string) {
  const originUrl = new URL(origin);
  const cleanHost = originUrl.hostname.toLowerCase();
  const root = (process.env.ROOT_DOMAIN || '').trim().toLowerCase().replace(/^www\./, '');
  const domain = root && (cleanHost === root || cleanHost.endsWith(`.${root}`)) ? `.${root}` : undefined;
  response.cookies.set(OAUTH_CONTEXT_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: originUrl.protocol === 'https:',
    path: '/api/razorpay/oauth',
    maxAge: 0,
    ...(domain ? { domain } : {}),
  });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = resolveTrustedAppOrigin(request.url);
  const oauthError = url.searchParams.get('error');
  const stateParam = (url.searchParams.get('state') || '').trim();
  const code = (url.searchParams.get('code') || '').trim();

  const cookieStore = await cookies();
  const cookieRaw = cookieStore.get(OAUTH_CONTEXT_COOKIE_NAME)?.value || '';
  const cookieCheck = cookieRaw ? verifyOAuthStateDetailed(cookieRaw) : null;
  const legacyCheck = stateParam.includes('.') ? verifyOAuthStateDetailed(stateParam) : null;

  let verifiedState: OAuthStatePayload | null = null;
  let failureReason: string = 'invalid_state';

  if (cookieCheck?.ok) {
    if (stateParam && timingSafeEqualString(stateParam, cookieCheck.payload.nonce)) {
      verifiedState = cookieCheck.payload;
    } else if (legacyCheck?.ok && legacyCheck.payload.venueId === cookieCheck.payload.venueId) {
      verifiedState = legacyCheck.payload;
    } else if (!stateParam) {
      failureReason = 'missing_state';
    } else {
      failureReason = 'invalid_state';
    }
  } else if (legacyCheck?.ok) {
    verifiedState = legacyCheck.payload;
  } else {
    if (cookieCheck && !cookieCheck.ok && cookieCheck.reason === 'expired') {
      failureReason = 'state_expired';
    } else if (legacyCheck && !legacyCheck.ok && legacyCheck.reason === 'expired') {
      failureReason = 'state_expired';
    } else if (!stateParam && !cookieRaw) {
      failureReason = 'missing_state';
    }
  }

  const returnCandidate =
    verifiedState?.returnTo ||
    (cookieCheck?.ok ? cookieCheck.payload.returnTo : null);
  const venueCandidate =
    verifiedState?.venueId ||
    (cookieCheck?.ok ? cookieCheck.payload.venueId : null);

  const safeReturn = returnCandidate
    ? safeRedirectPath(
        returnCandidate,
        venueCandidate ? `/owner/venues/${venueCandidate}/payments/setup` : '/owner/dashboard'
      )
    : '/owner/dashboard';

  const redirectWithParams = (params: Record<string, string>) => {
    const targetUrl = new URL(safeReturn, origin);
    for (const [k, v] of Object.entries(params)) {
      targetUrl.searchParams.set(k, v);
    }
    const res = NextResponse.redirect(targetUrl);
    clearOAuthCookie(res, origin);
    return res;
  };

  if (oauthError) {
    return redirectWithParams({ razorpay_error: 'oauth_denied' });
  }
  if (!verifiedState) {
    structuredLog('warn', 'razorpay_oauth_state_rejected', {
      reason: failureReason,
      has_code: Boolean(code),
      has_state_param: Boolean(stateParam),
      state_len: stateParam.length,
      has_cookie: Boolean(cookieRaw),
      cookie_reason: cookieCheck && !cookieCheck.ok ? cookieCheck.reason : null,
      legacy_reason: legacyCheck && !legacyCheck.ok ? legacyCheck.reason : null,
    });
    return redirectWithParams({ razorpay_error: failureReason });
  }
  if (!code) {
    return redirectWithParams({ razorpay_error: 'missing_code' });
  }

  // Bind callback strictly to the authenticated session that initiated OAuth (CSRF protection).
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user || auth.user.id !== verifiedState.userId) {
    return redirectWithParams({ razorpay_error: 'session_mismatch' });
  }

  const { data: member } = await supabase
    .from('venue_members')
    .select('role')
    .eq('venue_id', verifiedState.venueId)
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (!member || member.role !== 'owner') {
    return redirectWithParams({ razorpay_error: 'owner_only' });
  }

  try {
    await exchangeRazorpayAuthCode({
      code,
      venueId: verifiedState.venueId,
      userId: auth.user.id,
    });
    const check = await verifySubMerchantRazorpayConnection({ venueId: verifiedState.venueId });
    if (!check.ok && check.code === 'APP_MODE_MISMATCH') {
      return redirectWithParams({ razorpay_error: 'app_mode_mismatch' });
    }
    if (check.ok && isServiceRoleConfigured()) {
      const admin = supabaseAdminClient();
      await admin
        .from('venues')
        .update({
          payment_provider: 'RAZORPAY',
          pg_is_verified: true,
          updated_at: new Date().toISOString(),
        })
        .eq('id', verifiedState.venueId);
    }
    return redirectWithParams({ razorpay: 'connected' });
  } catch (err) {
    const errCode = err instanceof RazorpayPartnerError ? err.code.toLowerCase() : 'exchange_failed';
    return redirectWithParams({ razorpay_error: errCode });
  }
}

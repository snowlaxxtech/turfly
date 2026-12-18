import { NextResponse } from 'next/server';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { verifyOAuthState } from '@/lib/payments/razorpay-crypto';
import {
  exchangeRazorpayAuthCode,
  RazorpayPartnerError,
  verifySubMerchantRazorpayConnection,
} from '@/lib/payments/razorpay-partner';
import { safeRedirectPath } from '@/lib/url-safety';
import { resolveTrustedAppOrigin } from '@/lib/security/app-origin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = resolveTrustedAppOrigin(request.url);
  const oauthError = url.searchParams.get('error');
  const stateParam = url.searchParams.get('state') || '';
  const code = url.searchParams.get('code') || '';

  const state = verifyOAuthState(stateParam);
  const safeReturn = state
    ? safeRedirectPath(state.returnTo, `/owner/venues/${state.venueId}/payments/setup`)
    : '/owner/dashboard';

  const redirectWithError = (errCode: string) => {
    const errUrl = new URL(safeReturn, origin);
    errUrl.searchParams.set('razorpay_error', errCode);
    return NextResponse.redirect(errUrl);
  };

  if (oauthError) {
    return redirectWithError('oauth_denied');
  }
  if (!state || !code) {
    return redirectWithError('invalid_state');
  }

  // Bind callback strictly to the authenticated session that initiated OAuth (CSRF protection).
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user || auth.user.id !== state.userId) {
    return redirectWithError('session_mismatch');
  }

  const { data: member } = await supabase
    .from('venue_members')
    .select('role')
    .eq('venue_id', state.venueId)
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (!member || member.role !== 'owner') {
    return redirectWithError('owner_only');
  }

  try {
    await exchangeRazorpayAuthCode({
      code,
      venueId: state.venueId,
      userId: auth.user.id,
    });
    const check = await verifySubMerchantRazorpayConnection({ venueId: state.venueId });
    if (!check.ok && check.code === 'APP_MODE_MISMATCH') {
      const failUrl = new URL(safeReturn, origin);
      failUrl.searchParams.set('razorpay_error', 'app_mode_mismatch');
      return NextResponse.redirect(failUrl);
    }
    const successUrl = new URL(safeReturn, origin);
    successUrl.searchParams.set('razorpay', 'connected');
    return NextResponse.redirect(successUrl);
  } catch (err) {
    const errCode = err instanceof RazorpayPartnerError ? err.code.toLowerCase() : 'exchange_failed';
    const failUrl = new URL(safeReturn, origin);
    failUrl.searchParams.set('razorpay_error', errCode);
    return NextResponse.redirect(failUrl);
  }
}

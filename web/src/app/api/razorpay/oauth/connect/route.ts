import { NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { OAUTH_CONTEXT_COOKIE_NAME, signOAuthState } from '@/lib/payments/razorpay-crypto';
import { buildRazorpayAuthorizeUrl, RazorpayPartnerError } from '@/lib/payments/razorpay-partner';
import { safeRedirectPath } from '@/lib/url-safety';
import { resolveTrustedAppOrigin } from '@/lib/security/app-origin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const uuidSchema = z.string().uuid();

function cookieDomainForHost(host: string): string | undefined {
  const clean = host.toLowerCase().split(':')[0];
  const root = (process.env.ROOT_DOMAIN || '').trim().toLowerCase().replace(/^www\./, '');
  if (root && (clean === root || clean.endsWith(`.${root}`))) {
    return `.${root}`;
  }
  return undefined;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const venueIdRaw = url.searchParams.get('venue_id') || '';
  const parsedVenue = uuidSchema.safeParse(venueIdRaw);
  const origin = resolveTrustedAppOrigin(request.url);

  if (!parsedVenue.success) {
    return NextResponse.json({ error: 'Valid venue_id is required.' }, { status: 400 });
  }
  const venueId = parsedVenue.data;
  const fallbackReturn = `/owner/venues/${venueId}/payments/setup`;
  const returnTo = safeRedirectPath(url.searchParams.get('return_to'), fallbackReturn);

  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return NextResponse.redirect(
      new URL(`/owner/login?next=${encodeURIComponent(returnTo)}`, origin)
    );
  }

  // Only venue owners may connect a Razorpay settlement account.
  const { data: member } = await supabase
    .from('venue_members')
    .select('role')
    .eq('venue_id', venueId)
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (!member || member.role !== 'owner') {
    const errUrl = new URL(returnTo, origin);
    errUrl.searchParams.set('razorpay_error', 'owner_only');
    return NextResponse.redirect(errUrl);
  }

  try {
    // Send a short 32-char hex `state` to Razorpay (prevents length/dot truncation)
    // and bind full context in a short-lived HttpOnly signed cookie.
    const nonce = randomBytes(16).toString('hex');
    const signedContext = signOAuthState(
      { venueId, userId: auth.user.id, returnTo, nonce },
      900
    );
    const { url: authorizeUrl } = buildRazorpayAuthorizeUrl({
      venueId,
      userId: auth.user.id,
      returnTo,
      stateOverride: nonce,
    });

    const response = NextResponse.redirect(authorizeUrl);
    const originUrl = new URL(origin);
    const domain = cookieDomainForHost(originUrl.hostname);
    response.cookies.set(OAUTH_CONTEXT_COOKIE_NAME, signedContext, {
      httpOnly: true,
      sameSite: 'lax',
      secure: originUrl.protocol === 'https:',
      path: '/api/razorpay/oauth',
      maxAge: 900,
      ...(domain ? { domain } : {}),
    });
    return response;
  } catch (err) {
    const code = err instanceof RazorpayPartnerError ? err.code.toLowerCase() : 'connect_failed';
    const errUrl = new URL(returnTo, origin);
    errUrl.searchParams.set('razorpay_error', code);
    return NextResponse.redirect(errUrl);
  }
}

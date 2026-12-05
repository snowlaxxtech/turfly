import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { safeRedirectPath } from '@/lib/url-safety';
import { resolveTrustedAppOrigin } from '@/lib/security/app-origin';
import { isCurrentOwnerTermsVersion, OWNER_TERMS_COOKIE } from '@/lib/legal/owner-terms';

function safeNext(value: string | null, fallback: string) {
  return safeRedirectPath(value, fallback);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = resolveTrustedAppOrigin(request.url);
  const oauthError = url.searchParams.get('error');
  const code = url.searchParams.get('code');
  const tokenHash = url.searchParams.get('token_hash');
  const otpType = url.searchParams.get('type');
  const next = safeNext(url.searchParams.get('next'), '/owner/onboarding');

  if (oauthError) {
    return NextResponse.redirect(new URL('/owner/login?error=oauth_cancelled', origin));
  }

  const supabase = await supabaseServerActionClient();

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(new URL('/owner/login?error=oauth_failed', origin));
    }

    if (data.user) {
      const meta = (data.user.user_metadata || {}) as Record<string, unknown>;
      const fullName =
        (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
        (typeof meta.name === 'string' && meta.name.trim()) ||
        data.user.email?.split('@')[0] ||
        'Turf Owner';
      await supabase.from('profiles').upsert({
        id: data.user.id,
        full_name: fullName.slice(0, 80),
      });
    }

    const jar = await cookies();
    const acceptedVersion = jar.get(OWNER_TERMS_COOKIE)?.value;
    if (isCurrentOwnerTermsVersion(acceptedVersion)) {
      await supabase.rpc('record_owner_terms_acceptance', {
        p_version: acceptedVersion,
        p_source: 'google_signup',
      });
    }

    const response = NextResponse.redirect(new URL(next, origin));
    response.cookies.delete(OWNER_TERMS_COOKIE);
    return response;
  }

  if (tokenHash && otpType) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: otpType as 'signup' | 'invite' | 'magiclink' | 'recovery' | 'email_change' | 'email',
    });
    if (error) {
      return NextResponse.redirect(new URL('/owner/login?error=verification_failed', origin));
    }
    if (data.user) {
      const meta = (data.user.user_metadata || {}) as Record<string, unknown>;
      if (isCurrentOwnerTermsVersion(meta.terms_version)) {
        try {
          await supabase.rpc('record_owner_terms_acceptance', {
            p_version: meta.terms_version,
            p_source: 'email_confirmation',
          });
        } catch {
          // Onboarding gate will verify acceptance if needed.
        }
      }
    }
    return NextResponse.redirect(new URL(next, origin));
  }

  return NextResponse.redirect(new URL('/owner/login?error=oauth_cancelled', origin));
}

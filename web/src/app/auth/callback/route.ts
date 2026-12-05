import { NextResponse } from 'next/server';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { safeRedirectPath } from '@/lib/url-safety';
import { resolveTrustedAppOrigin } from '@/lib/security/app-origin';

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
  const next = safeNext(url.searchParams.get('next'), '/account/upcoming');

  if (oauthError) {
    return NextResponse.redirect(new URL('/login?error=oauth_cancelled', origin));
  }

  const supabase = await supabaseServerActionClient();

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(new URL('/login?error=verification_failed', origin));
    }
    if (data.user) {
      const meta = (data.user.user_metadata || {}) as Record<string, unknown>;
      const fullName =
        (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
        (typeof meta.name === 'string' && meta.name.trim()) ||
        data.user.email?.split('@')[0] ||
        'BookTurfly Player';
      await supabase.from('profiles').upsert({
        id: data.user.id,
        full_name: fullName.slice(0, 80),
      });
    }
    return NextResponse.redirect(new URL(next, origin));
  }

  if (tokenHash && otpType) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: otpType as 'signup' | 'invite' | 'magiclink' | 'recovery' | 'email_change' | 'email',
    });
    if (error) {
      return NextResponse.redirect(new URL('/login?error=verification_failed', origin));
    }
    if (data.user) {
      const meta = (data.user.user_metadata || {}) as Record<string, unknown>;
      const fullName =
        (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
        (typeof meta.name === 'string' && meta.name.trim()) ||
        data.user.email?.split('@')[0] ||
        'BookTurfly Player';
      await supabase.from('profiles').upsert({
        id: data.user.id,
        full_name: fullName.slice(0, 80),
        phone: typeof meta.phone === 'string' ? meta.phone : null,
      });
    }
    return NextResponse.redirect(new URL(next, origin));
  }

  return NextResponse.redirect(new URL('/auth/verify', origin));
}

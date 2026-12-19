'use server';

import { redirect } from 'next/navigation';
import { cookies, headers } from 'next/headers';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { bookingVerificationProvider } from '@/lib/booking/verification-provider';
import { isSupabaseConfigured } from '@/lib/env-init';
import { rateLimit } from '@/lib/ratelimit';
import { safeRedirectPath } from '@/lib/url-safety';
import { resolveTrustedAppOrigin } from '@/lib/security/app-origin';
import { isCurrentOwnerTermsVersion, OWNER_TERMS_COOKIE, OWNER_TERMS_VERSION } from '@/lib/legal/owner-terms';
import { validateEmailStrict, validateMeaningfulText, validatePhoneStrict } from '@/lib/validation/inputs';

const emailSchema = z.string().email().max(120);
const passwordSchema = z.string().min(8).max(72);

function readOwnerTermsAcceptance(formData: FormData): { version: string } | { error: string } {
  const accepted = String(formData.get('terms_accepted') || '') === 'true';
  const version = String(formData.get('terms_version') || '');
  if (!accepted || !isCurrentOwnerTermsVersion(version)) {
    return { error: 'Read all owner terms and use the accept button before continuing.' };
  }
  return { version };
}

async function recordTermsFromMetadata(
  supabase: Awaited<ReturnType<typeof supabaseServerActionClient>>,
  metadata: Record<string, unknown> | undefined
) {
  const version = metadata?.terms_version;
  if (!isCurrentOwnerTermsVersion(version)) return;
  try {
    await supabase.rpc('record_owner_terms_acceptance', {
      p_version: version,
      p_source: 'signup_metadata',
    });
  } catch {
    // The database also enforces acceptance in the owner onboarding gate.
  }
}

function safeNext(value: unknown, fallback: string) {
  return safeRedirectPath(typeof value === 'string' ? value : '', fallback);
}

async function appOrigin() {
  const hdrs = await headers();
  const host = (hdrs.get('x-forwarded-host') || hdrs.get('host') || '').split(',')[0].trim();
  const proto = (hdrs.get('x-forwarded-proto') || (host.includes('localhost') ? 'http' : 'https'))
    .split(',')[0]
    .trim();
  return resolveTrustedAppOrigin(host ? `${proto}://${host}` : undefined);
}

export async function ownerSignInAction(prev: unknown, formData: FormData) {
  if (!isSupabaseConfigured()) return { error: 'Owner authentication is not configured yet.' };
  const email = emailSchema.safeParse(String(formData.get('email') || '').trim());
  const password = passwordSchema.safeParse(String(formData.get('password') || ''));
  if (!email.success || !password.success) return { error: 'Enter a valid email and an 8+ character password.' };

  const supabase = await supabaseServerActionClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.data, password: password.data });
  if (error) return { error: error.message };
  if (data.user) {
    await supabase.from('profiles').upsert({ id: data.user.id, full_name: data.user.email?.split('@')[0] || 'Turf Owner' });
    await recordTermsFromMetadata(supabase, data.user.user_metadata as Record<string, unknown> | undefined);
    const explicitNext = typeof formData.get('next') === 'string' ? String(formData.get('next')).trim() : '';
    if (explicitNext) {
      redirect(safeNext(explicitNext, '/owner/dashboard'));
    }
    const [adminRes, memberRes] = await Promise.all([
      supabase.from('platform_roles').select('role').eq('user_id', data.user.id),
      supabase.from('venue_members').select('venue_id').eq('user_id', data.user.id).limit(1),
    ]);
    const isAdmin = Boolean(adminRes.data?.some((r: { role?: string }) => r.role === 'platform_admin'));
    const hasVenue = Boolean(memberRes.data && memberRes.data.length > 0);
    if (isAdmin && !hasVenue) redirect('/platform-admin/overview');
    redirect(hasVenue ? '/owner/dashboard' : '/owner/onboarding');
  }
  redirect(safeNext(formData.get('next'), '/owner/dashboard'));
}

export async function ownerSignUpAction(prev: unknown, formData: FormData) {
  if (!isSupabaseConfigured()) return { error: 'Owner authentication is not configured yet.' };
  const terms = readOwnerTermsAcceptance(formData);
  if ('error' in terms) return { error: terms.error };
  if (formData.get('authority') !== 'on') {
    return { error: 'Confirm you are authorised to list this venue business.' };
  }
  const rawName = String(formData.get('name') || '');
  const nameErr = validateMeaningfulText(rawName, 'Full name', 2, 80);
  if (nameErr) return { error: nameErr };
  const emailCheck = validateEmailStrict(formData.get('email'));
  if (!emailCheck.valid) return { error: emailCheck.error || 'Enter a valid email address.' };
  const password = passwordSchema.safeParse(String(formData.get('password') || ''));
  const confirm = String(formData.get('confirm_password') || '');
  if (!password.success) {
    return { error: 'Use a password of at least 8 characters.' };
  }
  if (password.data !== confirm) return { error: 'Passwords do not match.' };

  const name = { data: rawName.replace(/\s+/g, ' ').trim() };
  const email = { data: emailCheck.normalized };

  const supabase = await supabaseServerActionClient();
  const origin = await appOrigin();
  const acceptedAt = new Date().toISOString();
  const { data, error } = await supabase.auth.signUp({
    email: email.data,
    password: password.data,
    options: {
      data: {
        full_name: name.data,
        account_type: 'owner',
        terms_version: terms.version,
        terms_accepted_at: acceptedAt,
      },
      emailRedirectTo: `${origin}/owner/auth/callback?next=${encodeURIComponent('/owner/onboarding')}`,
    },
  });
  if (error) return { error: error.message };
  if (data.session && data.user) {
    await supabase.from('profiles').upsert({ id: data.user.id, full_name: name.data });
    await supabase.rpc('record_owner_terms_acceptance', {
      p_version: terms.version,
      p_source: 'email_signup',
    });
    redirect('/owner/onboarding');
  }
  return { pendingConfirmation: true };
}

export async function signInWithGoogleOwnerLoginAction(prev: unknown, formData: FormData) {
  if (process.env.NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED === 'false') {
    return { error: 'Google sign-in is disabled for this deployment.' };
  }
  if (!isSupabaseConfigured()) return { error: 'Authentication is not configured yet.' };
  const supabase = await supabaseServerActionClient();
  const origin = await appOrigin();
  const next = safeNext(formData.get('next'), '/owner/dashboard');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${origin}/owner/auth/callback?next=${encodeURIComponent(next)}`,
      skipBrowserRedirect: true,
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error) {
    return {
      error: error.message.toLowerCase().includes('provider')
        ? 'Google sign-in needs Google OAuth enabled in Supabase Auth settings.'
        : error.message,
    };
  }
  if (!data.url) return { error: 'Google sign-in could not be started. Check the provider configuration.' };
  redirect(data.url);
}

export async function signInWithGoogleAction(prev: unknown, formData: FormData) {
  if (process.env.NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED === 'false') {
    return { error: 'Google sign-in is disabled for this deployment.' };
  }
  if (!isSupabaseConfigured()) return { error: 'Authentication is not configured yet.' };
  const terms = readOwnerTermsAcceptance(formData);
  if ('error' in terms) return { error: terms.error };
  const supabase = await supabaseServerActionClient();
  const origin = await appOrigin();
  const next = safeNext(formData.get('next'), '/owner/onboarding');
  const jar = await cookies();
  jar.set(OWNER_TERMS_COOKIE, terms.version, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 600,
  });
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${origin}/owner/auth/callback?next=${encodeURIComponent(next)}`,
      skipBrowserRedirect: true,
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error) {
    return {
      error: error.message.toLowerCase().includes('provider')
        ? 'Google sign-in needs Google OAuth enabled in Supabase Auth settings.'
        : error.message,
    };
  }
  if (!data.url) return { error: 'Google sign-in could not be started. Check the provider configuration.' };
  redirect(data.url);
}

export async function acceptOwnerTermsAction(prev: unknown, formData: FormData) {
  if (!isSupabaseConfigured()) return { error: 'Authentication is not configured yet.' };
  const version = String(formData.get('terms_version') || '');
  if (!isCurrentOwnerTermsVersion(version)) {
    return { error: 'This terms version is out of date. Reload the page and read the current version.' };
  }
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: 'Sign in again to accept the owner terms.' };
  const { error } = await supabase.rpc('record_owner_terms_acceptance', {
    p_version: OWNER_TERMS_VERSION,
    p_source: 'terms_page',
  });
  if (error) return { error: 'The acceptance could not be recorded. Try again.' };
  redirect(safeNext(formData.get('next'), '/owner/dashboard'));
}

export async function requestOwnerPasswordReset(prev: unknown, formData: FormData) {
  if (!isSupabaseConfigured()) return { error: 'Authentication is not configured yet.' };
  const email = emailSchema.safeParse(String(formData.get('email') || '').trim());
  if (!email.success) return { error: 'Enter a valid email address.' };
  const supabase = await supabaseServerActionClient();
  const origin = await appOrigin();
  await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${origin}/owner/auth/callback?next=${encodeURIComponent('/owner/reset-password')}`,
  });
  return { ok: true };
}

export async function updateOwnerPassword(prev: unknown, formData: FormData) {
  if (!isSupabaseConfigured()) return { error: 'Authentication is not configured yet.' };
  const password = passwordSchema.safeParse(String(formData.get('password') || ''));
  if (!password.success || password.data !== String(formData.get('confirm_password') || '')) {
    return { error: 'Use a password of at least 8 characters and confirm it.' };
  }
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: 'Open the reset link from your email first.' };
  const { error } = await supabase.auth.updateUser({ password: password.data });
  if (error) return { error: error.message };
  redirect('/owner/login?notice=password_updated');
}

export async function resendOwnerVerification(_prev: unknown, _formData: FormData) {
  if (!isSupabaseConfigured()) return { error: 'Authentication is not configured yet.' };
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user?.email) return { error: 'Sign in first.' };
  const origin = await appOrigin();
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: auth.user.email,
    options: { emailRedirectTo: `${origin}/owner/auth/callback?next=${encodeURIComponent('/owner/onboarding')}` },
  });
  if (error) return { error: error.message };
  return { ok: true };
}

export async function verifyOwnerEmailOtp(_prev: unknown, formData: FormData) {
  if (!isSupabaseConfigured()) return { error: 'Authentication is not configured yet.' };
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user?.email) return { error: 'Sign in first.' };

  const limit = rateLimit(`owner-email-otp:${auth.user.id}`, 10, 10 * 60_000);
  if (!limit.ok) return { error: 'Too many verification attempts. Please wait a few minutes.' };

  const token = String(formData.get('token') || '').replace(/\D/g, '').slice(0, 6);
  if (token.length !== 6) {
    return { error: 'Enter the 6-digit verification code sent from noreply@bookturfly.in.' };
  }

  let { error } = await supabase.auth.verifyOtp({
    email: auth.user.email,
    token,
    type: 'signup',
  });
  if (error) {
    const retry = await supabase.auth.verifyOtp({
      email: auth.user.email,
      token,
      type: 'email',
    });
    error = retry.error;
  }
  if (error) return { error: error.message };
  redirect('/owner/onboarding?email=verified');
}

export async function startOwnerPhoneVerification(prev: unknown, formData: FormData) {
  if (!isSupabaseConfigured()) return { error: 'Authentication is not configured yet.' };
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: 'Sign in first.' };
  const limit = rateLimit(`owner-otp:${auth.user.id}`, 5, 60 * 60_000);
  if (!limit.ok) return { error: `Too many codes requested. Try again in ${Math.ceil(limit.retryAfter / 60)} minutes.` };

  const phoneCheck = validatePhoneStrict(String(formData.get('phone') || ''), 'IN');
  if (!phoneCheck.valid || !phoneCheck.e164) {
    return { error: phoneCheck.error || 'Enter a valid 10-digit Indian mobile number.' };
  }
  const phone = phoneCheck.e164;
  const provider = bookingVerificationProvider();
  if (!provider.configured) {
    return {
      error:
        'WhatsApp OTP is not configured yet (new WhatsApp Business number pending). Use 1-Tap Verify with Truecaller above.',
    };
  }

  const result = await provider.sendOtp({ phone });
  if (!result.ok || !result.challengeId) {
    if (result.error === 'cooldown') {
      return { error: `Wait ${result.retryAfterSeconds || 30} seconds before requesting another WhatsApp OTP.` };
    }
    if (result.error === 'rate_limited') {
      return { error: 'Too many WhatsApp OTP requests for this number. Try again later.' };
    }
    return { error: 'Could not send WhatsApp OTP right now. Try 1-Tap Truecaller above.' };
  }

  return {
    ok: true,
    phone,
    challengeId: result.challengeId,
    devCode: process.env.NODE_ENV !== 'production' && result.developmentOnly ? result.devCode : undefined,
  };
}

export async function verifyOwnerPhone(prev: unknown, formData: FormData) {
  if (!isSupabaseConfigured()) return { error: 'Authentication is not configured yet.' };
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: 'Sign in first.' };
  const limit = rateLimit(`owner-otp-verify:${auth.user.id}`, 10, 10 * 60_000);
  if (!limit.ok) return { error: 'Too many attempts. Please wait before retrying.' };

  const phone = String(formData.get('phone') || '');
  const challengeId = String(formData.get('challenge_id') || '').trim();
  const token = String(formData.get('token') || '').replace(/\D/g, '').slice(0, 6);
  if (!/^\+91[6-9]\d{9}$/.test(phone) || !challengeId) {
    return { error: 'Request a new WhatsApp OTP first.' };
  }
  if (token.length !== 6) return { error: 'Enter the 6-digit code from WhatsApp.' };

  const provider = bookingVerificationProvider();
  if (!provider.configured) {
    return { error: 'WhatsApp OTP is not configured yet. Use 1-Tap Truecaller above.' };
  }

  const verifiedResult = await provider.verifyOtp({ phone, challengeId, code: token });
  if (!verifiedResult.ok) {
    return {
      error:
        verifiedResult.error === 'expired'
          ? 'That WhatsApp code expired. Request a new code.'
          : verifiedResult.error === 'too_many_attempts'
            ? 'Too many wrong attempts. Request a new WhatsApp code.'
            : 'That WhatsApp code is not correct.',
    };
  }

  if (isServiceRoleConfigured()) {
    const admin = supabaseAdminClient();
    const { error: adminErr } = await admin.auth.admin.updateUserById(auth.user.id, {
      phone,
      phone_confirm: true,
    });
    if (adminErr) {
      return { error: adminErr.message || 'Could not confirm this mobile number on your account.' };
    }
    await admin.from('profiles').upsert({ id: auth.user.id, phone } as never, { onConflict: 'id' });
  }

  const status = await supabase.rpc('owner_phone_status');
  const result = Array.isArray(status.data) ? status.data[0] : status.data;
  if (!result?.verified) return { error: 'The phone could not be verified. Please try again.' };
  if (String(formData.get('inline') || '') === 'true') {
    return { ok: true, verified: true, phone };
  }
  redirect('/owner/onboarding?phone=verified');
}

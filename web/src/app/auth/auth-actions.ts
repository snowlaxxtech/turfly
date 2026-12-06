'use server';

import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { isSupabaseConfigured } from '@/lib/env-init';
import { rateLimit } from '@/lib/ratelimit';
import { safeRedirectPath } from '@/lib/url-safety';
import { resolveTrustedAppOrigin } from '@/lib/security/app-origin';
import { validateEmailStrict, validateMeaningfulText, validatePhoneStrict } from '@/lib/validation/inputs';

const emailSchema = z.string().email().max(120);
const passwordSchema = z.string().min(8).max(72);

async function safeRedirect(target: unknown, fallback: string) {
  return safeRedirectPath(typeof target === 'string' ? target : '', fallback);
}

async function appOrigin() {
  const hdrs = await headers();
  const host = (hdrs.get('x-forwarded-host') || hdrs.get('host') || '').split(',')[0].trim();
  const proto = (hdrs.get('x-forwarded-proto') || (host.includes('localhost') ? 'http' : 'https'))
    .split(',')[0]
    .trim();
  return resolveTrustedAppOrigin(host ? `${proto}://${host}` : undefined);
}

export async function signInWithGooglePlayer(prev: unknown, formData: FormData) {
  if (!isSupabaseConfigured()) {
    return { error: 'Authentication is not configured yet. Ask the operator to complete Supabase setup.' };
  }
  if (process.env.NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED === 'false') {
    return { error: 'Google sign-in is disabled for this deployment.' };
  }
  const supabase = await supabaseServerActionClient();
  const origin = await appOrigin();
  const next = await safeRedirect(formData.get('next'), '/account');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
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
  if (!data.url) {
    return { error: 'Google sign-in could not be started. Check the provider configuration.' };
  }
  redirect(data.url);
}

export async function signIn(prev: unknown, formData: FormData) {
  if (!isSupabaseConfigured()) {
    return { error: 'Authentication is not configured yet. Ask the operator to complete Supabase setup (see docs/LAUNCH_CHECKLIST.md).' };
  }
  const email = emailSchema.safeParse(String(formData.get('email') || ''));
  const password = passwordSchema.safeParse(String(formData.get('password') || ''));
  if (!email.success || !password.success) {
    return { error: 'Enter a valid email and a password of at least 8 characters.' };
  }
  const supabase = await supabaseServerActionClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.data, password: password.data });
  if (error) return { error: error.message };
  if (data.user) {
    // Ensure a profile row exists for brand-new DB users
    await supabase.from('profiles').upsert({ id: data.user.id, full_name: data.user.email?.split('@')[0] || 'BookTurfly User' });
  }
  redirect(await safeRedirect(formData.get('next'), '/account'));
}

export async function signUp(prev: unknown, formData: FormData) {
  if (!isSupabaseConfigured()) {
    return { error: 'Authentication is not configured yet. Ask the operator to complete Supabase setup (see docs/LAUNCH_CHECKLIST.md).' };
  }
  const rawName = String(formData.get('name') || '');
  const nameErr = validateMeaningfulText(rawName, 'Full name', 2, 80);
  if (nameErr) return { error: nameErr };
  const emailCheck = validateEmailStrict(formData.get('email'));
  if (!emailCheck.valid) return { error: emailCheck.error || 'Enter a valid email address.' };
  const phoneCheck = validatePhoneStrict(String(formData.get('phone') || ''), 'IN');
  if (!phoneCheck.valid || !phoneCheck.e164) {
    return { error: phoneCheck.error || 'Enter a valid 10-digit Indian mobile number.' };
  }
  const password = passwordSchema.safeParse(String(formData.get('password') || ''));
  if (!password.success) {
    return { error: 'Password must be at least 8 characters.' };
  }
  const nameData = rawName.replace(/\s+/g, ' ').trim();
  const supabase = await supabaseServerActionClient();
  const origin = await appOrigin();
  let data: Awaited<ReturnType<typeof supabase.auth.signUp>>['data'] | null = null;
  let error: Awaited<ReturnType<typeof supabase.auth.signUp>>['error'] | null = null;
  try {
    const res = await supabase.auth.signUp({
      email: emailCheck.normalized,
      password: password.data,
      options: {
        data: { full_name: nameData, phone: phoneCheck.e164 },
        emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent('/account/upcoming')}`,
      },
    });
    data = res.data;
    error = res.error;
  } catch {
    return {
      error:
        'Verification email timed out while connecting to the mail server. Check Supabase SMTP settings (host smtp.resend.com, port 465 or 587) and try again.',
    };
  }
  if (error) {
    const msg = error.message || '';
    if (error.status === 504 || /504|timeout|confirmation email|smtp/i.test(msg)) {
      return {
        error:
          'Signup email timed out (504). Verify Supabase Auth Custom SMTP uses smtp.resend.com (port 465 or 587, username "resend") and retry.',
      };
    }
    return { error: msg };
  }
  if (data?.session && data.user) {
    await supabase.from('profiles').upsert({ id: data.user.id, full_name: nameData, phone: phoneCheck.e164 });
  }
  // If email confirmation is enabled, no session exists yet  -  the page shows the notice.
  return { pendingConfirmation: !data?.session };
}

export async function signOut() {
  const supabase = await supabaseServerActionClient();
  await supabase.auth.signOut();
  redirect('/');
}

/** Owner signup: same real Supabase auth, distinct UX; ownership comes from venue membership later. */
export async function ownerSignUp(prev: unknown, formData: FormData) {
  if (!isSupabaseConfigured()) {
    return { error: 'Authentication is not configured yet. Ask the operator to complete Supabase setup (see docs/LAUNCH_CHECKLIST.md).' };
  }
  const rawName = String(formData.get('name') || '');
  const nameErr = validateMeaningfulText(rawName, 'Full name', 2, 80);
  if (nameErr) return { error: nameErr };
  const emailCheck = validateEmailStrict(formData.get('email'));
  if (!emailCheck.valid) return { error: emailCheck.error || 'Enter a valid email address.' };
  const password = passwordSchema.safeParse(String(formData.get('password') || ''));
  if (!password.success) {
    return { error: 'Enter a valid email and a password of at least 8 characters.' };
  }
  const nameData = rawName.replace(/\s+/g, ' ').trim();
  const supabase = await supabaseServerActionClient();
  const origin = await appOrigin();
  const { data, error } = await supabase.auth.signUp({
    email: emailCheck.normalized,
    password: password.data,
    options: {
      data: { full_name: nameData, account_type: 'owner' },
      emailRedirectTo: `${origin}/owner/auth/callback?next=${encodeURIComponent('/owner/onboarding')}`,
    },
  });
  if (error) return { error: error.message };
  if (data.session && data.user) {
    await supabase.from('profiles').upsert({ id: data.user.id, full_name: nameData });
  }
  redirect(data.session ? '/owner/dashboard' : '/owner/login?notice=verify_email');
}

export async function ownerSignIn(prev: unknown, formData: FormData) {
  if (!isSupabaseConfigured()) {
    return { error: 'Authentication is not configured yet. Ask the operator to complete Supabase setup (see docs/LAUNCH_CHECKLIST.md).' };
  }
  const email = emailSchema.safeParse(String(formData.get('email') || ''));
  const password = passwordSchema.safeParse(String(formData.get('password') || ''));
  if (!email.success || !password.success) {
    return { error: 'Enter a valid email and a password of at least 8 characters.' };
  }
  const supabase = await supabaseServerActionClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.data, password: password.data });
  if (error) return { error: error.message };
  if (data.user) {
    await supabase.from('profiles').upsert({ id: data.user.id, full_name: data.user.email?.split('@')[0] || 'Turf Owner' });
  }
  redirect(await safeRedirect(formData.get('next'), '/owner/dashboard'));
}

export async function guestBookingLookup(prev: unknown, formData: FormData) {
  if (!isSupabaseConfigured()) {
    return { error: 'Booking lookup is unavailable until Supabase is configured.' };
  }
  const token = z.string().min(20).max(80).safeParse(String(formData.get('token') || '').trim());
  if (!token.success) {
    return { error: 'Paste the secure booking link you received after checkout.' };
  }
  const supabase = await supabaseServerActionClient();
  const { data, error } = await supabase.rpc('lookup_booking_secure', { p_lookup_token: token.data });
  if (error) return { error: 'Booking not found or link expired.' };
  const b = Array.isArray(data) ? data[0] : data;
  let pass: unknown = null;
  try {
    const passRes = await supabase.rpc('public_booking_pass', { p_lookup_token: token.data });
    if (!passRes.error) pass = passRes.data;
  } catch {
    pass = null;
  }
  return { booking: b, token: token.data, pass };
}

export async function requestPasswordReset(prev: unknown, formData: FormData) {
  if (!isSupabaseConfigured()) {
    return { error: 'Authentication is not configured yet.' };
  }
  const email = emailSchema.safeParse(String(formData.get('email') || ''));
  if (!email.success) return { error: 'Enter a valid email address.' };
  const supabase = await supabaseServerActionClient();
  const origin = await appOrigin();
  await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${origin}/auth/callback?next=${encodeURIComponent('/auth/verify')}`,
  });
  // Do not reveal whether an account exists.
  return { ok: true };
}
export async function updateProfile(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'You must be signed in.' };
  const rawName = String(formData.get('name') || '');
  const nameErr = validateMeaningfulText(rawName, 'Full name', 2, 80);
  if (nameErr) return { error: nameErr };
  const rawPhone = String(formData.get('phone') || '').trim();
  let formattedPhone: string | null = null;
  if (rawPhone) {
    const phoneCheck = validatePhoneStrict(rawPhone, 'IN');
    if (!phoneCheck.valid || !phoneCheck.e164) {
      return { error: phoneCheck.error || 'Enter a valid 10-digit Indian mobile number.' };
    }
    formattedPhone = phoneCheck.e164;
  }
  await supabase.from('profiles').upsert({
    id: auth.user.id,
    full_name: rawName.replace(/\s+/g, ' ').trim(),
    phone: formattedPhone,
  });
  return { ok: true };
}

export async function sendPhoneOtp(prev: unknown, formData: FormData) {
  if (!isSupabaseConfigured()) return { error: 'Authentication is not configured yet.' };
  if (process.env.NEXT_PUBLIC_ENABLE_PHONE_OTP !== 'true') {
    return { error: 'Phone OTP is not enabled. Configure an SMS provider in Supabase Auth and set NEXT_PUBLIC_ENABLE_PHONE_OTP=true.' };
  }
  const phoneCheck = validatePhoneStrict(String(formData.get('phone') || ''), 'IN');
  if (!phoneCheck.valid || !phoneCheck.e164) {
    return { error: phoneCheck.error || 'Enter a valid 10-digit Indian mobile number.' };
  }
  const supabase = await supabaseServerActionClient();
  const { error } = await supabase.auth.signInWithOtp({ phone: phoneCheck.e164 });
  if (error) return { error: error.message };
  return { ok: true, phone: phoneCheck.e164 };
}

export async function verifyPhoneOtp(prev: unknown, formData: FormData) {
  if (!isSupabaseConfigured()) return { error: 'Authentication is not configured yet.' };
  if (process.env.NEXT_PUBLIC_ENABLE_PHONE_OTP !== 'true') return { error: 'Phone OTP is not enabled.' };
  const phone = String(formData.get('phone') || '');
  const token = String(formData.get('token') || '').trim();
  if (!phone || !/^\d{6}$/.test(token)) return { error: 'Enter the 6-digit code sent by SMS.' };
  const supabase = await supabaseServerActionClient();
  const { data, error } = await supabase.auth.verifyOtp({ phone, token, type: 'sms' });
  if (error) return { error: error.message };
  if (data.user) {
    await supabase.from('profiles').upsert({ id: data.user.id, full_name: data.user.phone || 'BookTurfly player', phone });
  }
  redirect(await safeRedirect(formData.get('next'), '/account'));
}

export async function sendEmailOtp(_prev: unknown, formData: FormData) {
  if (!isSupabaseConfigured()) return { error: 'Authentication is not configured yet.' };
  const emailCheck = validateEmailStrict(String(formData.get('email') || ''));
  if (!emailCheck.valid) {
    return { error: emailCheck.error || 'Enter a valid email address with @.' };
  }
  const email = emailCheck.normalized;
  const limit = rateLimit(`email-otp-send:${email}`, 5, 10 * 60_000);
  if (!limit.ok) {
    return { error: 'Too many OTP requests. Please wait a few minutes before retrying.' };
  }
  const supabase = await supabaseServerActionClient();
  const origin = await appOrigin();
  const next = await safeRedirect(formData.get('next'), '/account');
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });
  if (error) return { error: error.message };
  return { ok: true, email };
}

export async function verifyEmailOtp(_prev: unknown, formData: FormData) {
  if (!isSupabaseConfigured()) return { error: 'Authentication is not configured yet.' };
  const emailCheck = validateEmailStrict(String(formData.get('email') || ''));
  if (!emailCheck.valid) {
    return { error: emailCheck.error || 'Enter a valid email address with @.' };
  }
  const email = emailCheck.normalized;
  const token = String(formData.get('token') || '').replace(/\D/g, '').slice(0, 6);
  if (token.length !== 6) {
    return { error: 'Enter the 6-digit verification code sent from noreply@bookturfly.in.' };
  }
  const limit = rateLimit(`email-otp-verify:${email}`, 10, 10 * 60_000);
  if (!limit.ok) {
    return { error: 'Too many attempts. Please wait before retrying.' };
  }

  const supabase = await supabaseServerActionClient();
  let { data, error } = await supabase.auth.verifyOtp({ email, token, type: 'signup' });
  if (error) {
    const retry = await supabase.auth.verifyOtp({ email, token, type: 'email' });
    data = retry.data;
    error = retry.error;
  }
  if (error) return { error: error.message };
  if (data.user) {
    const meta = (data.user.user_metadata || {}) as Record<string, unknown>;
    await supabase.from('profiles').upsert({
      id: data.user.id,
      full_name: String(meta.full_name || email.split('@')[0] || 'BookTurfly player'),
      phone: typeof meta.phone === 'string' ? meta.phone : null,
    });
  }
  redirect(await safeRedirect(formData.get('next'), '/account'));
}

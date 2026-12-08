import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { z } from 'zod';
import { isSupabaseConfigured } from '@/lib/env-init';
import { rateLimit } from '@/lib/ratelimit';
import { resolveTrustedAppOrigin } from '@/lib/security/app-origin';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { safeRedirectPath } from '@/lib/url-safety';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

const authRequestSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('login'),
    email: z.string().email().max(120),
    password: z.string().min(8).max(72),
  }),
  z.object({
    mode: z.literal('signup'),
    email: z.string().email().max(120),
    password: z.string().min(8).max(72),
    fullName: z.string().trim().min(1).max(80).optional(),
    next: z.string().max(240).optional(),
  }),
  z.object({
    mode: z.literal('google'),
    next: z.string().max(240).optional(),
  }),
]);

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

async function resolveOrigin(): Promise<string> {
  const hdrs = await headers();
  const host = (hdrs.get('host') || '').split(',')[0].trim();
  const proto = (hdrs.get('x-forwarded-proto') || (host.includes('localhost') ? 'http' : 'https'))
    .split(',')[0]
    .trim();
  return resolveTrustedAppOrigin(host ? `${proto}://${host}` : undefined);
}

/**
 * Server-only session check using HttpOnly Supabase auth cookies.
 * Never returns raw JWTs or refresh tokens to browser JavaScript.
 */
export async function GET() {
  if (!isSupabaseConfigured()) {
    return json({ authenticated: false, email: null, configured: false });
  }
  try {
    const supabase = await supabaseServerActionClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      return json({ authenticated: false, email: null, configured: true });
    }
    return json({
      authenticated: true,
      email: data.user.email ?? null,
      configured: true,
    });
  } catch {
    return json({ authenticated: false, email: null, configured: true });
  }
}

export async function POST(req: Request) {
  if (!isSupabaseConfigured()) {
    return json(
      { error: 'Authentication service is not configured in this environment.' },
      503
    );
  }

  const hdrs = await headers();
  const clientIp = (hdrs.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
  const limit = await rateLimit(`auth-session:${clientIp}`, 20, 60_000);
  if (!limit.ok) {
    return json({ error: 'Too many authentication attempts. Try again shortly.' }, 429);
  }

  const rawBody: unknown = await req.json().catch(() => null);
  const parsed = authRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return json({ error: 'Enter a valid email and password (at least 8 characters).' }, 400);
  }

  const supabase = await supabaseServerActionClient();
  const payload = parsed.data;

  if (payload.mode === 'login') {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: payload.email.trim(),
      password: payload.password,
    });
    if (error) return json({ error: error.message }, 401);
    if (data.user) {
      await supabase.from('profiles').upsert({
        id: data.user.id,
        full_name: data.user.email?.split('@')[0] || 'BookTurfly User',
      });
    }
    return json({
      authenticated: true,
      email: data.user?.email ?? payload.email.trim(),
    });
  }

  if (payload.mode === 'signup') {
    const origin = await resolveOrigin();
    const next = safeRedirectPath(payload.next || '', '/get-started?step=4');
    const { data, error } = await supabase.auth.signUp({
      email: payload.email.trim(),
      password: payload.password,
      options: {
        data: { full_name: payload.fullName || 'Turf Owner' },
        emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    if (error) return json({ error: error.message }, 400);
    if (data.session && data.user) {
      await supabase.from('profiles').upsert({
        id: data.user.id,
        full_name: payload.fullName || 'Turf Owner',
      });
      return json({
        authenticated: true,
        email: data.user.email ?? payload.email.trim(),
        pendingConfirmation: false,
      });
    }
    return json({
      authenticated: false,
      email: null,
      pendingConfirmation: true,
    });
  }

  if (process.env.NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED === 'false') {
    return json({ error: 'Google sign-in is disabled for this deployment.' }, 400);
  }
  const origin = await resolveOrigin();
  const next = safeRedirectPath(payload.next || '', '/get-started?step=4');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
      skipBrowserRedirect: true,
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error || !data.url) {
    return json({ error: error?.message || 'Could not start Google sign-in.' }, 400);
  }
  return json({ url: data.url });
}

export async function DELETE() {
  if (!isSupabaseConfigured()) return json({ ok: true });
  const supabase = await supabaseServerActionClient();
  await supabase.auth.signOut();
  return json({ ok: true });
}

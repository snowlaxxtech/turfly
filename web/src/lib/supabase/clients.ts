import { createServerClient } from '@supabase/ssr';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { cookies, headers } from 'next/headers';
import { getEnv } from '@/lib/env-init';
import { resolveSupabaseCookieOptions } from '@/lib/supabase/cookie-options';

async function currentRequestHost(): Promise<string | undefined> {
  try {
    const h = await headers();
    return h.get('host') ?? undefined;
  } catch {
    return undefined;
  }
}

function anonKey(env: ReturnType<typeof getEnv>['env']): string {
  return env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';
}

export type { SupabaseClient };

/** Browser client for client components (anon key + cookie session storage handled by @supabase/ssr helpers). */
export function supabaseBrowserClient(): SupabaseClient | null {
  const { env, supabaseConfigured } = getEnv();
  if (!supabaseConfigured) return null;
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL!, anonKey(env));
}

export function supabaseClientFromAuthError(): never {
  throw new Error('Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.');
}

export function supabaseServerClient(): SupabaseClient {
  const { env, supabaseConfigured } = getEnv();
  if (!supabaseConfigured) supabaseClientFromAuthError();
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL!, anonKey(env));
}

/**
 * Server client bound to request cookies (read/write), usable in Server Actions
 * and Route Handlers. Session refresh is handled here + middleware.
 */
export async function supabaseServerActionClient(): Promise<SupabaseClient> {
  const { env, supabaseConfigured } = getEnv();
  if (!supabaseConfigured) supabaseClientFromAuthError();
  const [cookieStore, hostname] = await Promise.all([cookies(), currentRequestHost()]);

  const cookieOpts = resolveSupabaseCookieOptions({ hostname });
  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL!, anonKey(env), {
    cookieOptions: cookieOpts,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
        for (const { name, value, options } of cookiesToSet) {
          cookieStore.set(name, value, {
            ...options,
            httpOnly: true,
            secure: cookieOpts.secure,
            sameSite: cookieOpts.sameSite,
            path: cookieOpts.path,
            ...(cookieOpts.domain ? { domain: cookieOpts.domain } : {}),
          } as any);
        }
      },
    },
  });
}

/** Read-only client for RSC pages/components. */
export async function supabaseServerReadClient(): Promise<SupabaseClient> {
  const { env, supabaseConfigured } = getEnv();
  if (!supabaseConfigured) supabaseClientFromAuthError();
  const [cookieStore, hostname] = await Promise.all([cookies(), currentRequestHost()]);

  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL!, anonKey(env), {
    cookieOptions: resolveSupabaseCookieOptions({ hostname }),
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll() {
        // RSC cannot mutate cookies; middleware refreshes sessions instead.
      },
    },
  });
}

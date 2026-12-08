import { createBrowserClient } from '@supabase/ssr';
import { getEnv } from '@/lib/env-init';
import { resolveSupabaseCookieOptions } from '@/lib/supabase/cookie-options';

/**
 * @deprecated Auth sessions are handled strictly via server routes/actions with
 * HttpOnly cookies. Kept only for legacy callers and test compatibility.
 */
export function supabaseBrowser(): ReturnType<typeof createBrowserClient> | null {
  const { env, supabaseConfigured } = getEnv();
  if (!supabaseConfigured) return null;
  const hostname = typeof window !== 'undefined' ? window.location.hostname : undefined;
  return createBrowserClient(
    env.NEXT_PUBLIC_SUPABASE_URL!,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '',
    {
      cookieOptions: resolveSupabaseCookieOptions({ hostname, httpOnly: false }),
    }
  );
}

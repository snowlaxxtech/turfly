import { createBrowserClient } from '@supabase/ssr';
import { getEnv } from '@/lib/env-init';

/** Cookie-aware browser client for authenticated Storage uploads. */
export function supabaseBrowser(): ReturnType<typeof createBrowserClient> | null {
  const { env, supabaseConfigured } = getEnv();
  if (!supabaseConfigured) return null;
  return createBrowserClient(
    env.NEXT_PUBLIC_SUPABASE_URL!,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '',
    {
      cookieOptions: {
        path: '/',
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
      },
    }
  );
}

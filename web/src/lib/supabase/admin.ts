import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getEnv } from '@/lib/env-init';

/**
 * Server-only service-role client. Never import from a Client Component.
 * Used for webhooks, payment reconciliation and audited platform operations.
 */
export function supabaseAdminClient(): SupabaseClient {
  const { env, supabaseConfigured } = getEnv();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_SECRET;
  if (!supabaseConfigured || !serviceRoleKey) {
    throw new Error('Service role is not configured (SUPABASE_SERVICE_ROLE_KEY).');
  }
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL!, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function isServiceRoleConfigured(): boolean {
  try {
    return Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SERVICE_ROLE_SECRET);
  } catch {
    return false;
  }
}

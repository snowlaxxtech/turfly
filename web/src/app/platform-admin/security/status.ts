import { cache } from 'react';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { describeMfaError, mapMfaAssurance, type MfaState } from '@/lib/auth/mfa';

/**
 * Server-side MFA read used by the platform-admin layout and security page.
 *
 * It lives under the security route (not `lib/auth/mfa.ts`) because that pure
 * module is imported by client components and must not pull `next/headers` or a
 * Supabase server client into the browser bundle.
 *
 * Returns `unavailable` instead of throwing so the layout can show an honest
 * warning without locking admins out of the console.
 */
export const getMfaState = cache(async (): Promise<MfaState> => {
  try {
    const supabase = await supabaseServerReadClient();

    const aal = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal.error) {
      return mapMfaAssurance({ error: describeMfaError(aal.error, 'read') });
    }

    const currentLevel = aal.data?.currentLevel ?? null;
    if (!currentLevel) {
      return mapMfaAssurance({ currentLevel: null });
    }

    const factors = await supabase.auth.mfa.listFactors();
    if (factors.error) {
      return mapMfaAssurance({ error: describeMfaError(factors.error, 'read') });
    }

    return mapMfaAssurance({
      currentLevel,
      nextLevel: aal.data?.nextLevel ?? null,
      factors: factors.data?.all ?? [],
    });
  } catch (error) {
    return mapMfaAssurance({ error: describeMfaError(error, 'read') });
  }
});

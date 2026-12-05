'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { rateLimit } from '@/lib/ratelimit';
import {
  MFA_ENROLLMENT_FRIENDLY_NAME,
  describeMfaError,
  toMfaQrDataUrl,
  type EnrollActionResult,
  type MfaActionFailure,
  type UnenrollActionResult,
  type VerifyActionResult,
} from '@/lib/auth/mfa';

type ActionClient = Awaited<ReturnType<typeof supabaseServerActionClient>>;

type AdminContextResult =
  | { ok: true; supabase: ActionClient; userId: string }
  | { ok: false; failure: MfaActionFailure };

function failure(code: string, error: string, hint: string | null = null): MfaActionFailure {
  return { ok: false, code, error, hint };
}

function failureFromError(error: unknown, context: 'enroll' | 'verify' | 'unenroll'): MfaActionFailure {
  const info = describeMfaError(error, context);
  return { ok: false, code: info.code, error: info.message, hint: info.hint };
}

/**
 * Every action re-validates the caller's session and platform-admin membership
 * against Postgres. Client-supplied roles/ids are never trusted.
 */
async function platformAdminActionContext(): Promise<AdminContextResult> {
  let supabase: ActionClient;
  try {
    supabase = await supabaseServerActionClient();
  } catch {
    return {
      ok: false,
      failure: failure(
        'mfa_unavailable',
        'Authenticator settings are unavailable because Supabase is not configured.',
        'Set NEXT_PUBLIC_SUPABASE_URL and the anon/publishable key in the server environment.'
      ),
    };
  }

  try {
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth?.user) {
      return {
        ok: false,
        failure: failure(
          'session_expired',
          'Your admin session could not be verified. Sign in again before changing authenticator settings.'
        ),
      };
    }

    const { data: role, error: roleError } = await supabase
      .from('platform_roles')
      .select('role')
      .eq('user_id', auth.user.id)
      .eq('role', 'platform_admin')
      .maybeSingle();

    if (roleError) {
      return {
        ok: false,
        failure: failure(
          'role_check_failed',
          'Platform admin access could not be verified. Try again.'
        ),
      };
    }
    if (!role) {
      return {
        ok: false,
        failure: failure('not_platform_admin', 'Platform admin access is required.'),
      };
    }

    return { ok: true, supabase, userId: auth.user.id };
  } catch {
    return {
      ok: false,
      failure: failure(
        'mfa_unavailable',
        'Authenticator settings could not be reached. No change was made.',
        'Retry. If the problem continues, check Supabase status and the project configuration.'
      ),
    };
  }
}

function tooManyAttempts(retryAfterSeconds: number): MfaActionFailure {
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
  return failure(
    'rate_limited',
    `Too many attempts. Try again in about ${minutes} minute${minutes === 1 ? '' : 's'}.`,
    'This is a local safety limit in addition to Supabase Auth rate limits.'
  );
}

/** Audit metadata never includes TOTP secrets, QR payloads or raw provider errors. */
async function writeMfaAudit(
  supabase: ActionClient,
  userId: string,
  action: string,
  factorType: string
): Promise<void> {
  try {
    await supabase.from('audit_logs').insert({
      actor: userId,
      action,
      entity: 'auth_factors',
      entity_id: userId,
      metadata: { factor_type: factorType },
    });
  } catch {
    // Audit failure must not hide the security state change or leak details.
  }
}

export async function enrollTotpAction(
  previous: EnrollActionResult | null,
  formData: FormData
): Promise<EnrollActionResult> {
  // The form has no user-editable fields; both arguments exist for useActionState.
  void previous;
  void formData;
  const ctx = await platformAdminActionContext();
  if (!ctx.ok) return ctx.failure;

  const limit = rateLimit(`mfa:enroll:${ctx.userId}`, 5, 10 * 60_000);
  if (!limit.ok) return tooManyAttempts(limit.retryAfter);

  try {
    const factors = await ctx.supabase.auth.mfa.listFactors();
    if (factors.error) return failureFromError(factors.error, 'enroll');

    const all = factors.data?.all ?? [];
    const verifiedTotp = all.filter(
      (factor) => factor.factor_type === 'totp' && factor.status === 'verified'
    );
    if (verifiedTotp.length > 0) {
      return failure(
        'factor_already_enrolled',
        'An authenticator app is already enrolled for this account.',
        'Verify this session, or remove the existing authenticator before adding another device.'
      );
    }

    // Supabase keeps unverified factors after an abandoned setup. Clear those
    // first so an admin does not accumulate stale authenticator entries.
    for (const factor of all) {
      if (factor.factor_type !== 'totp' || factor.status !== 'unverified') continue;
      const removed = await ctx.supabase.auth.mfa.unenroll({ factorId: factor.id });
      if (removed.error) return failureFromError(removed.error, 'enroll');
    }

    // Enrollment needs a fresh request-scoped Supabase client; the factor and QR
    // are returned only to this authenticated admin response and never logged.
    const enrolled = await ctx.supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: MFA_ENROLLMENT_FRIENDLY_NAME,
    });
    if (enrolled.error) return failureFromError(enrolled.error, 'enroll');

    const qrCode = enrolled.data?.totp?.qr_code || '';
    const secret = enrolled.data?.totp?.secret || '';
    if (!enrolled.data?.id || !qrCode || !secret) {
      return failure(
        'mfa_enrollment_incomplete',
        'Supabase did not return a complete authenticator setup.',
        'Check the Supabase Auth MFA configuration and try again.'
      );
    }

    await writeMfaAudit(ctx.supabase, ctx.userId, 'mfa.enroll_started', 'totp');

    // Deliberately no revalidatePath here: re-rendering the route must not discard
    // the one-time QR/secret action state before the admin can scan it. The next
    // server read will pick up the unverified factor from Supabase.
    return {
      ok: true,
      factorId: enrolled.data.id,
      qrDataUrl: toMfaQrDataUrl(qrCode),
      secret,
      friendlyName: enrolled.data.friendly_name || MFA_ENROLLMENT_FRIENDLY_NAME,
    };
  } catch (error) {
    return failureFromError(error, 'enroll');
  }
}

const verifySchema = z.object({
  factor_id: z.string().uuid(),
  code: z.string().trim().regex(/^\d{6}$/),
});

export async function verifyTotpAction(
  _previous: VerifyActionResult | null,
  formData: FormData
): Promise<VerifyActionResult> {
  const ctx = await platformAdminActionContext();
  if (!ctx.ok) return ctx.failure;

  const parsed = verifySchema.safeParse({
    factor_id: String(formData.get('factor_id') ?? ''),
    code: String(formData.get('code') ?? '').replace(/\s+/g, ''),
  });
  if (!parsed.success) {
    return failure(
      'invalid_input',
      'Enter the 6-digit code from your authenticator app.',
      'Only digits are accepted; the code changes every 30 seconds.'
    );
  }

  const limit = rateLimit(`mfa:verify:${ctx.userId}`, 10, 10 * 60_000);
  if (!limit.ok) return tooManyAttempts(limit.retryAfter);

  try {
    const factors = await ctx.supabase.auth.mfa.listFactors();
    if (factors.error) return failureFromError(factors.error, 'verify');

    const factor = (factors.data?.all ?? []).find(
      (candidate) => candidate.id === parsed.data.factor_id && candidate.factor_type === 'totp'
    );
    if (!factor) {
      return failure(
        'mfa_factor_not_found',
        'That authenticator factor no longer exists.',
        'Reload the security status and start again if needed.'
      );
    }

    const challenge = await ctx.supabase.auth.mfa.challenge({
      factorId: parsed.data.factor_id,
    });
    if (challenge.error) return failureFromError(challenge.error, 'verify');

    const verified = await ctx.supabase.auth.mfa.verify({
      factorId: parsed.data.factor_id,
      challengeId: challenge.data.id,
      code: parsed.data.code,
    });
    if (verified.error) return failureFromError(verified.error, 'verify');

    await writeMfaAudit(ctx.supabase, ctx.userId, 'mfa.verified', 'totp');
    revalidatePath('/platform-admin/security');
    revalidatePath('/platform-admin', 'layout');
    return { ok: true };
  } catch (error) {
    return failureFromError(error, 'verify');
  }
}

const unenrollSchema = z.object({
  factor_id: z.string().uuid(),
  confirm: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .pipe(z.literal('UNENROLL')),
});

export async function unenrollTotpAction(
  _previous: UnenrollActionResult | null,
  formData: FormData
): Promise<UnenrollActionResult> {
  const ctx = await platformAdminActionContext();
  if (!ctx.ok) return ctx.failure;

  const parsed = unenrollSchema.safeParse({
    factor_id: String(formData.get('factor_id') ?? ''),
    confirm: String(formData.get('confirm') ?? ''),
  });
  if (!parsed.success) {
    return failure(
      'confirmation_required',
      'Type UNENROLL to confirm removal.',
      'This prevents an accidental click from turning off MFA.'
    );
  }

  const limit = rateLimit(`mfa:unenroll:${ctx.userId}`, 5, 10 * 60_000);
  if (!limit.ok) return tooManyAttempts(limit.retryAfter);

  try {
    const factors = await ctx.supabase.auth.mfa.listFactors();
    if (factors.error) return failureFromError(factors.error, 'unenroll');

    const factor = (factors.data?.all ?? []).find(
      (candidate) => candidate.id === parsed.data.factor_id && candidate.factor_type === 'totp'
    );
    if (!factor) {
      return failure(
        'mfa_factor_not_found',
        'That authenticator factor no longer exists.',
        'Reload the security status and try again.'
      );
    }

    if (factor.status === 'verified') {
      const aal = await ctx.supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal.error) return failureFromError(aal.error, 'unenroll');
      if (aal.data?.currentLevel !== 'aal2') {
        return failure(
          'insufficient_aal',
          'Verify this session with your authenticator before removing it.',
          'Supabase requires an AAL2 session to unenroll a verified factor. This protects against a stolen session disabling MFA.'
        );
      }
    }

    const removed = await ctx.supabase.auth.mfa.unenroll({
      factorId: parsed.data.factor_id,
    });
    if (removed.error) return failureFromError(removed.error, 'unenroll');

    await writeMfaAudit(ctx.supabase, ctx.userId, 'mfa.unenrolled', 'totp');
    revalidatePath('/platform-admin/security');
    revalidatePath('/platform-admin', 'layout');
    return { ok: true };
  } catch (error) {
    return failureFromError(error, 'unenroll');
  }
}

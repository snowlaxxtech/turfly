/**
 * Pure platform-admin MFA contracts and mapping helpers.
 *
 * This module is imported by client components, so it must stay free of
 * `next/headers`, cookies and Supabase clients. The server-side read lives in
 * `web/src/app/platform-admin/security/status.ts` and feeds `MfaState` into both
 * the page and the layout gate.
 *
 * Secret handling: the only secret this module ever describes is the TOTP setup
 * secret produced by the explicit enrolment action. `MfaState` contains factor
 * ids, friendly names and timestamps only  -  never a TOTP secret, QR payload or
 * provider error body.
 */

export const ADMIN_OVERVIEW_PATH = '/platform-admin/overview';
export const ADMIN_SECURITY_PATH = '/platform-admin/security';
export const MFA_ENROLLMENT_FRIENDLY_NAME = 'BookTurfly platform admin';

export const MFA_CONFIG_MESSAGE =
  'Authenticator app MFA is not enabled for this Supabase project.';
export const MFA_CONFIG_HINT =
  'In Supabase, open Authentication → Multi-Factor Authentication, enable TOTP, then reload this page.';

export type MfaStatus =
  | 'not_enrolled'
  | 'enrolled_aal1'
  | 'verified_aal2'
  | 'unavailable'
  | 'anonymous';

export type AssuranceLevel = string | null;

export interface MfaFactorSummary {
  id: string;
  friendlyName: string;
  createdAt: string | null;
}

export interface MfaErrorInfo {
  /** Stable, non-secret code for support and diagnostics. */
  code: string;
  message: string;
  hint: string | null;
}

export interface MfaState {
  status: MfaStatus;
  currentLevel: AssuranceLevel;
  nextLevel: AssuranceLevel;
  /** Verified TOTP factors only (the factors this console can manage). */
  verifiedTotpFactors: MfaFactorSummary[];
  /** Verified factors of other types, for honest status copy. */
  otherVerifiedFactorCount: number;
  /** Unfinished TOTP enrolments that a new enrolment will replace. */
  unverifiedTotpCount: number;
  error: MfaErrorInfo | null;
}

export interface MfaFactorInput {
  id: string;
  factor_type?: string | null;
  status?: string | null;
  friendly_name?: string | null;
  created_at?: string | null;
}

export interface MfaAssuranceInput {
  currentLevel?: string | null;
  nextLevel?: string | null;
  factors?: MfaFactorInput[] | null;
  error?: MfaErrorInfo | null;
}

export interface MfaGateDecision {
  action: 'allow' | 'redirect';
  warning: 'none' | 'setup_required' | 'status_unavailable' | 'sign_in_required';
  redirectTo?: string;
}

export interface MfaActionFailure {
  ok: false;
  code: string;
  error: string;
  hint: string | null;
}

export type EnrollActionResult =
  | {
      ok: true;
      factorId: string;
      qrDataUrl: string;
      /** Shown only to the authenticated admin for manual entry; never logged. */
      secret: string;
      friendlyName: string;
    }
  | MfaActionFailure;

export type VerifyActionResult = { ok: true } | MfaActionFailure;
export type UnenrollActionResult = { ok: true } | MfaActionFailure;

function cleanFactorSummary(factor: MfaFactorInput): MfaFactorSummary {
  return {
    id: factor.id,
    friendlyName:
      typeof factor.friendly_name === 'string' ? factor.friendly_name.trim() : '',
    createdAt: typeof factor.created_at === 'string' ? factor.created_at : null,
  };
}

/**
 * Map the two Supabase MFA reads into the single state the UI and layout use.
 *
 * Order matters:
 * 1. A read error means we do not make an enforcement decision.
 * 2. No current AAL means no authenticated session.
 * 3. A verified factor plus `aal2` is fully verified.
 * 4. A verified factor plus `aal1` must step up.
 * 5. No verified factor means setup is still required (but is not a lockout).
 */
export function mapMfaAssurance(input: MfaAssuranceInput): MfaState {
  const factors = Array.isArray(input.factors) ? input.factors.filter((f) => f && typeof f.id === 'string') : [];
  const totpFactors = factors.filter((f) => f.factor_type === 'totp');
  const verifiedTotpFactors = totpFactors
    .filter((f) => f.status === 'verified')
    .map(cleanFactorSummary);
  const otherVerifiedFactorCount = factors.filter(
    (f) => f.factor_type !== 'totp' && f.status === 'verified'
  ).length;
  const unverifiedTotpCount = totpFactors.filter((f) => f.status === 'unverified').length;
  const currentLevel =
    typeof input.currentLevel === 'string' && input.currentLevel ? input.currentLevel : null;
  const nextLevel =
    typeof input.nextLevel === 'string' && input.nextLevel ? input.nextLevel : null;

  const base = {
    currentLevel,
    nextLevel,
    verifiedTotpFactors,
    otherVerifiedFactorCount,
    unverifiedTotpCount,
  };

  if (input.error) {
    return { ...base, status: 'unavailable', error: input.error };
  }

  if (!currentLevel) {
    return { ...base, status: 'anonymous', error: null };
  }

  const hasVerifiedFactor = verifiedTotpFactors.length + otherVerifiedFactorCount > 0;
  if (!hasVerifiedFactor) {
    return { ...base, status: 'not_enrolled', error: null };
  }

  return {
    ...base,
    status: currentLevel === 'aal2' ? 'verified_aal2' : 'enrolled_aal1',
    error: null,
  };
}

/** True only for the security route (and its children), never a prefix lookalike. */
export function isSecurityPath(pathname: string): boolean {
  const pathOnly = String(pathname || '').split(/[?#]/, 1)[0];
  return pathOnly === ADMIN_SECURITY_PATH || pathOnly.startsWith(`${ADMIN_SECURITY_PATH}/`);
}

/**
 * Same-origin next-path validation. Platform-admin-only, relative paths only.
 * Rejects schemes, protocol-relative URLs, backslashes and encoded traversal.
 */
export function isSafeAdminNextPath(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const raw = value.trim();
  if (!raw || raw.length > 512) return false;
  if (!raw.startsWith('/') || raw.startsWith('//')) return false;
  if (raw.includes('\\') || /[\u0000-\u001f\u007f]/.test(raw)) return false;
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) return false;
  if (raw.includes('//')) return false;

  let url: URL;
  try {
    url = new URL(raw, 'https://turfly.local');
  } catch {
    return false;
  }
  if (url.origin !== 'https://turfly.local') return false;
  if (url.pathname !== '/platform-admin' && !url.pathname.startsWith('/platform-admin/')) {
    return false;
  }
  if (/%2e|%2f|%5c/i.test(url.pathname)) return false;
  return true;
}

/** Return a canonical, safe admin path or the supplied safe fallback. */
export function safeAdminNextPath(value: unknown, fallback: string = ADMIN_OVERVIEW_PATH): string {
  if (isSafeAdminNextPath(value)) {
    const url = new URL(value.trim(), 'https://turfly.local');
    return `${url.pathname}${url.search}${url.hash}`;
  }
  if (isSafeAdminNextPath(fallback)) return fallback;
  return ADMIN_OVERVIEW_PATH;
}

export function buildMfaSetupPath(nextPath?: unknown): string {
  const safeNext = safeAdminNextPath(nextPath);
  return `${ADMIN_SECURITY_PATH}?required=1&next=${encodeURIComponent(safeNext)}`;
}

/**
 * Single decision point used by the layout gate. Keeping the security path
 * exempt is what prevents a redirect loop after an AAL1 redirect.
 */
export function evaluatePlatformAdminMfaGate(
  state: MfaState,
  pathname: string
): MfaGateDecision {
  if (state.status === 'enrolled_aal1') {
    if (isSecurityPath(pathname)) return { action: 'allow', warning: 'none' };
    return {
      action: 'redirect',
      warning: 'none',
      redirectTo: buildMfaSetupPath(pathname),
    };
  }

  if (state.status === 'not_enrolled') {
    if (isSecurityPath(pathname)) return { action: 'allow', warning: 'setup_required' };
    return {
      action: 'redirect',
      warning: 'setup_required',
      redirectTo: buildMfaSetupPath(pathname),
    };
  }

  if (state.status === 'unavailable') {
    if (isSecurityPath(pathname)) return { action: 'allow', warning: 'status_unavailable' };
    return {
      action: 'redirect',
      warning: 'status_unavailable',
      redirectTo: buildMfaSetupPath(pathname),
    };
  }

  if (state.status === 'anonymous') {
    return { action: 'allow', warning: 'sign_in_required' };
  }

  return { action: 'allow', warning: 'none' };
}

function safeErrorCode(error: unknown, fallback: string): string {
  if (error && typeof error === 'object') {
    const candidate = (error as { code?: unknown }).code;
    if (typeof candidate === 'string' && /^[a-z0-9_]{1,64}$/i.test(candidate)) return candidate;
  }
  return fallback;
}

function safeErrorText(error: unknown): string {
  if (error && typeof error === 'object') {
    const candidate = (error as { message?: unknown }).message;
    if (typeof candidate === 'string') return candidate.slice(0, 500).toLowerCase();
  }
  return '';
}

function isMfaConfigurationError(code: string, text: string): boolean {
  return (
    /not_enabled|mfa_disabled|mfa_not_enabled|enroll_not_enabled|verify_not_enabled/.test(code) ||
    /mfa.*not.*enabled|multi[- ]factor.*not.*enabled|totp.*not.*enabled/.test(text)
  );
}

function isRateLimitError(error: unknown, code: string, text: string): boolean {
  const status =
    error && typeof error === 'object' ? (error as { status?: unknown }).status : undefined;
  return (
    status === 429 ||
    /429|rate|too_many|over_.*limit|slow_down/.test(code) ||
    /too many|rate limit|slow down/.test(text)
  );
}

/**
 * Convert Supabase/provider errors into stable, non-secret user-facing text.
 * We never return the raw provider message (it can contain request details).
 */
export function describeMfaError(
  error: unknown,
  context: 'read' | 'enroll' | 'verify' | 'unenroll'
): MfaErrorInfo {
  const code = safeErrorCode(error, `mfa_${context}_failed`);
  const text = safeErrorText(error);

  if (isMfaConfigurationError(code, text)) {
    return { code, message: MFA_CONFIG_MESSAGE, hint: MFA_CONFIG_HINT };
  }

  if (isRateLimitError(error, code, text)) {
    return {
      code: 'rate_limited',
      message: 'Too many attempts. Wait a few minutes before trying again.',
      hint: 'Supabase also rate-limits MFA challenges; a short wait is expected.',
    };
  }

  if (
    /session|jwt|refresh_token|invalid_grant/.test(code) ||
    /session.*(missing|expired)|invalid refresh token|jwt expired|auth session/.test(text)
  ) {
    return {
      code: 'session_expired',
      message: 'Your session is no longer valid for this action.',
      hint: 'Sign in again, then retry the authenticator action.',
    };
  }

  if (context === 'verify') {
    if (code === 'mfa_verification_failed' || /invalid|incorrect|wrong|expired.*code/.test(text)) {
      return {
        code: 'mfa_verification_failed',
        message: 'That code was not accepted. Enter the current 6-digit code.',
        hint: 'Check that your phone’s date and time are set automatically, then try the newest code.',
      };
    }
    if (code === 'mfa_challenge_expired' || /challenge.*expired/.test(text)) {
      return {
        code: 'mfa_challenge_expired',
        message: 'The verification challenge expired before the code was entered.',
        hint: 'Submit again to create a fresh challenge.',
      };
    }
  }

  if (code === 'insufficient_aal' || /insufficient.*aal/.test(text)) {
    return {
      code: 'insufficient_aal',
      message: 'Verify an authenticator code before removing a verified factor.',
      hint: 'Supabase requires an AAL2 session to unenroll a verified factor.',
    };
  }

  if (code === 'mfa_factor_not_found' || /factor.*not.*found/.test(text)) {
    return {
      code: 'mfa_factor_not_found',
      message: 'That authenticator factor no longer exists.',
      hint: 'Reload the security status and try again.',
    };
  }

  if (context === 'read') {
    return {
      code,
      message: 'Authenticator status could not be checked.',
      hint: 'Retry. If this continues, check Supabase Authentication → Multi-Factor Authentication and the project URL/key configuration.',
    };
  }

  const messages: Record<'enroll' | 'verify' | 'unenroll', string> = {
    enroll: 'Authenticator setup could not be started. No factor was saved.',
    verify: 'The authenticator code could not be verified.',
    unenroll: 'The authenticator could not be removed.',
  };
  return {
    code,
    message: messages[context],
    hint: 'Try again. If the problem continues, check the Supabase Auth MFA configuration.',
  };
}

/** Build a safe data URL from Supabase's SVG QR payload without raw HTML injection. */
export function toMfaQrDataUrl(qrCode: string): string {
  const raw = String(qrCode || '').trim();
  if (!raw) return '';
  if (/^data:image\//i.test(raw)) return raw;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(raw)}`;
}



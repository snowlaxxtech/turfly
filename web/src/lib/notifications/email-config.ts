/**
 * Email provider configuration and validation.
 *
 * Owner decision: Resend is the primary product email provider and Brevo is the
 * fallback. Credentials are optional in development; when they are absent the
 * caller must surface a NOT_CONFIGURED result instead of claiming delivery.
 *
 * See docs/ENV.md for the canonical environment variable list.
 */

export const EMAIL_PROVIDER_NAMES = ['resend', 'brevo'] as const;
export const DEFAULT_BOOKTURFLY_EMAIL_FROM = 'BookTurfly <noreply@bookturfly.in>';

export type EmailProviderName = (typeof EMAIL_PROVIDER_NAMES)[number];

export interface EmailConfigEnv {
  EMAIL_PROVIDER?: string;
  EMAIL_PROVIDER_PRIMARY?: string;
  EMAIL_PROVIDER_FALLBACK?: string;
  RESEND_API_KEY?: string;
  BREVO_API_KEY?: string;
  EMAIL_FROM?: string;
}

export interface EmailConfig {
  primary: EmailProviderName | null;
  fallback: EmailProviderName | null;
  from: string | null;
  credentials: Record<EmailProviderName, boolean>;
  configured: boolean;
  /** Stable machine-readable configuration problems. Never contains secrets. */
  issues: string[];
}

const EMAIL_PATTERN = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const DISABLED_VALUES = new Set(['none', 'off', 'disabled']);

function clean(value: string | undefined): string {
  return (value ?? '').trim();
}

function isHeaderSafe(value: string): boolean {
  return value.length > 0 && value.length <= 320 && !/[\r\n]/.test(value);
}

export function isEmailAddress(value: string): boolean {
  return value.length <= 254 && EMAIL_PATTERN.test(value);
}

export interface ParsedEmailAddress {
  email: string;
  name?: string;
}

/**
 * Parse `Name <email>` or a bare address without allowing header injection.
 * Used by the Brevo adapter, which takes the sender address separately.
 */
export function parseEmailAddress(value: string): ParsedEmailAddress | null {
  if (!isHeaderSafe(value)) return null;
  const trimmed = value.trim();
  const angle = trimmed.match(/^(?:"?([^"<>]*)"?\s*)?<([^<>]+)>$/);
  if (angle) {
    const email = angle[2].trim();
    if (!isEmailAddress(email)) return null;
    const name = angle[1]?.trim();
    return name ? { email, name } : { email };
  }
  if (!isEmailAddress(trimmed)) return null;
  return { email: trimmed };
}

function normalizeProvider(
  value: string
): EmailProviderName | 'none' | 'invalid' {
  const normalized = value.trim().toLowerCase();
  if (!normalized) return 'invalid';
  if (DISABLED_VALUES.has(normalized)) return 'none';
  if ((EMAIL_PROVIDER_NAMES as readonly string[]).includes(normalized)) {
    return normalized as EmailProviderName;
  }
  return 'invalid';
}

/**
 * Resolve the effective email configuration.
 *
 * Backwards compatibility: `EMAIL_PROVIDER=resend` remains respected when the
 * newer primary/fallback pair is absent. `EMAIL_PROVIDER=none` disables email.
 */
export function validateEmailConfig(
  env: EmailConfigEnv = process.env as EmailConfigEnv
): EmailConfig {
  const issues: string[] = [];
  const credentials: Record<EmailProviderName, boolean> = {
    resend: Boolean(clean(env.RESEND_API_KEY)),
    brevo: Boolean(clean(env.BREVO_API_KEY)),
  };

  const fromRaw = clean(env.EMAIL_FROM) || (credentials.resend ? DEFAULT_BOOKTURFLY_EMAIL_FROM : '');
  const fromParsed = fromRaw ? parseEmailAddress(fromRaw) : null;
  const from = fromParsed ? fromRaw : null;

  if (!fromRaw) issues.push('missing_email_from');
  else if (!fromParsed) issues.push('invalid_email_from');

  let primary: EmailProviderName | null = null;
  let explicitlyDisabled = false;
  const primaryRaw = clean(env.EMAIL_PROVIDER_PRIMARY) || clean(env.EMAIL_PROVIDER);
  if (primaryRaw) {
    const normalized = normalizeProvider(primaryRaw);
    if (normalized === 'invalid') {
      issues.push('invalid_primary_provider');
    } else if (normalized === 'none') {
      primary = null;
      explicitlyDisabled = true;
    } else {
      primary = normalized;
    }
  } else {
    primary = 'resend';
  }

  let fallback: EmailProviderName | null = null;
  const fallbackRaw = clean(env.EMAIL_PROVIDER_FALLBACK);
  if (explicitlyDisabled) {
    fallback = null;
  } else if (fallbackRaw) {
    const normalized = normalizeProvider(fallbackRaw);
    if (normalized === 'invalid') {
      issues.push('invalid_fallback_provider');
    } else if (normalized !== 'none') {
      fallback = normalized;
    }
  } else if (primary === 'resend') {
    fallback = 'brevo';
  }

  if (primary && fallback === primary) {
    issues.push('duplicate_fallback_provider');
    fallback = null;
  }

  if (!primary && !fallback) issues.push('no_email_provider_enabled');

  const anyCredential = credentials.resend || credentials.brevo;
  if (!anyCredential) issues.push('missing_provider_credentials');

  const usableProvider =
    (primary !== null && credentials[primary]) || (fallback !== null && credentials[fallback]);

  const configured = Boolean(from) && usableProvider;

  return { primary, fallback, from, credentials, configured, issues };
}

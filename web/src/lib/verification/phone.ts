/**
 * Phone verification contracts.
 *
 * The provider interface is deliberately storage-agnostic. Production must use
 * a durable Postgres-backed challenge store and distributed rate limiter; the
 * in-memory implementation in `otp-challenge.ts` is for local development and
 * tests only. See docs/ARCHITECTURE_CONTRACTS.md and docs/ENV.md.
 *
 * Server-only: never import this module from a client component.
 */

export const OTP_LENGTH = 6;
export const DEFAULT_OTP_EXPIRY_SECONDS = 300;
export const DEFAULT_OTP_MAX_ATTEMPTS = 5;
export const DEFAULT_OTP_RESEND_COOLDOWN_SECONDS = 30;
export const DEFAULT_OTP_MAX_SENDS_PER_PHONE_PER_HOUR = 5;
export const DEFAULT_OTP_MAX_SENDS_PER_IP_PER_HOUR = 20;

export type PhoneVerificationErrorCode =
  | 'not_configured'
  | 'invalid_phone'
  | 'invalid_code'
  | 'invalid_challenge'
  | 'not_found'
  | 'expired'
  | 'already_used'
  | 'too_many_attempts'
  | 'cooldown'
  | 'rate_limited'
  | 'provider_error'
  | 'not_supported';

export interface PhoneOtpSendInput {
  phone: string;
  /** Best-effort client IP used for a separate abuse bucket. */
  ip?: string;
}

export interface PhoneOtpSendResult {
  ok: boolean;
  challengeId?: string;
  expiresAt?: number;
  resendAfterSeconds?: number;
  error?: PhoneVerificationErrorCode;
  retryAfterSeconds?: number;
  phoneMasked?: string;
  /** Only a development sandbox may set this. Never present in production. */
  developmentOnly?: boolean;
  devCode?: string;
}

export interface PhoneOtpVerifyInput {
  phone: string;
  challengeId: string;
  code: string;
}

export interface PhoneOtpVerifyResult {
  ok: boolean;
  status: 'verified' | 'failed';
  error?: PhoneVerificationErrorCode;
  remainingAttempts?: number;
  /** Normalized E.164 number, returned only after successful verification. */
  phone?: string;
}

export interface PhoneAlternativeVerificationResult {
  ok: boolean;
  provider: string;
  error?: PhoneVerificationErrorCode;
}

export interface PhoneVerificationStatusResult {
  status: 'pending' | 'verified' | 'expired' | 'too_many_attempts' | 'not_found';
}

export interface PhoneVerificationProvider {
  readonly name: string;
  readonly configured: boolean;
  sendOtp(input: PhoneOtpSendInput): Promise<PhoneOtpSendResult>;
  verifyOtp(input: PhoneOtpVerifyInput): Promise<PhoneOtpVerifyResult>;
  startAlternativeVerification(input: {
    phone: string;
  }): Promise<PhoneAlternativeVerificationResult>;
  checkVerificationStatus(input: {
    challengeId: string;
  }): Promise<PhoneVerificationStatusResult>;
}

const E164_ALLOWED_INPUT = /^\+?[0-9\s().-]+$/;
const INDIAN_MOBILE_PREFIX = /^[6-9]/;

/**
 * Normalize a user-entered phone number to E.164.
 *
 * India-first heuristics:
 * - 10 digits starting 6-9 -> +91
 * - 0 + 10 valid digits -> +91
 * - 91 + 10 valid digits -> +91
 * Otherwise accept 8-15 digits with an explicit/international shape.
 * Letters, short values and over-long values are rejected.
 */
export function normalizePhoneE164(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 32) return null;
  if (!E164_ALLOWED_INPUT.test(trimmed)) return null;

  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return null;

  if (digits.length === 10 && INDIAN_MOBILE_PREFIX.test(digits)) {
    return `+91${digits}`;
  }
  if (
    digits.length === 11 &&
    digits.startsWith('0') &&
    INDIAN_MOBILE_PREFIX.test(digits.slice(1))
  ) {
    return `+91${digits.slice(1)}`;
  }
  if (
    digits.length === 12 &&
    digits.startsWith('91') &&
    INDIAN_MOBILE_PREFIX.test(digits.slice(2))
  ) {
    return `+${digits}`;
  }
  if (digits.length >= 8 && digits.length <= 15 && !digits.startsWith('0')) {
    return `+${digits}`;
  }
  return null;
}

export function isE164(value: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(value);
}

/** Safe display mask; never log or return the full number before verification. */
export function maskPhoneE164(value: string | null | undefined): string {
  const normalized = normalizePhoneE164(value ?? undefined);
  if (!normalized) return 'No valid mobile';
  return `${normalized.slice(0, 3)} •••• ${normalized.slice(-4)}`;
}

/**
 * Pure PII heuristics shared by validation, logging and attribution.
 * No Zod or browser/server imports, so client helpers stay small.
 */

export const PII_KEY_PATTERN =
  /(^|_)(email|e_mail|phone|mobile|whatsapp|full_name|first_name|last_name|sur_name|name|address|street|city|state|postal|zip|otp|token|password|secret|aadhaar|pan|dob|birth|card|upi|ifsc|account_number|ssn|ip|ip_address|user_agent|latitude|longitude|lat|lon|lng|geo|location|notes|message|body|contact)(_|$)/i;

const EMAIL_LIKE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_LIKE = /^\+?[\d\s().-]{10,20}$/;
const JWT_LIKE = /^eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/;
const SECRET_LIKE = /^(sk|pk|rk|ghp|gho|ghu|ghs|github_pat|xox[baprs])_[A-Za-z0-9_]{12,}$/;

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function looksLikePiiString(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (EMAIL_LIKE.test(trimmed)) return true;
  if (JWT_LIKE.test(trimmed) || SECRET_LIKE.test(trimmed)) return true;
  if (/^\d{10,15}$/.test(trimmed)) return true;
  if (PHONE_LIKE.test(trimmed)) {
    const digits = trimmed.replace(/\D/g, '');
    return digits.length >= 10 && digits.length <= 15;
  }
  return false;
}

export function containsPiiKey(value: unknown, depth = 0): boolean {
  if (depth > 5) return false;
  if (Array.isArray(value)) return value.some((item) => containsPiiKey(item, depth + 1));
  if (!isPlainObject(value)) return false;
  for (const [key, child] of Object.entries(value)) {
    if (PII_KEY_PATTERN.test(key)) return true;
    if (containsPiiKey(child, depth + 1)) return true;
  }
  return false;
}

export function containsLikelyPiiValue(value: unknown, depth = 0): boolean {
  if (depth > 5) return false;
  if (Array.isArray(value)) return value.some((item) => containsLikelyPiiValue(item, depth + 1));
  if (isPlainObject(value)) {
    return Object.values(value).some((child) => containsLikelyPiiValue(child, depth + 1));
  }
  return typeof value === 'string' ? looksLikePiiString(value) : false;
}

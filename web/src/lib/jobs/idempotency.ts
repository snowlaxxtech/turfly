import {
  containsLikelyPiiValue,
  containsPiiKey,
  looksLikePiiString,
} from '@/lib/analytics/pii';
import {
  IDEMPOTENCY_KEY_PATTERN,
  JOB_TYPE_PATTERN,
  MAX_JOB_PAYLOAD_BYTES,
  isPlainRecord,
} from './types';

export type IdempotencyKeyResult =
  | { ok: true; key: string }
  | { ok: false; reason: 'invalid_idempotency_key' };

export type PayloadValidationResult =
  | { ok: true }
  | { ok: false; reason: 'unsafe_payload' };

export function normalizeIdempotencyKey(value: unknown): IdempotencyKeyResult {
  if (typeof value !== 'string') return { ok: false, reason: 'invalid_idempotency_key' };
  const key = value.trim();
  if (!IDEMPOTENCY_KEY_PATTERN.test(key) || looksLikePiiString(key)) {
    return { ok: false, reason: 'invalid_idempotency_key' };
  }
  return { ok: true, key };
}

export function validateJobType(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const jobType = value.trim();
  return JOB_TYPE_PATTERN.test(jobType) ? jobType : null;
}

/**
 * Queue payloads are references, not records: booking ids, venue ids, amounts.
 * Reject obvious PII keys/values and cap the serialised size. This is mirrored
 * by the database CHECK constraint for top-level keys.
 */
export function validateJobPayload(payload: unknown): PayloadValidationResult {
  const value = payload ?? {};
  if (!isPlainRecord(value)) return { ok: false, reason: 'unsafe_payload' };
  if (containsPiiKey(value) || containsLikelyPiiValue(value)) {
    return { ok: false, reason: 'unsafe_payload' };
  }

  try {
    const serialised = JSON.stringify(value);
    if (!serialised) return { ok: false, reason: 'unsafe_payload' };
    const bytes = new TextEncoder().encode(serialised).length;
    if (bytes > MAX_JOB_PAYLOAD_BYTES) {
      return { ok: false, reason: 'unsafe_payload' };
    }
  } catch {
    return { ok: false, reason: 'unsafe_payload' };
  }

  return { ok: true };
}

const ERROR_CODE_PATTERN = /^[a-z][a-z0-9_]{2,79}$/;

/** Stable, low-cardinality code for storage and logs. Never a stack message. */
export function normalizeErrorCode(value: unknown, fallback = 'job_failed'): string {
  if (typeof value !== 'string') return fallback;
  const code = value.trim().toLowerCase();
  return ERROR_CODE_PATTERN.test(code) ? code : fallback;
}

import { createHmac, timingSafeEqual } from 'node:crypto';
import { normalizePhoneE164 } from '@/lib/verification/phone';

const PROOF_TTL_MS = 10 * 60_000;
const PROOF_VERSION = 'v1';

interface ProofPayload {
  phone: string;
  expiresAt: number;
}

function secret(): string | null {
  const value = process.env.OTP_HASH_SECRET;
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

function signature(payload: string, key: string): string {
  return createHmac('sha256', key).update(payload).digest('base64url');
}

function constantTimeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  if (leftBuffer.length !== rightBuffer.length) return false;
  try {
    return timingSafeEqual(leftBuffer, rightBuffer);
  } catch {
    return false;
  }
}

export function signOtpProof(phone: string, now = Date.now()): string | null {
  const key = secret();
  if (!key) return null;
  const normalized = normalizePhoneE164(phone);
  if (!normalized) return null;
  const payload = Buffer.from(
    JSON.stringify({ phone: normalized, expiresAt: now + PROOF_TTL_MS } satisfies ProofPayload)
  ).toString('base64url');
  const unsigned = `${PROOF_VERSION}.${payload}`;
  return `${unsigned}.${signature(unsigned, key)}`;
}

export function verifyOtpProof(
  proof: string | null | undefined,
  phone: string,
  now = Date.now()
): boolean {
  const key = secret();
  if (!key || !proof) return false;
  const parts = proof.split('.');
  if (parts.length !== 3 || parts[0] !== PROOF_VERSION) return false;
  const unsigned = `${parts[0]}.${parts[1]}`;
  if (!constantTimeEqual(parts[2], signature(unsigned, key))) return false;

  let payload: ProofPayload;
  try {
    payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as ProofPayload;
  } catch {
    return false;
  }
  if (!payload || typeof payload.phone !== 'string' || typeof payload.expiresAt !== 'number') {
    return false;
  }
  if (payload.expiresAt <= now) return false;
  const expectedPhone = normalizePhoneE164(phone);
  const proofPhone = normalizePhoneE164(payload.phone);
  return Boolean(expectedPhone && proofPhone && expectedPhone === proofPhone);
}

export const OTP_PROOF_TTL_SECONDS = PROOF_TTL_MS / 1000;

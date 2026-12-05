import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { signOtpProof, verifyOtpProof } from './otp-proof';

const ORIGINAL_SECRET = process.env.OTP_HASH_SECRET;

describe('booking OTP proof', () => {
  beforeEach(() => {
    process.env.OTP_HASH_SECRET = 'test-secret-at-least-32-characters-long';
  });

  afterEach(() => {
    if (ORIGINAL_SECRET === undefined) delete process.env.OTP_HASH_SECRET;
    else process.env.OTP_HASH_SECRET = ORIGINAL_SECRET;
  });

  it('signs and verifies a phone proof', () => {
    const now = Date.now();
    const proof = signOtpProof('+919876543210', now);
    expect(proof).toBeTruthy();
    expect(verifyOtpProof(proof, '+919876543210', now)).toBe(true);
    expect(verifyOtpProof(proof, '+919876543211', now)).toBe(false);
  });

  it('rejects expired and tampered proofs', () => {
    const now = Date.now();
    const proof = signOtpProof('+919876543210', now)!;
    expect(verifyOtpProof(proof, '+919876543210', now + 11 * 60_000)).toBe(false);
    expect(verifyOtpProof(`${proof.slice(0, -1)}x`, '+919876543210', now)).toBe(false);
  });

  it('returns null when the secret is not configured', () => {
    delete process.env.OTP_HASH_SECRET;
    expect(signOtpProof('+919876543210')).toBeNull();
    expect(verifyOtpProof('v1.payload.signature', '+919876543210')).toBe(false);
  });
});

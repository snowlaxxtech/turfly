import { describe, expect, it } from 'vitest';
import {
  authorizeManualUpiVerification,
  ManualVerificationError,
  normalizeUpiVerificationReference,
  verifyUpiPaymentManually,
} from './manual-verification';

const paymentId = '123e4567-e89b-12d3-a456-426614174002';
const actorId = '123e4567-e89b-12d3-a456-426614174003';
const ownerId = '123e4567-e89b-12d3-a456-426614174004';

function auth(overrides: Partial<Parameters<typeof authorizeManualUpiVerification>[0]> = {}) {
  return authorizeManualUpiVerification({
    actorId,
    venueOwnerId: ownerId,
    membershipRole: 'staff',
    ownerAccountActive: true,
    ...overrides,
  });
}

describe('manual UPI verification authorization', () => {
  it('allows the venue owner', () => {
    expect(auth({ actorId: ownerId, membershipRole: null })).toEqual({ allowed: true });
  });

  it('allows a manager by default', () => {
    expect(auth({ membershipRole: 'manager' })).toEqual({ allowed: true });
  });

  it('allows bookings-only staff to mark collections', () => {
    expect(auth({ membershipRole: 'bookings_only' })).toEqual({ allowed: true });
  });

  it('denies plain staff without an explicit grant', () => {
    expect(auth({ membershipRole: 'staff' })).toEqual({
      allowed: false,
      reason: 'permission_denied',
    });
  });

  it('allows an explicit grant for plain staff', () => {
    expect(
      auth({ membershipRole: 'staff', grantedPermissions: ['mark_collected'] })
    ).toEqual({ allowed: true });
  });

  it('honours an explicit revocation over the role default', () => {
    expect(
      auth({
        membershipRole: 'manager',
        revokedPermissions: ['mark_collected', 'manage_bookings'],
      })
    ).toEqual({ allowed: false, reason: 'permission_denied' });
  });

  it('denies a suspended owner account', () => {
    expect(auth({ actorId: ownerId, membershipRole: 'owner', ownerAccountActive: false })).toEqual({
      allowed: false,
      reason: 'owner_account_suspended',
    });
  });

  it('denies unauthenticated and non-member callers', () => {
    expect(auth({ actorId: null })).toEqual({ allowed: false, reason: 'not_authenticated' });
    expect(auth({ membershipRole: null })).toEqual({ allowed: false, reason: 'not_a_member' });
  });
});

describe('manual UPI verification service', () => {
  it('rejects a malformed UTR before calling the database', async () => {
    const calls: unknown[] = [];
    const client = {
      rpc: async (...args: unknown[]) => {
        calls.push(args);
        return { data: null, error: null };
      },
    } as any;

    await expect(
      verifyUpiPaymentManually(client, { paymentId, reference: 'bad ref' })
    ).rejects.toBeInstanceOf(ManualVerificationError);
    expect(calls).toHaveLength(0);
  });

  it('calls the authorised RPC with the trimmed reference and returns a verified result', async () => {
    const calls: { name: string; args: Record<string, unknown> }[] = [];
    const client = {
      rpc: async (name: string, args: Record<string, unknown>) => {
        calls.push({ name, args });
        return {
          data: {
            payment_id: paymentId,
            booking_id: '123e4567-e89b-12d3-a456-426614174005',
            status: 'captured',
            verification_status: 'verified',
            reference: 'UTR123456',
            amount_paise: 50000,
            duplicate: false,
          },
          error: null,
        };
      },
    } as any;

    const result = await verifyUpiPaymentManually(client, {
      paymentId,
      reference: '  UTR123456  ',
      note: '  matched bank statement  ',
    });

    expect(calls).toEqual([
      {
        name: 'verify_upi_payment_manually',
        args: {
          p_payment_id: paymentId,
          p_reference: 'UTR123456',
          p_note: 'matched bank statement',
        },
      },
    ]);
    expect(result).toMatchObject({
      paymentId,
      status: 'captured',
      verificationStatus: 'verified',
      reference: 'UTR123456',
      amountPaise: 50000,
      duplicate: false,
    });
  });

  it('maps a database permission denial to FORBIDDEN', async () => {
    const client = {
      rpc: async () => ({ data: null, error: { message: 'permission_denied' } }),
    } as any;
    await expect(
      verifyUpiPaymentManually(client, { paymentId, reference: 'UTR123456' })
    ).rejects.toMatchObject({ code: 'FORBIDDEN', status: 403 });
  });

  it('maps a duplicate reference to a conflict', async () => {
    const client = {
      rpc: async () => ({ data: null, error: { message: 'duplicate_reference' } }),
    } as any;
    await expect(
      verifyUpiPaymentManually(client, { paymentId, reference: 'UTR123456' })
    ).rejects.toMatchObject({ code: 'CONFLICT', status: 409 });
  });

  it('normalizes only UTR-shaped references', () => {
    expect(normalizeUpiVerificationReference(' UTR123456 ')).toBe('UTR123456');
    expect(normalizeUpiVerificationReference('1234')).toBeNull();
    expect(normalizeUpiVerificationReference('UTR 123456')).toBeNull();
    expect(normalizeUpiVerificationReference(null)).toBeNull();
  });
});

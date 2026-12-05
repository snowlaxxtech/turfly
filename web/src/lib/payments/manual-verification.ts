import type { SupabaseClient } from '@supabase/supabase-js';

export type VenueMembershipRole = 'owner' | 'manager' | 'staff' | 'bookings_only' | null;

export type ManualVerificationDenial =
  | 'not_authenticated'
  | 'owner_account_suspended'
  | 'not_a_member'
  | 'permission_denied';

export interface ManualVerificationAuthInput {
  actorId: string | null;
  venueOwnerId: string | null;
  membershipRole: VenueMembershipRole;
  grantedPermissions?: readonly string[];
  revokedPermissions?: readonly string[];
  ownerAccountActive?: boolean;
}

export type ManualVerificationAuthResult =
  | { allowed: true }
  | { allowed: false; reason: ManualVerificationDenial };

const MANUAL_VERIFICATION_PERMISSIONS = ['mark_collected', 'manage_bookings'] as const;

function roleDefault(role: VenueMembershipRole, permission: string): boolean {
  if (role === 'owner' || role === 'manager') return true;
  if (role === 'bookings_only') {
    return permission === 'mark_collected' || permission === 'manage_bookings';
  }
  return false;
}

export function authorizeManualUpiVerification(
  input: ManualVerificationAuthInput
): ManualVerificationAuthResult {
  if (!input.actorId) return { allowed: false, reason: 'not_authenticated' };
  if (input.ownerAccountActive === false) {
    return { allowed: false, reason: 'owner_account_suspended' };
  }

  const isPrimaryOwner = Boolean(input.venueOwnerId && input.actorId === input.venueOwnerId);
  if (isPrimaryOwner || input.membershipRole === 'owner') return { allowed: true };

  if (!input.membershipRole) return { allowed: false, reason: 'not_a_member' };

  const granted = new Set(input.grantedPermissions || []);
  const revoked = new Set(input.revokedPermissions || []);

  const effective = (permission: string): boolean => {
    if (granted.has(permission)) return true;
    if (revoked.has(permission)) return false;
    return roleDefault(input.membershipRole, permission);
  };

  if (MANUAL_VERIFICATION_PERMISSIONS.some(effective)) return { allowed: true };
  return { allowed: false, reason: 'permission_denied' };
}

const PAYMENT_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const REFERENCE_PATTERN = /^[A-Za-z0-9]{6,64}$/;

export type ManualVerificationErrorCode =
  | 'NOT_AUTHENTICATED'
  | 'FORBIDDEN'
  | 'PAYMENT_NOT_FOUND'
  | 'INVALID_REFERENCE'
  | 'INVALID_STATE'
  | 'CONFLICT'
  | 'MANUAL_VERIFICATION_FAILED';

export class ManualVerificationError extends Error {
  constructor(
    readonly code: ManualVerificationErrorCode,
    message: string,
    readonly status: number = 400
  ) {
    super(message);
    this.name = 'ManualVerificationError';
  }
}

export interface VerifyUpiPaymentManuallyInput {
  paymentId: string;
  reference: string;
  note?: string | null;
}

export interface ManualUpiVerificationResult {
  paymentId: string;
  bookingId: string | null;
  status: 'captured';
  verificationStatus: 'verified';
  reference: string;
  amountPaise: number | null;
  duplicate: boolean;
}

export function normalizeUpiVerificationReference(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim();
  return REFERENCE_PATTERN.test(normalized) ? normalized : null;
}

function mapVerificationRpcError(message: string | null | undefined): ManualVerificationError {
  const text = (message || '').toLowerCase();
  if (text.includes('not_authenticated')) {
    return new ManualVerificationError('NOT_AUTHENTICATED', 'Sign in to verify a payment.', 401);
  }
  if (text.includes('not_authorized') || text.includes('permission_denied')) {
    return new ManualVerificationError(
      'FORBIDDEN',
      'Your role cannot verify UPI payments for this venue.',
      403
    );
  }
  if (text.includes('payment_not_found')) {
    return new ManualVerificationError('PAYMENT_NOT_FOUND', 'Payment not found.', 404);
  }
  if (text.includes('payment_not_pending') || text.includes('not_upi_qr_payment')) {
    return new ManualVerificationError(
      'INVALID_STATE',
      'This payment is not a pending UPI QR payment.',
      409
    );
  }
  if (
    text.includes('payment_already_decided') ||
    text.includes('duplicate_reference') ||
    text.includes('booking_already_paid')
  ) {
    return new ManualVerificationError(
      'CONFLICT',
      'This payment or reference was already recorded.',
      409
    );
  }
  if (text.includes('amount_exceeds_outstanding')) {
    return new ManualVerificationError(
      'CONFLICT',
      'The payment amount exceeds the booking outstanding balance.',
      409
    );
  }
  if (text.includes('invalid_reference')) {
    return new ManualVerificationError('INVALID_REFERENCE', 'Enter a valid UPI/UTR reference.', 400);
  }
  return new ManualVerificationError(
    'MANUAL_VERIFICATION_FAILED',
    'Could not verify the payment. Try again.',
    502
  );
}

export async function verifyUpiPaymentManually(
  client: SupabaseClient,
  input: VerifyUpiPaymentManuallyInput
): Promise<ManualUpiVerificationResult> {
  if (!PAYMENT_ID_PATTERN.test(input.paymentId)) {
    throw new ManualVerificationError('INVALID_STATE', 'Invalid payment id.', 400);
  }
  const reference = normalizeUpiVerificationReference(input.reference);
  if (!reference) {
    throw new ManualVerificationError('INVALID_REFERENCE', 'Enter a valid UPI/UTR reference.', 400);
  }
  const note = typeof input.note === 'string' ? input.note.trim().slice(0, 280) : null;

  const { data, error } = await client.rpc('verify_upi_payment_manually', {
    p_payment_id: input.paymentId,
    p_reference: reference,
    p_note: note,
  });
  if (error) throw mapVerificationRpcError(error.message);

  const row = (data || {}) as Record<string, any>;
  return {
    paymentId: String(row.payment_id || input.paymentId),
    bookingId: row.booking_id ? String(row.booking_id) : null,
    status: 'captured',
    verificationStatus: 'verified',
    reference: String(row.reference || reference),
    amountPaise:
      typeof row.amount_paise === 'number'
        ? row.amount_paise
        : Number.isFinite(Number(row.amount_paise))
          ? Number(row.amount_paise)
          : null,
    duplicate: Boolean(row.duplicate),
  };
}

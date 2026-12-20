import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import {
  buildUpiQrIntent,
  createDynamicUpiQr,
  formatPaiseForUpi,
  generateUpiReference,
  UpiQrError,
} from './upi-qr';

const bookingId = '123e4567-e89b-12d3-a456-426614174000';
const lookupToken = 'a'.repeat(48);
const booking = {
  id: bookingId,
  venue_id: '123e4567-e89b-12d3-a456-426614174001',
  status: 'pending_payment',
  total_amount_paise: 12345,
  lookup_token_hash: createHash('sha256').update(lookupToken).digest('hex'),
  user_id: null,
};

const rpcResponse = {
  payment_id: '123e4567-e89b-12d3-a456-426614174002',
  reference: 'TFUPI123E45670102030405',
  amount_paise: 12345,
  currency: 'INR',
  expires_at: '2026-11-03T10:15:00.000Z',
  upi_vpa: 'merchant@upi',
  payee_name: 'Merchant Turf',
  existing: false,
};

function fakeClient(row: Record<string, unknown> | null, response = rpcResponse) {
  const rpcCalls: { name: string; args: Record<string, unknown> }[] = [];
  const client = {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: row, error: null }),
        }),
      }),
    }),
    rpc: async (name: string, args: Record<string, unknown>) => {
      rpcCalls.push({ name, args });
      return { data: response, error: null };
    },
  };
  return { client: client as any, rpcCalls };
}

afterEach(() => {
  delete process.env.PAYMENT_MODE;
});

describe('dynamic UPI QR intent', () => {
  it('generates a booking-bound reference with cryptographic randomness', () => {
    const reference = generateUpiReference(bookingId, () => Buffer.from('0102030405', 'hex'));
    expect(reference).toBe('TFUPI123E45670102030405');
    expect(reference).toMatch(/^TFUPI/);
  });

  it('formats paise as exact UPI rupees', () => {
    expect(formatPaiseForUpi(1)).toBe('0.01');
    expect(formatPaiseForUpi(12345)).toBe('123.45');
    expect(formatPaiseForUpi(100000)).toBe('1000.00');
  });

  it('builds the amount from the server value, not a client-supplied field', () => {
    const intent = buildUpiQrIntent({
      bookingId,
      amountPaise: 12345,
      merchant: { vpa: 'merchant@upi', payeeName: 'Merchant Turf' },
      reference: 'TFUPI123E45670102030405',
    });
    const url = new URL(intent.upiUri);
    expect(url.protocol).toBe('upi:');
    expect(url.searchParams.get('pa')).toBe('merchant@upi');
    expect(url.searchParams.get('pn')).toBe('Merchant Turf');
    expect(url.searchParams.get('am')).toBe('123.45');
    expect(url.searchParams.get('cu')).toBe('INR');
    expect(url.searchParams.get('tr')).toBe('TFUPI123E45670102030405');
    expect(intent.amountPaise).toBe(12345);
    expect(intent.currency).toBe('INR');
  });

  it('rejects invalid amounts before building a QR', () => {
    for (const amount of [0, -1, 1.5, Number.MAX_SAFE_INTEGER]) {
      expect(() =>
        buildUpiQrIntent({
          bookingId,
          amountPaise: amount,
          merchant: { vpa: 'merchant@upi', payeeName: 'Merchant Turf' },
        })
      ).toThrow(UpiQrError);
    }
  });

  it('rejects an invalid merchant VPA', () => {
    expect.assertions(1);
    try {
      buildUpiQrIntent({
        bookingId,
        amountPaise: 1000,
        merchant: { vpa: 'not-a-vpa', payeeName: 'Merchant Turf' },
      });
    } catch (error) {
      expect(error).toMatchObject({ code: 'UPI_MERCHANT_NOT_CONFIGURED' });
    }
  });

  it('rejects a caller-supplied malformed reference', () => {
    expect.assertions(1);
    try {
      buildUpiQrIntent({
        bookingId,
        amountPaise: 1000,
        merchant: { vpa: 'merchant@upi', payeeName: 'Merchant Turf' },
        reference: 'bad ref',
      });
    } catch (error) {
      expect(error).toMatchObject({ code: 'INVALID_REQUEST' });
    }
  });
});

describe('dynamic UPI QR creation', () => {
  it('requires an opaque booking token and never exposes the stored hash', async () => {
    process.env.PAYMENT_MODE = 'live';
    const { client, rpcCalls } = fakeClient(booking);
    const result = await createDynamicUpiQr({
      bookingId,
      lookupToken,
      client,
    });

    expect(rpcCalls).toEqual([
      { name: 'create_upi_qr_payment', args: { p_booking_id: bookingId, p_expires_at: null } },
    ]);
    expect(result).toMatchObject({
      reference: 'TFUPI123E45670102030405',
      amountPaise: 12345,
      currency: 'INR',
      status: 'pending_manual_verification',
      paymentId: '123e4567-e89b-12d3-a456-426614174002',
    });
    expect(new URL(result.upiUri).searchParams.get('am')).toBe('123.45');
    expect(JSON.stringify(result)).not.toContain(booking.lookup_token_hash);
  });

  it('rejects a wrong lookup token without touching the database RPC', async () => {
    process.env.PAYMENT_MODE = 'live';
    const { client, rpcCalls } = fakeClient(booking);
    await expect(
      createDynamicUpiQr({ bookingId, lookupToken: 'b'.repeat(48), client })
    ).rejects.toMatchObject({ code: 'NOT_AUTHORIZED' });
    expect(rpcCalls).toHaveLength(0);
  });

  it('rejects bookings that are not awaiting payment', async () => {
    process.env.PAYMENT_MODE = 'live';
    const { client, rpcCalls } = fakeClient({ ...booking, status: 'confirmed' });
    await expect(createDynamicUpiQr({ bookingId, lookupToken, client })).rejects.toMatchObject({
      code: 'BOOKING_NOT_PENDING',
    });
    expect(rpcCalls).toHaveLength(0);
  });

  it('stays disabled when PAYMENT_MODE is explicitly disabled', async () => {
    process.env.PAYMENT_MODE = 'disabled';
    const { client, rpcCalls } = fakeClient(booking);
    await expect(createDynamicUpiQr({ bookingId, lookupToken, client })).rejects.toMatchObject({
      code: 'NOT_CONFIGURED',
    });
    expect(rpcCalls).toHaveLength(0);
  });
});

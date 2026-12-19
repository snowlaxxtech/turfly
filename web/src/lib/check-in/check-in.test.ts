import { describe, expect, it } from 'vitest';
import {
  CHECK_IN_TOKEN_MAX_LENGTH,
  CHECK_IN_TOKEN_MIN_LENGTH,
  checkInErrorCode,
  firstName,
  isQrPassEligible,
  mapCheckInError,
  mapQrIssueError,
  maskPhone,
  normalizeCheckInToken,
  parseCheckInRpcResult,
  parseQrIssueResult,
  qrPassExpiresAt,
  toCheckInReceipt,
} from './check-in';

const TOKEN = 'a'.repeat(64);

function rpcPayload(overrides: Record<string, unknown> = {}) {
  return {
    ok: true,
    duplicate: false,
    check_in_id: '11111111-1111-4111-8111-111111111111',
    booking_id: '22222222-2222-4222-8222-222222222222',
    venue_id: '33333333-3333-4333-8333-333333333333',
    public_code: 'TF-ABC123',
    customer_name: 'Rahul Sharma',
    customer_phone_masked: '******9876',
    sport_slug: 'football',
    court_name: 'Turf 1',
    starts_at: '2026-11-01T10:00:00.000Z',
    ends_at: '2026-11-01T11:00:00.000Z',
    booking_status: 'checked_in',
    checked_in_at: '2026-11-01T09:30:00.000Z',
    total_amount_paise: 100000,
    collected_paise: 40000,
    outstanding_paise: 60000,
    paid: false,
    ...overrides,
  };
}

describe('normalizeCheckInToken', () => {
  it('accepts a 64-character hex token and trims surrounding whitespace', () => {
    expect(normalizeCheckInToken(`  ${TOKEN}\n`)).toBe(TOKEN);
  });

  it('removes internal line wraps from pasted codes', () => {
    const wrapped = `${TOKEN.slice(0, 32)}\n${TOKEN.slice(32)}`;
    expect(normalizeCheckInToken(wrapped)).toBe(TOKEN);
  });

  it('extracts a bare token from a scanned URL', () => {
    expect(normalizeCheckInToken(`https://turfly.in/pass?token=${TOKEN}`)).toBe(TOKEN);
    expect(normalizeCheckInToken(`turfly://check-in?pass=${TOKEN}`)).toBe(TOKEN);
  });

  it('rejects URLs without a token parameter', () => {
    expect(normalizeCheckInToken('https://turfly.in/pass')).toBeNull();
  });

  it('rejects short, long, control-character and non-string input', () => {
    expect(normalizeCheckInToken('a'.repeat(CHECK_IN_TOKEN_MIN_LENGTH - 1))).toBeNull();
    expect(normalizeCheckInToken('a'.repeat(CHECK_IN_TOKEN_MAX_LENGTH + 1))).toBeNull();
    expect(normalizeCheckInToken(`${TOKEN}\u0000`)).toBeNull();
    expect(normalizeCheckInToken(null)).toBeNull();
    expect(normalizeCheckInToken(undefined)).toBeNull();
    expect(normalizeCheckInToken(42)).toBeNull();
  });

  it('accepts opaque printable tokens that are not hex', () => {
    const opaque = 'AbC_123-xyz!@#$%^&*()_+';
    expect(normalizeCheckInToken(opaque)).toBe(opaque);
  });

  it('accepts TRF booking codes and structured JSON pass QR payloads', () => {
    expect(normalizeCheckInToken('trf-ab12cd')).toBe('TRF-AB12CD');
    expect(
      normalizeCheckInToken(
        JSON.stringify({
          code: 'TRF-AB12CD',
          pass: TOKEN,
          venue: 'Vyan Turf',
          sport: 'Football',
        })
      )
    ).toBe(TOKEN);
    expect(
      normalizeCheckInToken(
        JSON.stringify({
          code: 'TRF-AB12CD',
          venue: 'Vyan Turf',
        })
      )
    ).toBe('TRF-AB12CD');
  });
});

describe('maskPhone', () => {
  it('masks every digit except the last four', () => {
    expect(maskPhone('+91 98765 43210')).toBe('******3210');
    expect(maskPhone('9876543210')).toBe('******3210');
  });

  it('is idempotent for an already masked value', () => {
    expect(maskPhone('******9876')).toBe('******9876');
  });

  it('returns null when there are no digits', () => {
    expect(maskPhone(null)).toBeNull();
    expect(maskPhone(undefined)).toBeNull();
    expect(maskPhone('')).toBeNull();
    expect(maskPhone('not a phone')).toBeNull();
  });
});

describe('firstName', () => {
  it('returns only the first name', () => {
    expect(firstName('Rahul Sharma')).toBe('Rahul');
    expect(firstName('  Rahul   Kumar ')).toBe('Rahul');
  });

  it('falls back to Guest for missing or control-only names', () => {
    expect(firstName(null)).toBe('Guest');
    expect(firstName(undefined)).toBe('Guest');
    expect(firstName('   ')).toBe('Guest');
    expect(firstName('\u0000\u0001')).toBe('Guest');
  });

  it('caps very long names', () => {
    expect(firstName('a'.repeat(80))).toHaveLength(40);
  });
});

describe('check-in error mapping', () => {
  it('recognises database error codes embedded in PostgREST messages', () => {
    expect(checkInErrorCode('P0001: invalid_token')).toBe('invalid_token');
    expect(checkInErrorCode('token_expired')).toBe('token_expired');
    expect(checkInErrorCode('check_in_not_open')).toBe('check_in_not_open');
    expect(checkInErrorCode('check_in_window_closed')).toBe('check_in_window_closed');
    expect(checkInErrorCode('booking_not_confirmed')).toBe('booking_not_confirmed');
    expect(checkInErrorCode('permission_denied')).toBe('permission_denied');
    expect(checkInErrorCode('not_authorized')).toBe('not_authorized');
  });

  it('recognises a missing RPC as unavailable', () => {
    expect(checkInErrorCode('Could not find the function public.check_in_booking(p_token)')).toBe(
      'rpc_unavailable'
    );
    expect(checkInErrorCode('PGRST202')).toBe('rpc_unavailable');
  });

  it('never returns a raw database message to the UI', () => {
    const raw = 'P0001: invalid_token at character 42';
    expect(mapCheckInError(raw)).toContain('This pass is not valid');
    expect(mapCheckInError(raw)).not.toContain('P0001');
    expect(mapCheckInError('totally unknown failure')).toBe(
      'Check-in could not be completed. Try again or check the booking code.'
    );
  });

  it('uses honest customer-facing messages for pass issuance failures', () => {
    expect(mapQrIssueError('not_authorized')).toContain('do not have access');
    expect(mapQrIssueError('check_in_window_closed')).toContain('window has closed');
    expect(mapQrIssueError('something unexpected')).toContain('booking code at the venue');
  });
});

describe('parseCheckInRpcResult', () => {
  it('parses a successful check-in payload', () => {
    const parsed = parseCheckInRpcResult(rpcPayload());
    expect(parsed).not.toBeNull();
    expect(parsed).toMatchObject({
      checkInId: '11111111-1111-4111-8111-111111111111',
      bookingId: '22222222-2222-4222-8222-222222222222',
      venueId: '33333333-3333-4333-8333-333333333333',
      publicCode: 'TF-ABC123',
      customerName: 'Rahul Sharma',
      totalAmountPaise: 100000,
      collectedPaise: 40000,
      outstandingPaise: 60000,
      paid: false,
      duplicate: false,
    });
  });

  it('parses numeric strings from Postgres JSONB', () => {
    const parsed = parseCheckInRpcResult(
      rpcPayload({
        total_amount_paise: '100000',
        collected_paise: '100000',
        outstanding_paise: '0',
        paid: true,
      })
    );
    expect(parsed?.totalAmountPaise).toBe(100000);
    expect(parsed?.paid).toBe(true);
  });

  it('keeps duplicate scans as a successful, explicit duplicate', () => {
    const parsed = parseCheckInRpcResult(rpcPayload({ duplicate: true }));
    expect(parsed?.duplicate).toBe(true);
  });

  it('rejects malformed or unsuccessful responses', () => {
    expect(parseCheckInRpcResult(null)).toBeNull();
    expect(parseCheckInRpcResult([])).toBeNull();
    expect(parseCheckInRpcResult({ ok: false })).toBeNull();
    expect(parseCheckInRpcResult(rpcPayload({ check_in_id: '' }))).toBeNull();
    expect(parseCheckInRpcResult(rpcPayload({ starts_at: 'not-a-date' }))).toBeNull();
    expect(parseCheckInRpcResult(rpcPayload({ total_amount_paise: -1 }))).toBeNull();
  });
});

describe('toCheckInReceipt', () => {
  it('drops the full guest name and re-masks the phone', () => {
    const parsed = parseCheckInRpcResult(rpcPayload());
    expect(parsed).not.toBeNull();
    const receipt = toCheckInReceipt(parsed!);
    expect(receipt.customerFirstName).toBe('Rahul');
    expect(receipt.customerPhoneMasked).toBe('******9876');
    expect(JSON.stringify(receipt)).not.toContain('Sharma');
  });

  it('masks an accidentally unmasked phone returned by a future RPC', () => {
    const parsed = parseCheckInRpcResult(rpcPayload({ customer_phone_masked: '9876543210' }));
    const receipt = toCheckInReceipt(parsed!);
    expect(receipt.customerPhoneMasked).toBe('******3210');
  });
});

describe('parseQrIssueResult', () => {
  it('parses a valid issued pass', () => {
    const parsed = parseQrIssueResult({
      ok: true,
      booking_id: '22222222-2222-4222-8222-222222222222',
      venue_id: '33333333-3333-4333-8333-333333333333',
      public_code: 'TF-ABC123',
      token: TOKEN,
      expires_at: '2026-11-02T11:00:00.000Z',
      reissued: true,
    });
    expect(parsed).toMatchObject({
      token: TOKEN,
      publicCode: 'TF-ABC123',
      reissued: true,
    });
  });

  it('rejects malformed responses and unsafe token lengths', () => {
    expect(parseQrIssueResult(null)).toBeNull();
    expect(parseQrIssueResult({ ok: false })).toBeNull();
    expect(
      parseQrIssueResult({
        ok: true,
        booking_id: 'b',
        venue_id: 'v',
        token: 'short',
        expires_at: '2026-11-02T11:00:00.000Z',
      })
    ).toBeNull();
    expect(
      parseQrIssueResult({
        ok: true,
        booking_id: 'b',
        venue_id: 'v',
        token: TOKEN,
        expires_at: 'not-a-date',
      })
    ).toBeNull();
  });
});

describe('QR pass eligibility', () => {
  const endsAt = '2026-11-01T11:00:00.000Z';

  it('expires 24 hours after the slot ends', () => {
    expect(qrPassExpiresAt(endsAt)?.toISOString()).toBe('2026-11-02T11:00:00.000Z');
    expect(qrPassExpiresAt('not-a-date')).toBeNull();
  });

  it('allows confirmed and checked-in bookings before the grace period ends', () => {
    const now = new Date('2026-11-02T10:59:59.000Z');
    expect(isQrPassEligible({ status: 'confirmed', endsAt, now })).toBe(true);
    expect(isQrPassEligible({ status: 'checked_in', endsAt, now })).toBe(true);
  });

  it('rejects other states and expired passes', () => {
    const now = new Date('2026-11-02T11:00:01.000Z');
    expect(isQrPassEligible({ status: 'confirmed', endsAt, now })).toBe(false);
    expect(isQrPassEligible({ status: 'cancelled_by_customer', endsAt })).toBe(false);
    expect(isQrPassEligible({ status: 'completed', endsAt })).toBe(false);
    expect(isQrPassEligible({ status: 'confirmed', endsAt: 'bad-date' })).toBe(false);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  bookingIdempotencyKey,
  bookingPayloadFingerprint,
  claimBookingRequest,
  clearBookingIdempotencyForTests,
  completeBookingRequest,
  failBookingRequest,
  normalizeBookingIdempotencyKey,
} from './idempotency';

describe('booking idempotency', () => {
  beforeEach(() => {
    clearBookingIdempotencyForTests();
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('hashes the same payload deterministically regardless of key order', () => {
    const first = bookingPayloadFingerprint({ b: 2, a: 1 });
    const second = bookingPayloadFingerprint({ a: 1, b: 2 });
    expect(first).toBe(second);
    expect(first).toMatch(/^[a-f0-9]{32}$/);
    expect(bookingPayloadFingerprint({ a: 2, b: 1 })).not.toBe(first);
  });

  it('accepts only safe idempotency keys', () => {
    expect(normalizeBookingIdempotencyKey(' 9df1aa4e-1f4b-4e3a-9d7a-123456789abc ')).toBe(
      '9df1aa4e-1f4b-4e3a-9d7a-123456789abc'
    );
    expect(normalizeBookingIdempotencyKey('bad/key')).toBeNull();
    expect(normalizeBookingIdempotencyKey('')).toBeNull();
    expect(normalizeBookingIdempotencyKey('x'.repeat(129))).toBeNull();
  });

  it('claims once under the same key and payload', async () => {
    const fingerprint = bookingPayloadFingerprint({ court: 'c1', start: '18:00' });
    const key = bookingIdempotencyKey('key-1', fingerprint);

    const first = await claimBookingRequest('venue-slug', 'key-1', fingerprint);
    expect(first.status).toBe('claimed');
    if (first.status !== 'claimed') return;

    const second = await claimBookingRequest('venue-slug', 'key-1', fingerprint);
    expect(second.status).toBe('in_flight');

    completeBookingRequest(first, 200, { ok: true, booking: { public_code: 'TRF-ABC123' } });
    const replay = await claimBookingRequest('venue-slug', 'key-1', fingerprint);
    expect(replay.status).toBe('replay');
    if (replay.status !== 'replay') return;
    expect(replay.key).toBe(key);
    expect(replay.response.status).toBe(200);
    expect(replay.response.body).toMatchObject({ ok: true });
  });

  it('releases a failed attempt so the client can retry', async () => {
    const fingerprint = bookingPayloadFingerprint({ court: 'c1' });
    const first = await claimBookingRequest('venue-slug', 'key-2', fingerprint);
    expect(first.status).toBe('claimed');
    await failBookingRequest(first);
    const retry = await claimBookingRequest('venue-slug', 'key-2', fingerprint);
    expect(retry.status).toBe('claimed');
  });

  it('treats a changed payload as a different request', async () => {
    const firstFingerprint = bookingPayloadFingerprint({ start: '18:00' });
    const secondFingerprint = bookingPayloadFingerprint({ start: '19:00' });
    const first = await claimBookingRequest('venue-slug', 'key-3', firstFingerprint);
    expect(first.status).toBe('claimed');
    const second = await claimBookingRequest('venue-slug', 'key-3', secondFingerprint);
    expect(second.status).toBe('claimed');
  });
});

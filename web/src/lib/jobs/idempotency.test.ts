import { describe, expect, it } from 'vitest';
import {
  normalizeErrorCode,
  normalizeIdempotencyKey,
  validateJobPayload,
  validateJobType,
} from './idempotency';

const BOOKING_ID = '11111111-1111-4111-8111-111111111111';

describe('normalizeIdempotencyKey', () => {
  it('trims and accepts a namespaced key', () => {
    expect(normalizeIdempotencyKey('  booking:confirm:12345678  ')).toEqual({
      ok: true,
      key: 'booking:confirm:12345678',
    });
  });

  it('rejects short, empty and malformed keys', () => {
    for (const value of [
      '',
      'short',
      'has spaces here',
      'email:person@example.com',
      '9876543210',
      null,
      42,
    ]) {
      expect(normalizeIdempotencyKey(value)).toEqual({
        ok: false,
        reason: 'invalid_idempotency_key',
      });
    }
  });
});

describe('validateJobType', () => {
  it('accepts dotted and underscored names', () => {
    expect(validateJobType('notification.email')).toBe('notification.email');
    expect(validateJobType('cleanup_expired_holds')).toBe('cleanup_expired_holds');
  });

  it('rejects empty or unsafe names', () => {
    expect(validateJobType('')).toBeNull();
    expect(validateJobType('Bad Type')).toBeNull();
    expect(validateJobType('..')).toBeNull();
  });
});

describe('validateJobPayload', () => {
  it('accepts identifier-only metadata', () => {
    expect(
      validateJobPayload({
        booking_id: BOOKING_ID,
        venue_id: BOOKING_ID,
        amount_paise: 50_000,
      })
    ).toEqual({ ok: true });
  });

  it('rejects PII keys and PII-like values', () => {
    expect(validateJobPayload({ email: 'person@example.com' })).toEqual({
      ok: false,
      reason: 'unsafe_payload',
    });
    expect(validateJobPayload({ notes: 'call after 6' })).toEqual({
      ok: false,
      reason: 'unsafe_payload',
    });
    expect(validateJobPayload({ booking_id: '9876543210' })).toEqual({
      ok: false,
      reason: 'unsafe_payload',
    });
  });

  it('rejects oversized, non-object and circular payloads', () => {
    expect(validateJobPayload({ booking_id: 'a'.repeat(40_000) })).toEqual({
      ok: false,
      reason: 'unsafe_payload',
    });
    expect(validateJobPayload('not-an-object')).toEqual({
      ok: false,
      reason: 'unsafe_payload',
    });

    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(validateJobPayload(circular)).toEqual({
      ok: false,
      reason: 'unsafe_payload',
    });
  });
});

describe('normalizeErrorCode', () => {
  it('keeps stable lowercase codes and replaces arbitrary text', () => {
    expect(normalizeErrorCode('provider_timeout')).toBe('provider_timeout');
    expect(normalizeErrorCode('Provider Timeout: secret detail')).toBe('job_failed');
    expect(normalizeErrorCode(undefined, 'handler_error')).toBe('handler_error');
  });
});

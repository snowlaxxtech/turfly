import { describe, expect, it } from 'vitest';
import {
  PUBLIC_ERROR_MESSAGES,
  publicErrorMessage,
  sanitizePublicErrorCode,
} from './public-error';

describe('public error sanitizer', () => {
  it('maps known database and RPC messages to stable codes', () => {
    expect(sanitizePublicErrorCode('not_authorized')).toBe('forbidden');
    expect(sanitizePublicErrorCode('permission_denied')).toBe('forbidden');
    expect(sanitizePublicErrorCode('venue_not_found')).toBe('not_found');
    expect(sanitizePublicErrorCode('hold_expired')).toBe('hold_expired');
    expect(sanitizePublicErrorCode('slot_taken')).toBe('slot_unavailable');
    expect(sanitizePublicErrorCode('invalid_duration')).toBe('invalid_request');
  });

  it('never reflects unknown or sensitive raw messages', () => {
    const raw = 'duplicate key value violates unique constraint "bookings_pkey"';
    expect(sanitizePublicErrorCode(raw)).toBe('conflict');
    expect(publicErrorMessage(sanitizePublicErrorCode(raw))).toBe(
      PUBLIC_ERROR_MESSAGES.conflict
    );
    expect(publicErrorMessage(sanitizePublicErrorCode(raw))).not.toContain('bookings_pkey');
    expect(publicErrorMessage('forbidden')).not.toContain('permission_denied');
  });

  it('accepts already stable codes and defaults safely', () => {
    expect(sanitizePublicErrorCode('rate_limited')).toBe('rate_limited');
    expect(sanitizePublicErrorCode(null)).toBe('request_failed');
    expect(sanitizePublicErrorCode('')).toBe('request_failed');
  });
});

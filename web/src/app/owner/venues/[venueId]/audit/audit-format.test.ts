import { describe, expect, it } from 'vitest';
import { formatAuditMetadata, isSafeAuditFilter } from './audit-format';

describe('formatAuditMetadata', () => {
  it('redacts sensitive keys and keeps safe values', () => {
    const entries = formatAuditMetadata({
      amount: 80000,
      customer_phone: '9876543210',
      verification_reference: 'ABC123',
      note: 'Collected at counter',
    });
    const byKey = Object.fromEntries(entries.map((entry) => [entry.key, entry]));
    expect(byKey.amount.value).toBe('80000');
    expect(byKey.customer_phone.redacted).toBe(true);
    expect(byKey.customer_phone.value).toBe('[redacted]');
    expect(byKey.verification_reference.redacted).toBe(true);
    expect(byKey.note.value).toBe('Collected at counter');
  });

  it('skips prototype keys and truncates long values', () => {
    const metadata = JSON.parse(
      `{"__proto__":{"polluted":true},"long":"${'x'.repeat(500)}"}`
    ) as Record<string, unknown>;
    const entries = formatAuditMetadata(metadata);
    expect(entries.some((entry) => entry.key === '__proto__')).toBe(false);
    expect(entries[0].value.length).toBe(300);
  });

  it('returns an empty list for non-object metadata', () => {
    expect(formatAuditMetadata(null)).toEqual([]);
    expect(formatAuditMetadata(['a'])).toEqual([]);
  });
});

describe('isSafeAuditFilter', () => {
  it('accepts known action and entity shapes', () => {
    expect(isSafeAuditFilter('owner_set_booking_status')).toBe(true);
    expect(isSafeAuditFilter('booking_qr.issued')).toBe(true);
    expect(isSafeAuditFilter('daily_closings')).toBe(true);
  });

  it('rejects wildcard and whitespace payloads', () => {
    expect(isSafeAuditFilter('%')).toBe(false);
    expect(isSafeAuditFilter('drop table')).toBe(false);
    expect(isSafeAuditFilter('')).toBe(false);
  });
});

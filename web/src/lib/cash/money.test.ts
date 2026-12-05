import { describe, expect, it } from 'vitest';
import {
  describeCollectionResult,
  formatInr,
  normalizeIdempotencyKey,
  parseRupeesToPaise,
  toPaise,
  validateCollectionAmount,
} from './money';

describe('parseRupeesToPaise', () => {
  it('parses whole and decimal rupee text exactly', () => {
    expect(parseRupeesToPaise('500')).toBe(50_000);
    expect(parseRupeesToPaise('500.5')).toBe(50_050);
    expect(parseRupeesToPaise('500.50')).toBe(50_050);
    expect(parseRupeesToPaise('0.01')).toBe(1);
    expect(parseRupeesToPaise('0007.09')).toBe(709);
    expect(parseRupeesToPaise(12.5)).toBe(1_250);
  });

  it('rejects ambiguous, negative and over-precise amounts', () => {
    expect(parseRupeesToPaise('')).toBeNull();
    expect(parseRupeesToPaise('   ')).toBeNull();
    expect(parseRupeesToPaise('-1')).toBeNull();
    expect(parseRupeesToPaise('1,000')).toBeNull();
    expect(parseRupeesToPaise('₹500')).toBeNull();
    expect(parseRupeesToPaise('1.234')).toBeNull();
    expect(parseRupeesToPaise('ten')).toBeNull();
    expect(parseRupeesToPaise(Number.NaN)).toBeNull();
    expect(parseRupeesToPaise(-0.01)).toBeNull();
  });

  it('refuses values beyond safe integer paise', () => {
    expect(parseRupeesToPaise('999999999999999999')).toBeNull();
  });
});

describe('collection amount checks (amount mismatch)', () => {
  it('accepts an amount up to and including the outstanding balance', () => {
    expect(validateCollectionAmount(50_000, 50_000)).toMatchObject({ ok: true });
    expect(validateCollectionAmount(1, 50_000)).toMatchObject({ ok: true });
  });

  it('rejects an amount above the server-reported outstanding balance', () => {
    const result = validateCollectionAmount(50_001, 50_000);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('exceeds');
      expect(result.outstandingPaise).toBe(50_000);
    }
  });

  it('rejects non-positive amounts and already-settled bookings', () => {
    expect(validateCollectionAmount(0, 50_000)).toMatchObject({ ok: false, reason: 'invalid' });
    expect(validateCollectionAmount(-1, 50_000)).toMatchObject({ ok: false, reason: 'invalid' });
    expect(validateCollectionAmount(100, 0)).toMatchObject({ ok: false, reason: 'settled' });
  });
});

describe('idempotency keys and duplicate collections', () => {
  it('trims a key so a retry normalises to the same value', () => {
    expect(normalizeIdempotencyKey('  retry-1  ')).toBe('retry-1');
    expect(normalizeIdempotencyKey('retry-1')).toBe(normalizeIdempotencyKey(' retry-1 '));
  });

  it('rejects empty, non-string and over-long keys', () => {
    expect(normalizeIdempotencyKey('')).toBeNull();
    expect(normalizeIdempotencyKey('   ')).toBeNull();
    expect(normalizeIdempotencyKey(null)).toBeNull();
    expect(normalizeIdempotencyKey(42)).toBeNull();
    expect(normalizeIdempotencyKey('x'.repeat(129))).toBeNull();
  });

  it('describes duplicate replays without claiming a second collection', () => {
    expect(describeCollectionResult({ duplicate: true, outstanding_paise: 0 })).toContain('already recorded');
    expect(describeCollectionResult({ duplicate: false, outstanding_paise: 0 })).toContain('fully paid');
    expect(describeCollectionResult({ duplicate: false, outstanding_paise: 500 })).toContain('balance was updated');
  });
});

describe('format helpers', () => {
  it('normalises unknown money values without NaN', () => {
    expect(toPaise(undefined)).toBe(0);
    expect(toPaise('1250')).toBe(1250);
    expect(toPaise(12.4)).toBe(12);
  });

  it('renders INR using en-IN grouping', () => {
    expect(formatInr(50_000)).toContain('500');
    expect(formatInr(50_050, 2)).toContain('500.50');
  });
});

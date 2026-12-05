import { describe, expect, it } from 'vitest';
import {
  calculateVariance,
  canApproveClosing,
  canCloseDay,
  closingStatusLabel,
  describeVariance,
  expectedCashPaise,
  isClosingImmutable,
  normalizeClosingStatus,
} from './variance';

describe('variance', () => {
  it('reports balanced, over and short cash counts', () => {
    expect(calculateVariance(50_000, 50_000)).toMatchObject({
      variancePaise: 0,
      absolutePaise: 0,
      direction: 'balanced',
    });
    expect(calculateVariance(50_500, 50_000)).toMatchObject({
      variancePaise: 500,
      absolutePaise: 500,
      direction: 'over',
    });
    expect(calculateVariance(49_500, 50_000)).toMatchObject({
      variancePaise: -500,
      absolutePaise: 500,
      direction: 'short',
    });
  });

  it('formats variance without colour-only meaning', () => {
    expect(describeVariance(calculateVariance(50_000, 50_000))).toBe('Matches expected cash');
    expect(describeVariance(calculateVariance(50_050, 50_000))).toContain('over expected');
    expect(describeVariance(calculateVariance(49_950, 50_000))).toContain('short of expected');
  });

  it('mirrors the SQL expected-cash formula, including a negative result', () => {
    expect(expectedCashPaise(75_000, 25_000)).toBe(50_000);
    expect(expectedCashPaise(10_000, 12_500)).toBe(-2_500);
    expect(expectedCashPaise('1000', undefined)).toBe(1000);
  });
});

describe('closing status rules', () => {
  it('treats a missing closing as not yet submitted', () => {
    expect(normalizeClosingStatus(null)).toBe('unknown');
    expect(closingStatusLabel(null)).toBe('Not closed');
    expect(canCloseDay(null)).toBe(true);
    expect(canApproveClosing(null)).toBe(false);
    expect(isClosingImmutable(null)).toBe(false);
  });

  it('allows draft/submitted closings to be closed, but never approved ones', () => {
    expect(canCloseDay('draft')).toBe(true);
    expect(canCloseDay('submitted')).toBe(true);
    expect(canCloseDay('approved')).toBe(false);
  });

  it('only allows approval of a submitted closing', () => {
    expect(canApproveClosing('draft')).toBe(false);
    expect(canApproveClosing('submitted')).toBe(true);
    expect(canApproveClosing('approved')).toBe(false);
  });

  it('marks approved closings immutable', () => {
    expect(isClosingImmutable('approved')).toBe(true);
    expect(isClosingImmutable('submitted')).toBe(false);
  });
});

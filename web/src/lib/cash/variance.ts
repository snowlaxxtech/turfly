/**
 * Daily-closing reconciliation helpers.
 *
 * These mirror `_daily_totals`/`close_day` semantics: expected cash is offline
 * cash collections minus cash-paid expenses. Approved cash handovers are shown
 * separately and are NOT netted into expected cash by the database.
 */

import { formatInr, toPaise } from './money';

export type VarianceDirection = 'balanced' | 'over' | 'short';

export interface Variance {
  variancePaise: number;
  absolutePaise: number;
  direction: VarianceDirection;
}

export type ClosingStatus = 'draft' | 'submitted' | 'approved';

export function calculateVariance(actualPaise: unknown, expectedPaise: unknown): Variance {
  const actual = toPaise(actualPaise);
  const expected = toPaise(expectedPaise);
  const variancePaise = actual - expected;
  return {
    variancePaise,
    absolutePaise: Math.abs(variancePaise),
    direction: variancePaise === 0 ? 'balanced' : variancePaise > 0 ? 'over' : 'short',
  };
}

export function describeVariance(variance: Variance): string {
  if (variance.direction === 'balanced') return 'Matches expected cash';
  const amount = formatInr(variance.absolutePaise, 2);
  return variance.direction === 'over'
    ? `${amount} over expected`
    : `${amount} short of expected`;
}

/** Mirrors the SQL formula exactly; a negative expected value is possible. */
export function expectedCashPaise(cashCollectionsPaise: unknown, cashExpensesPaise: unknown): number {
  return toPaise(cashCollectionsPaise) - toPaise(cashExpensesPaise);
}

export function normalizeClosingStatus(value: unknown): ClosingStatus | 'unknown' {
  return value === 'draft' || value === 'submitted' || value === 'approved' ? value : 'unknown';
}

export function closingStatusLabel(value: unknown): string {
  switch (normalizeClosingStatus(value)) {
    case 'draft':
      return 'Draft';
    case 'submitted':
      return 'Submitted  -  awaiting approval';
    case 'approved':
      return 'Approved and locked';
    default:
      return 'Not closed';
  }
}

/** An approved closing is immutable; a missing row or draft/submitted can be closed. */
export function canCloseDay(status: unknown): boolean {
  return normalizeClosingStatus(status) !== 'approved';
}

export function canApproveClosing(status: unknown): boolean {
  return normalizeClosingStatus(status) === 'submitted';
}

export function isClosingImmutable(status: unknown): boolean {
  return normalizeClosingStatus(status) === 'approved';
}

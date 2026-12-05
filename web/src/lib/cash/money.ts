/**
 * Offline-collection money helpers.
 *
 * BookTurfly stores money as integer paise. Forms accept rupee text so staff can
 * type "500" or "500.50" without floating point drift. Everything here is pure
 * and dependency-free so it can be unit-tested without a database.
 */

export const COLLECTION_METHODS = ['cash', 'upi', 'card', 'other'] as const;

export type CollectionMethod = (typeof COLLECTION_METHODS)[number];

export const COLLECTION_METHOD_LABELS: Record<CollectionMethod, string> = {
  cash: 'Cash',
  upi: 'UPI',
  card: 'Card',
  other: 'Other',
};

export function isCollectionMethod(value: unknown): value is CollectionMethod {
  return typeof value === 'string' && (COLLECTION_METHODS as readonly string[]).includes(value);
}

/**
 * Parse rupee text (or a finite number) into integer paise.
 *
 * Returns null for empty text, negatives, more than two decimal places, NaN,
 * or values that would lose safe-integer precision. Commas and currency
 * symbols are intentionally rejected so a typo cannot silently change money.
 */
export function parseRupeesToPaise(input: unknown): number | null {
  if (typeof input === 'number') {
    if (!Number.isFinite(input) || input < 0) return null;
    const paise = Math.round(input * 100);
    return Number.isSafeInteger(paise) ? paise : null;
  }

  if (typeof input !== 'string') return null;
  const raw = input.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) return null;

  const [whole, fraction = ''] = raw.split('.');
  const wholeNumber = Number(whole);
  if (!Number.isSafeInteger(wholeNumber)) return null;

  const wholePaise = wholeNumber * 100;
  if (!Number.isSafeInteger(wholePaise)) return null;

  const paise = wholePaise + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(paise) ? paise : null;
}

/** Normalise an RPC/JSONB money value without ever producing NaN. */
export function toPaise(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? Math.round(n) : 0;
}

/** Exact INR display. Use 0 decimals for KPI tiles, 2 for countable cash. */
export function formatInr(paise: unknown, decimals: 0 | 2 = 0): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(toPaise(paise) / 100);
}

export type CollectionAmountCheck =
  | { ok: true; amountPaise: number; outstandingPaise: number }
  | { ok: false; reason: 'invalid' | 'exceeds' | 'settled'; outstandingPaise: number };

/**
 * Server-independent mirror of the SQL guard in record_offline_collection():
 * positive amount, not more than the outstanding balance, and no collection on
 * an already-settled booking. The RPC remains authoritative under concurrency.
 */
export function validateCollectionAmount(
  amountPaise: number | null,
  outstandingPaise: unknown
): CollectionAmountCheck {
  const outstanding = Math.max(0, toPaise(outstandingPaise));

  if (amountPaise === null || !Number.isSafeInteger(amountPaise) || amountPaise <= 0) {
    return { ok: false, reason: 'invalid', outstandingPaise: outstanding };
  }
  if (outstanding <= 0) {
    return { ok: false, reason: 'settled', outstandingPaise: outstanding };
  }
  if (amountPaise > outstanding) {
    return { ok: false, reason: 'exceeds', outstandingPaise: outstanding };
  }
  return { ok: true, amountPaise, outstandingPaise: outstanding };
}

/**
 * Trim an idempotency key. The database accepts 1-128 characters; returning
 * null lets the caller decide whether to reject a malformed retry or mint one.
 */
export function normalizeIdempotencyKey(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const key = value.trim();
  if (key.length < 1 || key.length > 128) return null;
  return key;
}

/**
 * Human outcome for an RPC response. Duplicate replays are safe and must never
 * be counted as a second collection in copy or UI totals.
 */
export function describeCollectionResult(result: {
  duplicate?: boolean;
  outstanding_paise?: unknown;
}): string {
  if (result.duplicate) {
    return 'This collection was already recorded. No duplicate entry was created.';
  }
  if (toPaise(result.outstanding_paise) <= 0) {
    return 'Collection recorded. The booking is now fully paid.';
  }
  return 'Collection recorded. The booking balance was updated.';
}

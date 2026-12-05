import { describe, expect, it } from 'vitest';
import { computeRetryDelayMs, decideAttemptOutcome } from './backoff';

describe('computeRetryDelayMs', () => {
  it('grows exponentially and caps at the maximum', () => {
    expect(computeRetryDelayMs(1, {}, () => 0.5)).toBe(1_000);
    expect(computeRetryDelayMs(2, {}, () => 0.5)).toBe(2_000);
    expect(computeRetryDelayMs(3, {}, () => 0.5)).toBe(4_000);
    expect(computeRetryDelayMs(4, {}, () => 0.5)).toBe(8_000);
    expect(computeRetryDelayMs(20, {}, () => 0.5)).toBe(300_000);
  });

  it('applies bounded jitter without exceeding the cap', () => {
    expect(computeRetryDelayMs(1, { baseMs: 1_000, jitterRatio: 0.5 }, () => 0)).toBe(500);
    expect(computeRetryDelayMs(1, { baseMs: 1_000, jitterRatio: 0.5 }, () => 1)).toBe(1_500);
    expect(computeRetryDelayMs(20, { baseMs: 1_000, maxMs: 10_000, jitterRatio: 0.5 }, () => 1)).toBe(
      10_000
    );
  });

  it('treats invalid attempts as the first attempt', () => {
    expect(computeRetryDelayMs(0, {}, () => 0.5)).toBe(1_000);
    expect(computeRetryDelayMs(Number.NaN, {}, () => 0.5)).toBe(1_000);
  });
});

describe('decideAttemptOutcome', () => {
  it('retries while attempts remain', () => {
    expect(decideAttemptOutcome({ attempt: 1, maxAttempts: 5, retryable: true })).toBe('retry');
    expect(decideAttemptOutcome({ attempt: 4, maxAttempts: 5, retryable: true })).toBe('retry');
  });

  it('dead-letters at or beyond the maximum attempt', () => {
    expect(decideAttemptOutcome({ attempt: 5, maxAttempts: 5, retryable: true })).toBe(
      'dead_letter'
    );
    expect(decideAttemptOutcome({ attempt: 6, maxAttempts: 5, retryable: true })).toBe(
      'dead_letter'
    );
    expect(decideAttemptOutcome({ attempt: 1, maxAttempts: 1, retryable: true })).toBe(
      'dead_letter'
    );
  });

  it('never retries a non-retryable failure', () => {
    expect(decideAttemptOutcome({ attempt: 1, maxAttempts: 20, retryable: false })).toBe(
      'dead_letter'
    );
  });
});

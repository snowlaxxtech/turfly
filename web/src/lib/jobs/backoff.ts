/**
 * Pure retry policy. No I/O, no clock, no Supabase imports, so the decision is
 * deterministic and unit-testable.
 */

export interface BackoffOptions {
  baseMs?: number;
  maxMs?: number;
  /** 0 disables jitter, 1 allows +/-100%. */
  jitterRatio?: number;
}

export type AttemptDecision = 'retry' | 'dead_letter';

export interface AttemptDecisionInput {
  attempt: number;
  maxAttempts: number;
  retryable: boolean;
}

const MAX_BACKOFF_ATTEMPT = 30;

function safeInteger(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(value)));
}

export function computeRetryDelayMs(
  attempt: number,
  options: BackoffOptions = {},
  random: () => number = Math.random
): number {
  const baseMs = safeInteger(options.baseMs ?? 1_000, 1, 3_600_000, 1_000);
  const maxMs = safeInteger(options.maxMs ?? 300_000, baseMs, 86_400_000, 300_000);
  const jitterRatio = Math.max(0, Math.min(1, options.jitterRatio ?? 0.2));
  const safeAttempt = safeInteger(attempt, 1, MAX_BACKOFF_ATTEMPT, 1);

  const exponential = Math.min(maxMs, baseMs * 2 ** (safeAttempt - 1));
  const randomValue = Math.max(0, Math.min(1, Number(random()) || 0));
  const jitterFactor = 1 + jitterRatio * (2 * randomValue - 1);
  const delayed = Math.round(exponential * jitterFactor);

  return Math.max(0, Math.min(maxMs, delayed));
}

/**
 * A non-retryable failure goes straight to the dead-letter table. A retryable
 * failure is retried only while the current attempt is below the maximum.
 * Attempts are incremented by the database before the handler runs.
 */
export function decideAttemptOutcome(input: AttemptDecisionInput): AttemptDecision {
  if (!input.retryable) return 'dead_letter';

  const attempt = safeInteger(input.attempt, 1, 1_000_000, 1);
  const maxAttempts = safeInteger(input.maxAttempts, 1, 1_000_000, 1);

  return attempt >= maxAttempts ? 'dead_letter' : 'retry';
}

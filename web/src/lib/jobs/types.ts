/**
 * Shared, server-safe job contract types.
 *
 * This module must stay free of Node-only imports so route handlers, tests and
 * future workers can share the vocabulary without pulling in credentials.
 */

export const JOB_QUEUES = [
  'turfly_notifications',
  'turfly_payment_events',
  'turfly_cleanup',
  'turfly_reports',
  'turfly_health',
] as const;

export type JobQueueName = (typeof JOB_QUEUES)[number];

export const JOB_STATUSES = [
  'queued',
  'processing',
  'retry_scheduled',
  'succeeded',
  'dead_lettered',
  'enqueue_failed',
  'cancelled',
] as const;

export type JobStatus = (typeof JOB_STATUSES)[number];

export const JOB_OUTCOMES = ['succeeded', 'retry', 'dead_letter', 'discard'] as const;
export type JobOutcome = (typeof JOB_OUTCOMES)[number];

export const JOB_TYPE_PATTERN = /^[a-z][a-z0-9_.-]{2,80}$/;
export const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{7,199}$/;
export const JOB_UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const DEFAULT_MAX_ATTEMPTS = 5;
export const MAX_MAX_ATTEMPTS = 20;
export const DEFAULT_VISIBILITY_TIMEOUT_SECONDS = 120;
export const DEFAULT_BATCH_SIZE = 10;
export const MAX_BATCH_SIZE = 25;
export const DEFAULT_HANDLER_TIMEOUT_MS = 20_000;
export const MAX_JOB_PAYLOAD_BYTES = 32_768;

export function isJobQueueName(value: unknown): value is JobQueueName {
  return typeof value === 'string' && (JOB_QUEUES as readonly string[]).includes(value);
}

export function isJobOutcome(value: unknown): value is JobOutcome {
  return typeof value === 'string' && (JOB_OUTCOMES as readonly string[]).includes(value);
}

export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function clampInteger(value: unknown, min: number, max: number, fallback: number): number {
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(numeric)));
}

export interface EnqueueJobInput {
  queue: JobQueueName;
  jobType: string;
  idempotencyKey: string;
  payload?: Record<string, unknown>;
  venueId?: string | null;
  maxAttempts?: number;
  delaySeconds?: number;
}

export type JobFailureReason =
  | 'invalid_queue'
  | 'invalid_job_type'
  | 'invalid_idempotency_key'
  | 'unsafe_payload'
  | 'invalid_max_attempts'
  | 'invalid_venue_id'
  | 'not_configured'
  | 'jobs_schema_missing'
  | 'backend_unavailable'
  | 'enqueue_failed'
  | 'dead_lettered'
  | 'job_cancelled'
  | 'rpc_error';

export interface EnqueueJobSuccess {
  ok: true;
  jobId: string;
  messageId: number | null;
  deduplicated: boolean;
  status: string;
  backend: 'pgmq';
}

export interface EnqueueJobFailure {
  ok: false;
  reason: JobFailureReason;
  backend?: 'pgmq' | 'unavailable';
  retryable: boolean;
  deduplicated?: boolean;
  jobId?: string;
}

export type EnqueueJobResult = EnqueueJobSuccess | EnqueueJobFailure;

export type ReadJobsFailureReason =
  | 'not_configured'
  | 'jobs_schema_missing'
  | 'backend_unavailable'
  | 'queue_missing'
  | 'queue_read_failed'
  | 'unknown_or_disabled_queue'
  | 'rpc_error';

export type ReadJobsResult =
  | { ok: true; backend: 'pgmq'; messages: QueueMessage[] }
  | { ok: false; reason: ReadJobsFailureReason; backend: 'pgmq' | 'unavailable'; messages: [] };

export interface QueueMessage {
  msgId: number;
  readCount: number;
  enqueuedAt: string | null;
  visibleAt: string | null;
  message: Record<string, unknown>;
}

export interface JobRecord {
  jobId: string;
  jobType: string;
  venueId: string | null;
  idempotencyKey: string;
  payload: Record<string, unknown>;
  attempts: number;
  maxAttempts: number;
}

export type StartJobResult =
  | { ok: true; job: JobRecord; backend: 'pgmq' }
  | {
      ok: false;
      reason:
        | 'invalid_message'
        | 'orphaned_message'
        | 'job_terminal'
        | 'stale_message'
        | 'attempts_exhausted'
        | 'jobs_schema_missing'
        | 'rpc_error';
      archive: boolean;
      jobId?: string;
      jobType?: string;
      attempts?: number;
      maxAttempts?: number;
      status?: string;
    };

export interface CompleteJobInput {
  queue: JobQueueName;
  messageId: number | null;
  jobId: string | null;
  outcome: JobOutcome;
  errorCode?: string | null;
  errorSummary?: string | null;
  retryDelaySeconds?: number;
}

export interface CompleteJobResult {
  ok: boolean;
  outcome: JobOutcome | 'orphaned' | string;
  archived?: boolean;
  jobId?: string;
  messageId?: number | null;
  deadLetterId?: string | null;
  reason?: string;
}

export type JobHealthStatus = 'ok' | 'degraded' | 'unavailable' | 'disabled';

export interface JobHandlerContext {
  jobId: string;
  queue: JobQueueName;
  jobType: string;
  attempt: number;
  maxAttempts: number;
  idempotencyKey: string;
  venueId: string | null;
  payload: Record<string, unknown>;
  signal: AbortSignal;
}

export type JobHandlerResult =
  | void
  | boolean
  | { ok?: boolean; errorCode?: string; retryable?: boolean };

export type JobHandler = (context: JobHandlerContext) => Promise<JobHandlerResult>;

export interface JobHandlerRegistry {
  get(jobType: string): JobHandler | undefined;
}

export interface JobQueueHealthEntry {
  queueName: string;
  description: string;
  enabled: boolean;
  status: 'ok' | 'degraded' | 'paused' | 'unavailable';
  reason: string | null;
  depth: number | null;
  oldestAgeSeconds: number | null;
  newestEnqueuedAt: string | null;
  processing: number | null;
  stalledJobs: number;
  deadLetters: number;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
}

export interface QueueRunSummary {
  queue: JobQueueName;
  read: number;
  succeeded: number;
  retried: number;
  deadLettered: number;
  discarded: number;
  errors: number;
  reason: string | null;
}

export interface WorkerSummary {
  ok: boolean;
  backend: 'pgmq' | 'unavailable';
  reason: string | null;
  processed: number;
  succeeded: number;
  retried: number;
  deadLettered: number;
  discarded: number;
  errors: number;
  queues: QueueRunSummary[];
}

export interface JobQueueHealth {
  ok: boolean;
  status: JobHealthStatus;
  backend: 'pgmq' | 'unavailable';
  reason: string | null;
  checkedAt: string | null;
  queues: JobQueueHealthEntry[];
  totals: {
    depth: number;
    deadLetters: number;
    oldestAgeSeconds: number | null;
  };
}

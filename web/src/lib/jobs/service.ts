/**
 * Server-only durable job service.
 *
 * Production uses Supabase pgmq through service-role RPCs. The queue message is
 * only a pointer: authoritative job type, payload, attempts and venue tag are
 * re-read from background_jobs by start_job(), so a tampered message cannot
 * change what runs. Every function fails closed with a stable reason when the
 * schema, service role or pgmq backend is unavailable.
 */
import { structuredLog } from '@/lib/analytics/logger';
import { supabaseAdminClient } from '@/lib/supabase/admin';
import { computeRetryDelayMs, decideAttemptOutcome } from './backoff';
import {
  normalizeErrorCode,
  normalizeIdempotencyKey,
  validateJobPayload,
  validateJobType,
} from './idempotency';
import {
  DEFAULT_BATCH_SIZE,
  DEFAULT_HANDLER_TIMEOUT_MS,
  DEFAULT_MAX_ATTEMPTS,
  DEFAULT_VISIBILITY_TIMEOUT_SECONDS,
  JOB_QUEUES,
  JOB_UUID_PATTERN,
  MAX_BATCH_SIZE,
  MAX_MAX_ATTEMPTS,
  clampInteger,
  isJobOutcome,
  isJobQueueName,
  isPlainRecord,
  type CompleteJobInput,
  type CompleteJobResult,
  type EnqueueJobInput,
  type EnqueueJobResult,
  type JobFailureReason,
  type JobHandler,
  type JobHandlerContext,
  type JobHandlerRegistry,
  type JobHandlerResult,
  type JobQueueHealth,
  type JobQueueHealthEntry,
  type JobQueueName,
  type JobRecord,
  type QueueMessage,
  type QueueRunSummary,
  type ReadJobsFailureReason,
  type ReadJobsResult,
  type StartJobResult,
  type WorkerSummary,
} from './types';

export interface JobsRpcError {
  code?: string;
  message?: string;
}

export interface JobsRpcResponse {
  data: unknown;
  error: JobsRpcError | null;
}

export interface JobsRpcClient {
  rpc(fn: string, params?: Record<string, unknown>): PromiseLike<JobsRpcResponse>;
}

type RpcCallResult =
  | { ok: true; data: unknown }
  | { ok: false; reason: 'jobs_schema_missing' | 'rpc_error' };

function defaultClient(): JobsRpcClient | null {
  try {
    const supabase = supabaseAdminClient();
    return {
      rpc(fn, params) {
        return supabase.rpc(fn, params) as unknown as PromiseLike<JobsRpcResponse>;
      },
    };
  } catch {
    return null;
  }
}

function resolveClient(client: JobsRpcClient | null | undefined): JobsRpcClient | null {
  return client === undefined ? defaultClient() : client;
}

function isMissingFunction(error: JobsRpcError): boolean {
  if (error.code === 'PGRST202' || error.code === '42883') return true;
  return /could not find the function|schema cache|does not exist/i.test(error.message ?? '');
}

async function callRpc(
  client: JobsRpcClient,
  fn: string,
  params: Record<string, unknown>
): Promise<RpcCallResult> {
  try {
    const { data, error } = await client.rpc(fn, params);
    if (error) {
      return {
        ok: false,
        reason: isMissingFunction(error) ? 'jobs_schema_missing' : 'rpc_error',
      };
    }
    return { ok: true, data };
  } catch {
    return { ok: false, reason: 'rpc_error' };
  }
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && /^\d+$/.test(value)) {
    const numeric = Number(value);
    return Number.isSafeInteger(numeric) ? numeric : null;
  }
  return null;
}

function asBoolean(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null;
}

function asIsoString(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) return value;
  if (value instanceof Date) return value.toISOString();
  return null;
}

function payloadRecord(value: unknown): Record<string, unknown> {
  return isPlainRecord(value) ? value : {};
}

export interface EnqueueJobOptions {
  client?: JobsRpcClient | null;
}

export async function enqueueJob(
  input: EnqueueJobInput,
  options: EnqueueJobOptions = {}
): Promise<EnqueueJobResult> {
  if (!isJobQueueName(input.queue)) {
    return { ok: false, reason: 'invalid_queue', retryable: false };
  }

  const jobType = validateJobType(input.jobType);
  if (!jobType) return { ok: false, reason: 'invalid_job_type', retryable: false };

  const key = normalizeIdempotencyKey(input.idempotencyKey);
  if (!key.ok) return { ok: false, reason: key.reason, retryable: false };

  const payload = validateJobPayload(input.payload ?? {});
  if (!payload.ok) return { ok: false, reason: payload.reason, retryable: false };

  if (
    input.maxAttempts !== undefined &&
    (!Number.isInteger(input.maxAttempts) ||
      input.maxAttempts < 1 ||
      input.maxAttempts > MAX_MAX_ATTEMPTS)
  ) {
    return { ok: false, reason: 'invalid_max_attempts', retryable: false };
  }

  const venueId = input.venueId?.trim() || null;
  if (venueId && !JOB_UUID_PATTERN.test(venueId)) {
    return { ok: false, reason: 'invalid_venue_id', retryable: false };
  }

  const client = resolveClient(options.client);
  if (!client) return { ok: false, reason: 'not_configured', retryable: false };

  const call = await callRpc(client, 'enqueue_job', {
    p_queue_name: input.queue,
    p_job_type: jobType,
    p_idempotency_key: key.key,
    p_payload: payloadRecord(input.payload),
    p_venue_id: venueId,
    p_max_attempts: clampInteger(
      input.maxAttempts ?? DEFAULT_MAX_ATTEMPTS,
      1,
      MAX_MAX_ATTEMPTS,
      DEFAULT_MAX_ATTEMPTS
    ),
    p_delay_seconds: clampInteger(input.delaySeconds ?? 0, 0, 86_400, 0),
  });

  if (!call.ok) {
    return {
      ok: false,
      reason: call.reason === 'jobs_schema_missing' ? 'jobs_schema_missing' : 'rpc_error',
      retryable: true,
    };
  }

  const data = payloadRecord(call.data);
  const backend =
    data.backend === 'pgmq' || data.backend === 'unavailable' ? data.backend : undefined;
  const jobId = asString(data.job_id) ?? undefined;

  if (data.ok !== true) {
    const reason = asString(data.reason) ?? 'rpc_error';
    const deduplicated = asBoolean(data.deduplicated) === true;
    const mapped = mapEnqueueReason(reason);
    return {
      ok: false,
      reason: mapped,
      backend,
      retryable: mapped === 'backend_unavailable' || mapped === 'enqueue_failed' || mapped === 'rpc_error',
      deduplicated,
      jobId,
    };
  }

  if (!jobId) {
    return { ok: false, reason: 'rpc_error', retryable: true };
  }

  return {
    ok: true,
    jobId,
    messageId: asNumber(data.message_id),
    deduplicated: asBoolean(data.deduplicated) === true,
    status: asString(data.status) ?? 'queued',
    backend: 'pgmq',
  };
}

function mapEnqueueReason(reason: string): JobFailureReason {
  switch (reason) {
    case 'unknown_or_disabled_queue':
      return 'invalid_queue';
    case 'invalid_job_type':
      return 'invalid_job_type';
    case 'invalid_idempotency_key':
      return 'invalid_idempotency_key';
    case 'unsafe_payload':
      return 'unsafe_payload';
    case 'invalid_max_attempts':
      return 'invalid_max_attempts';
    case 'dead_lettered':
      return 'dead_lettered';
    case 'job_cancelled':
      return 'job_cancelled';
    case 'enqueue_failed':
      return 'enqueue_failed';
    default:
      return 'backend_unavailable';
  }
}

export interface ReadJobsOptions {
  client?: JobsRpcClient | null;
  visibilityTimeoutSeconds?: number;
  batchSize?: number;
}

export async function readJobs(
  queue: JobQueueName,
  options: ReadJobsOptions = {}
): Promise<ReadJobsResult> {
  if (!isJobQueueName(queue)) {
    return {
      ok: false,
      reason: 'unknown_or_disabled_queue',
      backend: 'unavailable',
      messages: [],
    };
  }

  const client = resolveClient(options.client);
  if (!client) {
    return { ok: false, reason: 'not_configured', backend: 'unavailable', messages: [] };
  }

  const call = await callRpc(client, 'read_jobs', {
    p_queue_name: queue,
    p_visibility_timeout_seconds: clampInteger(
      options.visibilityTimeoutSeconds ?? DEFAULT_VISIBILITY_TIMEOUT_SECONDS,
      5,
      900,
      DEFAULT_VISIBILITY_TIMEOUT_SECONDS
    ),
    p_batch_size: clampInteger(
      options.batchSize ?? DEFAULT_BATCH_SIZE,
      1,
      MAX_BATCH_SIZE,
      DEFAULT_BATCH_SIZE
    ),
  });

  if (!call.ok) {
    return {
      ok: false,
      reason: call.reason === 'jobs_schema_missing' ? 'jobs_schema_missing' : 'rpc_error',
      backend: 'unavailable',
      messages: [],
    };
  }

  const data = payloadRecord(call.data);
  if (data.ok !== true) {
    const reason = asString(data.reason) ?? 'rpc_error';
    return {
      ok: false,
      reason: mapReadReason(reason),
      backend: data.backend === 'pgmq' ? 'pgmq' : 'unavailable',
      messages: [],
    };
  }

  const rows = Array.isArray(data.messages) ? data.messages : [];
  const messages: QueueMessage[] = [];
  for (const row of rows) {
    const record = isPlainRecord(row) ? row : null;
    if (!record) continue;
    const msgId = asNumber(record.msg_id);
    const envelope = isPlainRecord(record.message) ? record.message : null;
    if (msgId === null || !envelope) continue;
    messages.push({
      msgId,
      readCount: asNumber(record.read_ct) ?? 0,
      enqueuedAt: asIsoString(record.enqueued_at),
      visibleAt: asIsoString(record.vt),
      message: envelope,
    });
  }

  return { ok: true, backend: 'pgmq', messages };
}

function mapReadReason(reason: string): ReadJobsFailureReason {
  switch (reason) {
    case 'unknown_or_disabled_queue':
      return 'unknown_or_disabled_queue';
    case 'queue_missing':
      return 'queue_missing';
    case 'queue_read_failed':
      return 'queue_read_failed';
    default:
      return 'backend_unavailable';
  }
}

export interface StartJobOptions {
  client?: JobsRpcClient | null;
}

export async function startJob(
  queue: JobQueueName,
  messageId: number,
  jobId: string,
  options: StartJobOptions = {}
): Promise<StartJobResult> {
  if (!isJobQueueName(queue)) {
    return { ok: false, reason: 'invalid_message', archive: true };
  }
  if (!JOB_UUID_PATTERN.test(jobId) || !Number.isSafeInteger(messageId) || messageId <= 0) {
    return { ok: false, reason: 'invalid_message', archive: true };
  }

  const client = resolveClient(options.client);
  if (!client) return { ok: false, reason: 'rpc_error', archive: false };

  const call = await callRpc(client, 'start_job', {
    p_queue_name: queue,
    p_message_id: messageId,
    p_job_id: jobId,
  });

  if (!call.ok) {
    return {
      ok: false,
      reason: call.reason === 'jobs_schema_missing' ? 'jobs_schema_missing' : 'rpc_error',
      archive: false,
    };
  }

  const data = payloadRecord(call.data);
  if (data.ok !== true) {
    return {
      ok: false,
      reason: mapStartReason(asString(data.reason)),
      archive: asBoolean(data.archive) === true,
      jobId: asString(data.job_id) ?? undefined,
      jobType: asString(data.job_type) ?? undefined,
      attempts: asNumber(data.attempts) ?? undefined,
      maxAttempts: asNumber(data.max_attempts) ?? undefined,
      status: asString(data.status) ?? undefined,
    };
  }

  const authoritativeJobId = asString(data.job_id);
  const jobType = asString(data.job_type);
  if (!authoritativeJobId || !jobType) {
    return { ok: false, reason: 'rpc_error', archive: false };
  }

  const job: JobRecord = {
    jobId: authoritativeJobId,
    jobType,
    venueId: asString(data.venue_id),
    idempotencyKey: asString(data.idempotency_key) ?? '',
    payload: payloadRecord(data.payload),
    attempts: asNumber(data.attempts) ?? 1,
    maxAttempts: asNumber(data.max_attempts) ?? DEFAULT_MAX_ATTEMPTS,
  };

  return { ok: true, job, backend: 'pgmq' };
}

function mapStartReason(
  reason: string | null
): Extract<StartJobResult, { ok: false }>['reason'] {
  switch (reason) {
    case 'invalid_message':
      return 'invalid_message';
    case 'orphaned_message':
      return 'orphaned_message';
    case 'job_terminal':
      return 'job_terminal';
    case 'stale_message':
      return 'stale_message';
    case 'attempts_exhausted':
      return 'attempts_exhausted';
    default:
      return 'rpc_error';
  }
}

export interface CompleteJobOptions {
  client?: JobsRpcClient | null;
}

export async function completeJob(
  input: CompleteJobInput,
  options: CompleteJobOptions = {}
): Promise<CompleteJobResult> {
  if (!isJobQueueName(input.queue) || !isJobOutcome(input.outcome)) {
    return { ok: false, outcome: input.outcome, reason: 'invalid_outcome' };
  }

  const client = resolveClient(options.client);
  if (!client) return { ok: false, outcome: input.outcome, reason: 'not_configured' };

  const call = await callRpc(client, 'complete_job', {
    p_queue_name: input.queue,
    p_message_id: input.messageId,
    p_job_id: input.jobId,
    p_outcome: input.outcome,
    p_error_code: input.errorCode ? normalizeErrorCode(input.errorCode) : null,
    p_error_summary: input.errorSummary ? input.errorSummary.slice(0, 500) : null,
    p_retry_delay_seconds: clampInteger(input.retryDelaySeconds ?? 60, 0, 86_400, 60),
  });

  if (!call.ok) {
    return { ok: false, outcome: input.outcome, reason: call.reason };
  }

  const data = payloadRecord(call.data);
  return {
    ok: data.ok === true,
    outcome: asString(data.outcome) ?? input.outcome,
    archived: asBoolean(data.archived) ?? undefined,
    jobId: asString(data.job_id) ?? undefined,
    messageId: asNumber(data.message_id),
    deadLetterId: asString(data.dead_letter_id),
    reason: asString(data.reason) ?? undefined,
  };
}

export interface ReplayDeadLetterResult {
  ok: boolean;
  jobId?: string;
  messageId?: number | null;
  reason?: string;
}

export async function replayDeadLetter(
  deadLetterId: string,
  options: EnqueueJobOptions = {}
): Promise<ReplayDeadLetterResult> {
  if (!JOB_UUID_PATTERN.test(deadLetterId)) {
    return { ok: false, reason: 'invalid_dead_letter_id' };
  }

  const client = resolveClient(options.client);
  if (!client) return { ok: false, reason: 'not_configured' };

  const call = await callRpc(client, 'replay_dead_letter', {
    p_dead_letter_id: deadLetterId,
    p_replayed_by: null,
  });

  if (!call.ok) return { ok: false, reason: call.reason };

  const data = payloadRecord(call.data);
  return {
    ok: data.ok === true,
    jobId: asString(data.job_id) ?? undefined,
    messageId: asNumber(data.message_id),
    reason: asString(data.reason) ?? undefined,
  };
}

export interface JobHealthOptions {
  client?: JobsRpcClient | null;
}

export async function getJobHealth(options: JobHealthOptions = {}): Promise<JobQueueHealth> {
  const client = resolveClient(options.client);
  if (!client) {
    return disabledHealth('not_configured');
  }

  const call = await callRpc(client, 'job_queue_health', {});
  if (!call.ok) {
    return disabledHealth(call.reason === 'jobs_schema_missing' ? 'jobs_schema_missing' : 'rpc_error');
  }

  const data = payloadRecord(call.data);
  const queues = Array.isArray(data.queues)
    ? data.queues.map(parseQueueHealthEntry).filter((entry): entry is JobQueueHealthEntry => entry !== null)
    : [];
  const totals = payloadRecord(data.totals);
  const status = data.status;
  const backend = data.backend === 'pgmq' ? 'pgmq' : 'unavailable';

  return {
    ok: data.ok === true,
    status:
      status === 'ok' || status === 'degraded' || status === 'unavailable'
        ? status
        : backend === 'pgmq'
          ? 'degraded'
          : 'unavailable',
    backend,
    reason: asString(data.reason),
    checkedAt: asIsoString(data.checked_at),
    queues,
    totals: {
      depth: asNumber(totals.depth) ?? 0,
      deadLetters: asNumber(totals.dead_letters) ?? 0,
      oldestAgeSeconds: asNumber(totals.oldest_age_seconds),
    },
  };
}

function disabledHealth(reason: string): JobQueueHealth {
  return {
    ok: false,
    status: 'disabled',
    backend: 'unavailable',
    reason,
    checkedAt: null,
    queues: [],
    totals: { depth: 0, deadLetters: 0, oldestAgeSeconds: null },
  };
}

function parseQueueHealthEntry(value: unknown): JobQueueHealthEntry | null {
  const record = isPlainRecord(value) ? value : null;
  if (!record) return null;
  const queueName = asString(record.queue_name);
  if (!queueName) return null;

  const status = record.status;
  return {
    queueName,
    description: asString(record.description) ?? queueName,
    enabled: asBoolean(record.enabled) ?? true,
    status:
      status === 'ok' || status === 'degraded' || status === 'paused' || status === 'unavailable'
        ? status
        : 'unavailable',
    reason: asString(record.reason),
    depth: asNumber(record.depth),
    oldestAgeSeconds: asNumber(record.oldest_age_seconds),
    newestEnqueuedAt: asIsoString(record.newest_enqueued_at),
    processing: asNumber(record.processing),
    stalledJobs: asNumber(record.stalled_jobs) ?? 0,
    deadLetters: asNumber(record.dead_letters) ?? 0,
    lastSuccessAt: asIsoString(record.last_success_at),
    lastFailureAt: asIsoString(record.last_failure_at),
  };
}

export class JobExecutionError extends Error {
  readonly code: string;
  readonly retryable: boolean;

  constructor(code: string, retryable = true) {
    super(normalizeErrorCode(code));
    this.name = 'JobExecutionError';
    this.code = normalizeErrorCode(code);
    this.retryable = retryable;
  }
}

export function createHandlerRegistry(
  handlers: Record<string, JobHandler> | Map<string, JobHandler>
): JobHandlerRegistry {
  const map = handlers instanceof Map ? new Map(handlers) : new Map(Object.entries(handlers));
  return {
    get(jobType) {
      return map.get(jobType);
    },
  };
}

/**
 * Only infrastructure-neutral handlers are registered by default. Domain
 * handlers are added by the owning module after its own tests; an unregistered
 * job is dead-lettered instead of pretending it ran.
 */
export function createDefaultHandlerRegistry(): JobHandlerRegistry {
  return createHandlerRegistry({
    'health.ping': async () => undefined,
  });
}

export interface RunJobsOptions {
  queues?: JobQueueName[];
  batchSize?: number;
  visibilityTimeoutSeconds?: number;
  handlerTimeoutMs?: number;
  retryBaseMs?: number;
  retryMaxMs?: number;
  client?: JobsRpcClient | null;
  registry?: JobHandlerRegistry;
  random?: () => number;
  now?: () => number;
}

function emptySummary(reason: string | null, backend: WorkerSummary['backend']): WorkerSummary {
  return {
    ok: false,
    backend,
    reason,
    processed: 0,
    succeeded: 0,
    retried: 0,
    deadLettered: 0,
    discarded: 0,
    errors: 0,
    queues: [],
  };
}

function timeoutError(): JobExecutionError {
  return new JobExecutionError('handler_timeout', true);
}

async function executeWithTimeout(
  handler: JobHandler,
  context: Omit<JobHandlerContext, 'signal'>,
  timeoutMs: number
): Promise<JobHandlerResult> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(timeoutError());
    }, timeoutMs);
  });

  try {
    return await Promise.race([handler({ ...context, signal: controller.signal }), timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function runJobs(options: RunJobsOptions = {}): Promise<WorkerSummary> {
  const client = resolveClient(options.client);
  if (!client) return emptySummary('not_configured', 'unavailable');

  const registry = options.registry ?? createDefaultHandlerRegistry();
  const now = options.now ?? Date.now;
  const random = options.random ?? Math.random;
  const handlerTimeoutMs = clampInteger(
    options.handlerTimeoutMs ?? DEFAULT_HANDLER_TIMEOUT_MS,
    1_000,
    120_000,
    DEFAULT_HANDLER_TIMEOUT_MS
  );
  const requestedQueues = options.queues?.length ? options.queues : undefined;
  const filteredQueues = requestedQueues
    ? Array.from(new Set(requestedQueues.filter(isJobQueueName)))
    : [];

  const summary = emptySummary(null, 'pgmq');
  const queueNames: JobQueueName[] =
    filteredQueues.length > 0 ? filteredQueues : [...JOB_QUEUES];

  for (const queue of queueNames) {
    const queueSummary: QueueRunSummary = {
      queue,
      read: 0,
      succeeded: 0,
      retried: 0,
      deadLettered: 0,
      discarded: 0,
      errors: 0,
      reason: null,
    };

    const read = await readJobs(queue, {
      client,
      visibilityTimeoutSeconds: options.visibilityTimeoutSeconds,
      batchSize: options.batchSize,
    });

    if (!read.ok) {
      queueSummary.errors += 1;
      queueSummary.reason = read.reason;
      summary.errors += 1;
      if (read.reason === 'backend_unavailable' || read.reason === 'jobs_schema_missing') {
        summary.backend = 'unavailable';
        summary.reason = read.reason;
      }
      summary.queues.push(queueSummary);
      continue;
    }

    queueSummary.read = read.messages.length;

    for (const message of read.messages) {
      summary.processed += 1;
      const envelopeJobId = asString(message.message.job_id);

      if (!envelopeJobId || !JOB_UUID_PATTERN.test(envelopeJobId)) {
        queueSummary.discarded += 1;
        summary.discarded += 1;
        await completeJob(
          {
            queue,
            messageId: message.msgId,
            jobId: null,
            outcome: 'discard',
            errorCode: 'invalid_message',
          },
          { client }
        );
        continue;
      }

      const started = await startJob(queue, message.msgId, envelopeJobId, { client });

      if (!started.ok) {
        if (started.reason === 'attempts_exhausted') {
          const completed = await completeJob(
            {
              queue,
              messageId: message.msgId,
              jobId: started.jobId ?? envelopeJobId,
              outcome: 'dead_letter',
              errorCode: 'max_attempts_exceeded',
              errorSummary: 'max attempts reached',
            },
            { client }
          );
          if (completed.ok) {
            queueSummary.deadLettered += 1;
            summary.deadLettered += 1;
          } else {
            queueSummary.errors += 1;
            summary.errors += 1;
          }
          continue;
        }

        if (started.archive) {
          await completeJob(
            {
              queue,
              messageId: message.msgId,
              jobId: started.jobId ?? null,
              outcome: 'discard',
              errorCode: started.reason === 'job_terminal' ? 'job_terminal' : started.reason,
            },
            { client }
          );
          queueSummary.discarded += 1;
          summary.discarded += 1;
          continue;
        }

        queueSummary.errors += 1;
        summary.errors += 1;
        queueSummary.reason = started.reason;
        continue;
      }

      const handler = registry.get(started.job.jobType);
      if (!handler) {
        const completed = await completeJob(
          {
            queue,
            messageId: message.msgId,
            jobId: started.job.jobId,
            outcome: 'dead_letter',
            errorCode: 'handler_not_registered',
            errorSummary: 'no handler registered for job type',
          },
          { client }
        );
        if (completed.ok) {
          queueSummary.deadLettered += 1;
          summary.deadLettered += 1;
        } else {
          queueSummary.errors += 1;
          summary.errors += 1;
        }
        continue;
      }

      const startedAt = now();
      try {
        const result = await executeWithTimeout(
          handler,
          {
            jobId: started.job.jobId,
            queue,
            jobType: started.job.jobType,
            attempt: started.job.attempts,
            maxAttempts: started.job.maxAttempts,
            idempotencyKey: started.job.idempotencyKey,
            venueId: started.job.venueId,
            payload: started.job.payload,
          },
          handlerTimeoutMs
        );

        if (result && typeof result === 'object' && result.ok === false) {
          throw new JobExecutionError(result.errorCode ?? 'handler_failed', result.retryable !== false);
        }
        if (result === false) {
          throw new JobExecutionError('handler_failed', true);
        }

        const completed = await completeJob(
          { queue, messageId: message.msgId, jobId: started.job.jobId, outcome: 'succeeded' },
          { client }
        );

        if (completed.ok) {
          queueSummary.succeeded += 1;
          summary.succeeded += 1;
        } else {
          queueSummary.errors += 1;
          summary.errors += 1;
        }

        structuredLog(completed.ok ? 'info' : 'warn', 'job_processed', {
          queue,
          job_type: started.job.jobType,
          outcome: 'succeeded',
          attempt: started.job.attempts,
          persisted: completed.ok,
          duration_ms: Math.max(0, now() - startedAt),
        });
      } catch (error) {
        const failure =
          error instanceof JobExecutionError
            ? error
            : new JobExecutionError('handler_error', true);
        const decision = decideAttemptOutcome({
          attempt: started.job.attempts,
          maxAttempts: started.job.maxAttempts,
          retryable: failure.retryable,
        });
        let persisted = false;

        if (decision === 'retry') {
          const delayMs = computeRetryDelayMs(
            started.job.attempts,
            { baseMs: options.retryBaseMs, maxMs: options.retryMaxMs },
            random
          );
          const completed = await completeJob(
            {
              queue,
              messageId: message.msgId,
              jobId: started.job.jobId,
              outcome: 'retry',
              errorCode: failure.code,
              errorSummary: 'handler failed; retry scheduled',
              retryDelaySeconds: Math.max(1, Math.ceil(delayMs / 1_000)),
            },
            { client }
          );

          if (completed.ok) {
            queueSummary.retried += 1;
            summary.retried += 1;
            persisted = true;
          } else {
            queueSummary.errors += 1;
            summary.errors += 1;
          }
        } else {
          const completed = await completeJob(
            {
              queue,
              messageId: message.msgId,
              jobId: started.job.jobId,
              outcome: 'dead_letter',
              errorCode: failure.code,
              errorSummary:
                started.job.attempts >= started.job.maxAttempts
                  ? 'max attempts reached'
                  : 'non-retryable handler failure',
            },
            { client }
          );

          if (completed.ok) {
            queueSummary.deadLettered += 1;
            summary.deadLettered += 1;
            persisted = true;
          } else {
            queueSummary.errors += 1;
            summary.errors += 1;
          }
        }

        structuredLog('warn', 'job_processed', {
          queue,
          job_type: started.job.jobType,
          outcome: decision,
          attempt: started.job.attempts,
          error_code: failure.code,
          persisted,
          duration_ms: Math.max(0, now() - startedAt),
        });
      }
    }

    summary.queues.push(queueSummary);
  }

  summary.ok = summary.errors === 0 && summary.backend === 'pgmq';
  return summary;
}

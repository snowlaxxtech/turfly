import { describe, expect, it } from 'vitest';
import {
  JobExecutionError,
  createHandlerRegistry,
  enqueueJob,
  getJobHealth,
  runJobs,
  startJob,
  type JobsRpcClient,
} from './service';

const JOB_ID = '11111111-1111-4111-8111-111111111111';

interface RpcCall {
  fn: string;
  params: Record<string, unknown> | undefined;
}

function fakeClient(
  handler: (fn: string, params: Record<string, unknown> | undefined) => unknown,
  calls: RpcCall[] = []
): JobsRpcClient {
  return {
    rpc(fn, params) {
      calls.push({ fn, params });
      return Promise.resolve({ data: handler(fn, params), error: null });
    },
  };
}

const VALID_INPUT = {
  queue: 'turfly_notifications' as const,
  jobType: 'notification.email',
  idempotencyKey: 'booking:confirm:12345678',
  payload: { booking_id: JOB_ID },
  venueId: JOB_ID,
};

describe('enqueueJob', () => {
  it('sends a validated job and reports a deduplicated result', async () => {
    const calls: RpcCall[] = [];
    const client = fakeClient(
      () => ({
        ok: true,
        deduplicated: true,
        job_id: JOB_ID,
        message_id: 42,
        status: 'queued',
        backend: 'pgmq',
      }),
      calls
    );

    const result = await enqueueJob(VALID_INPUT, { client });

    expect(result).toEqual({
      ok: true,
      jobId: JOB_ID,
      messageId: 42,
      deduplicated: true,
      status: 'queued',
      backend: 'pgmq',
    });
    expect(calls).toHaveLength(1);
    expect(calls[0].fn).toBe('enqueue_job');
    expect(calls[0].params).toMatchObject({
      p_queue_name: 'turfly_notifications',
      p_job_type: 'notification.email',
      p_idempotency_key: 'booking:confirm:12345678',
      p_venue_id: JOB_ID,
    });
  });

  it('does not call the database for an unsafe payload', async () => {
    const calls: RpcCall[] = [];
    const client = fakeClient(() => {
      throw new Error('must not be called');
    }, calls);

    const result = await enqueueJob(
      { ...VALID_INPUT, payload: { email: 'person@example.com' } },
      { client }
    );

    expect(result).toEqual({ ok: false, reason: 'unsafe_payload', retryable: false });
    expect(calls).toHaveLength(0);
  });

  it('fails closed when the service role is not configured', async () => {
    const result = await enqueueJob(VALID_INPUT, { client: null });
    expect(result).toEqual({ ok: false, reason: 'not_configured', retryable: false });
  });

  it('reports backend unavailability instead of pretending the job was queued', async () => {
    const client = fakeClient(() => ({
      ok: false,
      reason: 'extension "pgmq" is not available',
      backend: 'unavailable',
    }));

    const result = await enqueueJob(VALID_INPUT, { client });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('backend_unavailable');
      expect(result.backend).toBe('unavailable');
      expect(result.retryable).toBe(true);
    }
  });
});

describe('startJob', () => {
  it('returns authoritative job metadata from the ledger, not the queue message', async () => {
    const client = fakeClient((fn) => {
      expect(fn).toBe('start_job');
      return {
        ok: true,
        job_id: JOB_ID,
        job_type: 'notification.email',
        venue_id: JOB_ID,
        idempotency_key: 'booking:confirm:12345678',
        payload: { booking_id: JOB_ID },
        attempts: 2,
        max_attempts: 5,
        backend: 'pgmq',
      };
    });

    const result = await startJob('turfly_notifications', 10, JOB_ID, { client });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.job.jobType).toBe('notification.email');
      expect(result.job.attempts).toBe(2);
      expect(result.job.maxAttempts).toBe(5);
      expect(result.job.payload).toEqual({ booking_id: JOB_ID });
    }
  });
});

describe('runJobs', () => {
  it('dead-letters a retryable failure that has reached the maximum attempt', async () => {
    const calls: RpcCall[] = [];
    const client = fakeClient((fn) => {
      if (fn === 'read_jobs') {
        return {
          ok: true,
          backend: 'pgmq',
          messages: [
            {
              msg_id: 10,
              read_ct: 1,
              enqueued_at: '2026-03-16T00:00:00.000Z',
              vt: '2026-03-16T00:02:00.000Z',
              message: { job_id: JOB_ID },
            },
          ],
        };
      }
      if (fn === 'start_job') {
        return {
          ok: true,
          backend: 'pgmq',
          job_id: JOB_ID,
          job_type: 'always_fails',
          venue_id: null,
          idempotency_key: 'booking:confirm:12345678',
          payload: { booking_id: JOB_ID },
          attempts: 5,
          max_attempts: 5,
        };
      }
      if (fn === 'complete_job') {
        return { ok: true, outcome: 'dead_letter', job_id: JOB_ID, backend: 'pgmq' };
      }
      throw new Error(`unexpected rpc ${fn}`);
    }, calls);

    const registry = createHandlerRegistry({
      always_fails: async () => {
        throw new JobExecutionError('provider_down', true);
      },
    });

    const summary = await runJobs({
      queues: ['turfly_notifications'],
      client,
      registry,
      random: () => 0.5,
    });

    expect(summary.processed).toBe(1);
    expect(summary.deadLettered).toBe(1);
    expect(summary.retried).toBe(0);
    expect(summary.errors).toBe(0);

    const complete = calls.find((call) => call.fn === 'complete_job');
    expect(complete?.params).toMatchObject({
      p_outcome: 'dead_letter',
      p_job_id: JOB_ID,
      p_error_code: 'provider_down',
    });
  });

  it('schedules a retry with backoff while attempts remain', async () => {
    const calls: RpcCall[] = [];
    const client = fakeClient((fn) => {
      if (fn === 'read_jobs') {
        return {
          ok: true,
          backend: 'pgmq',
          messages: [{ msg_id: 11, read_ct: 0, enqueued_at: null, vt: null, message: { job_id: JOB_ID } }],
        };
      }
      if (fn === 'start_job') {
        return {
          ok: true,
          backend: 'pgmq',
          job_id: JOB_ID,
          job_type: 'always_fails',
          venue_id: null,
          idempotency_key: 'booking:confirm:12345678',
          payload: { booking_id: JOB_ID },
          attempts: 1,
          max_attempts: 5,
        };
      }
      if (fn === 'complete_job') {
        return { ok: true, outcome: 'retry', job_id: JOB_ID, backend: 'pgmq' };
      }
      throw new Error(`unexpected rpc ${fn}`);
    }, calls);

    const summary = await runJobs({
      queues: ['turfly_notifications'],
      client,
      registry: createHandlerRegistry({
        always_fails: async () => {
          throw new JobExecutionError('provider_down', true);
        },
      }),
      retryBaseMs: 2_000,
      random: () => 0.5,
    });

    expect(summary.retried).toBe(1);
    expect(summary.deadLettered).toBe(0);

    const complete = calls.find((call) => call.fn === 'complete_job');
    expect(complete?.params).toMatchObject({
      p_outcome: 'retry',
      p_error_code: 'provider_down',
      p_retry_delay_seconds: 2,
    });
  });
});

describe('getJobHealth', () => {
  it('is disabled with a reason when no client can be configured', async () => {
    const health = await getJobHealth({ client: null });
    expect(health.status).toBe('disabled');
    expect(health.reason).toBe('not_configured');
    expect(health.backend).toBe('unavailable');
    expect(health.queues).toEqual([]);
  });

  it('parses queue health without exposing payloads', async () => {
    const client = fakeClient(() => ({
      ok: true,
      status: 'degraded',
      backend: 'pgmq',
      reason: null,
      checked_at: '2026-03-16T00:00:00.000Z',
      queues: [
        {
          queue_name: 'turfly_notifications',
          description: 'notifications',
          enabled: true,
          status: 'degraded',
          reason: 'oldest_job_age_exceeded',
          depth: 3,
          oldest_age_seconds: 1_200,
          stalled_jobs: 0,
          dead_letters: 1,
        },
      ],
      totals: { depth: 3, dead_letters: 1, oldest_age_seconds: 1_200 },
    }));

    const health = await getJobHealth({ client });
    expect(health.status).toBe('degraded');
    expect(health.backend).toBe('pgmq');
    expect(health.queues[0]).toMatchObject({
      queueName: 'turfly_notifications',
      status: 'degraded',
      reason: 'oldest_job_age_exceeded',
      depth: 3,
      deadLetters: 1,
    });
  });
});

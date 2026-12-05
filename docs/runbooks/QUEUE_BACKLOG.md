# Queue backlog

## Symptoms

- pgmq queue depth grows.
- Oldest job age exceeds the threshold.
- Notifications, emails or payment events arrive late.
- Dead letter count rises.
- Worker logs show timeouts or repeated errors.

## Likely causes

- Worker not scheduled or crashed.
- Provider outage or slow response.
- Bad job payload causing repeated failure.
- Database lock or slow query.
- Visibility timeout too short, causing duplicate processing.
- Traffic spike.
- Missing pgmq extension or permission.

## Investigate

1. Check `job_backend_state` and queue health.
2. Check depth, oldest age, processing count and dead letters per queue.
3. Check the worker invocation logs and last success time.
4. Check provider status for email, SMS or payments.
5. Check one failed job's stable error code. Do not dump payloads with PII.
6. Check database locks and latency.
7. Check whether jobs are retrying in a loop.
8. Check whether the queue is enabled.

## Safe recovery

1. If the worker is not running, restart the schedule or protected worker route.
2. If a provider is down, pause that job type and keep booking truth intact. Resume after recovery.
3. If a job is poison, move it to dead letter and fix the handler before replay.
4. If the database is slow, follow `DATABASE_OUTAGE.md`.
5. If duplicates are caused by a short visibility timeout, increase it and make handlers idempotent.
6. Replay dead letters only after the cause is fixed and with an audit reason.

## Verify

- Queue depth returns to baseline.
- Oldest job age is under the threshold.
- A test notification is delivered.
- A payment event is applied once.
- Dead letters are zero or explicitly reviewed.
- No duplicate business effect occurred.

## Escalate

- Platform owner.
- Provider support if an external service is failing.
- Database owner if locks are involved.
- Finance owner if payment jobs are affected.

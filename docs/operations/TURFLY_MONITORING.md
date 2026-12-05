# Turfly monitoring and incident operations

Date: 2026-11-03
Status: target operating model. The current repository has health, readiness, request IDs, structured analytics logs and uncommitted Sentry and OpenTelemetry instrumentation. No Sentry DSN, OTLP endpoint, uptime monitor, alert routing or incident centre is configured.

## 1. Three layers

| Layer | Question | Primary tools |
|---|---|---|
| Application | What failed, where, for which request? | Sentry, structured logs, tracing |
| Infrastructure and service | Is the platform reachable and fast? | Uptime monitor, readiness probe, Vercel and Supabase metrics |
| Business events | Are bookings, payments and notifications actually flowing? | Postgres checks, queue health, reconciliation, dashboards |

An error dashboard alone is not enough. A booking endpoint can return 200 while no booking is confirmed. A queue can be empty because producers failed. Business checks are mandatory.

## 2. Current state

Implemented:

- `GET /api/health` liveness.
- `GET /api/ready` Supabase dependency check.
- `X-Request-Id` propagation.
- Structured analytics logger with redaction.
- Web Vitals reporting.
- First-party analytics intake.
- Platform overview with real data.

Present in the uncommitted tree, not verified:

- `instrumentation.ts` with server and edge Sentry initialization.
- Client error capture and global error boundary.
- Sentry config parsing, PII-safe data collection and scrubbing.
- OpenTelemetry configuration, tracing helpers and correlation context.
- `withSentryConfig` with optional source map upload.
- Job health and worker routes.

Not implemented or not configured:

- Sentry DSN, organisation, project and build auth token.
- OTLP endpoint and headers.
- Release tagging and source map upload evidence.
- External uptime monitor.
- Alert delivery to the owner.
- Incident table and console.
- Queue depth and job-age console view beyond the raw health route.
- Provider health checks for email, SMS and payments.

Until credentials exist, errors are not sent to Sentry and traces are not exported. The code paths must not be described as live monitoring.

## 3. Sentry

### 3.1 Scope

Capture:

- Frontend exceptions.
- Server component and server action exceptions.
- API route errors.
- Webhook verification and processing failures.
- Performance traces for booking, availability, payment and webhook paths.
- Release SHA and environment.

### 3.2 Safe context

Allowed tags:

- `request_id`
- `venue_id`
- `booking_id`
- `payment_id`
- `job_id`
- `provider`
- `release`

Never send:

- Passwords, OTPs, session tokens or API keys.
- Payment secrets, card data or UPI credentials.
- Full customer name, phone or email.
- KYC documents or bank details.
- Raw webhook bodies with personal data.

### 3.3 Configuration

1. Create a Sentry organisation and one project per environment.
2. Set `SENTRY_DSN` on the server and `NEXT_PUBLIC_SENTRY_DSN` for the browser when enabled.
3. Set `SENTRY_ORG`, `SENTRY_PROJECT` and `SENTRY_AUTH_TOKEN` only in the build environment for source map upload.
4. Upload source maps privately. Do not ship public maps.
5. Set the release to the deployment SHA.
6. Scrub request bodies, cookies and authorization headers in `beforeSend`.
7. Ignore health and readiness routes.
8. Tag errors with the same `request_id` returned to the user.

Credentials required. Until configured, the application must not pretend that errors are being captured.

## 4. OpenTelemetry

### 4.1 Scope

Use traces and metrics for:

- Request latency by route.
- Database RPC timing.
- Provider latency.
- Queue enqueue, read, process and retry.
- Error propagation across server actions and workers.
- Booking and payment critical paths.

Do not instrument every function. Instrument boundaries.

### 4.2 Export

- Use a managed OTLP backend. The owner has approved this. Do not run a self-hosted collector.
- Set `OTEL_EXPORTER_OTLP_ENDPOINT` and the required headers or token.
- Use resource attributes for service name, environment and release.
- Sample deliberately. Start with a low rate for public traffic and full sampling for errors.
- Never attach PII or secrets as span attributes.

Credentials and vendor choice are owner actions.

## 5. Uptime monitoring

Use an external provider so an outage in Turfly does not hide itself.

| Check | URL | Interval | Alert |
|---|---|---|---|
| Marketplace | `/` | 1 minute | 2 consecutive failures |
| Health | `/api/health` | 1 minute | 2 consecutive failures |
| Readiness | `/api/ready` | 5 minutes | 2 consecutive failures |
| Platform console | `/platform-admin` | 5 minutes | 2 consecutive failures, expect auth redirect |
| Sample venue | sample host | 5 minutes | 2 consecutive failures after demo exists |
| Booking API | a safe availability endpoint | 5 minutes | 2 consecutive failures |
| Webhook | a signed test event in staging | hourly or daily | any verification failure |

Never point a monitor at a mutating endpoint that creates real bookings or payments. Use a safe read or a staging fixture.

## 6. Structured logs

Use one JSON object per line. Example:

```json
{
  "timestamp": "2026-11-03T10:00:00.000Z",
  "level": "error",
  "service": "turfly-web",
  "event": "payment_webhook_processing_failed",
  "request_id": "req_example",
  "venue_id": "venue_example",
  "booking_id": "booking_example",
  "payment_id": "payment_example",
  "provider": "cashfree",
  "error_code": "SIGNATURE_INVALID",
  "release": "sha_example"
}
```

Rules:

- Generate real IDs at runtime.
- Never log raw request or response bodies.
- Never log OTPs, tokens, cookies, authorization headers or provider secrets.
- Log IDs, stable error codes and timings.
- Correlate the user-facing error reference with the request ID.

## 7. Alerts

Thresholds are starting values and must be configurable.

| Condition | Severity | Route |
|---|---|---|
| Booking endpoint unavailable | Critical | Page owner, open incident |
| Payment webhook processing failure | Critical | Page owner |
| Payment amount mismatch | Critical | Page owner and finance |
| Double booking detected | Critical | Page owner |
| Database unavailable | Critical | Page owner |
| Cross-tenant access attempt | Critical | Page owner and security |
| Authentication outage | High | Alert owner |
| OTP provider outage | High | Alert owner |
| Email delivery failure spike | High | Alert owner |
| Notification queue stuck | High | Alert owner |
| Venue subdomain unavailable | High | Alert owner |
| High API latency | High | Alert owner |
| Background jobs failing repeatedly | High | Alert owner |
| Realtime degradation | Medium | Daily digest |
| Subscription billing failure spike | Medium | Alert owner |
| Cache invalidation failure | High | Alert owner |
| Backup failure | Critical | Page owner |

Routing:

- Critical: phone or WhatsApp call plus email.
- High: email plus push.
- Medium: daily digest.
- Delivery of alerts uses the approved email and SMS providers. Until they are configured, alerts cannot reach the owner. That is a blocker, not a monitoring success.

## 8. Business event checks

Run every few minutes or on a schedule:

| Check | Healthy signal | Alert |
|---|---|---|
| Bookings created | within the normal daily pattern | zero for an unexpected window |
| Holds expiring | inventory is released | stale holds growing |
| Payments pending | within the expected window | any payment pending beyond 30 minutes |
| Webhook lag | under 30 seconds p95 | over 2 minutes |
| Notification queue | draining | oldest job over threshold |
| Dead letters | zero or reviewed | any new dead letter |
| Subscription lifecycle | daily run succeeds | run missing or failed |
| Settlement import | expected cadence | missing file |
| Cross-tenant denials | baseline | sudden spike |

Business checks read aggregate counts only. They never expose PII.

## 9. Incident centre

Target route: Platform Admin, System Health, Incidents.

Fields:

- Incident ID.
- Severity.
- Affected service.
- Affected venue or venues.
- First detected and last occurrence.
- Error rate.
- Related request and trace IDs.
- Deployment release.
- Suggested runbook.
- Current status.
- Resolution notes.

Statuses: `OPEN`, `ACKNOWLEDGED`, `INVESTIGATING`, `RESOLVED`, `REOPENED`.

Rules:

- Do not auto-resolve on a brief quiet period.
- A resolved incident requires a note and, for critical incidents, a follow-up action.
- Incident creation is automatic from a critical alert or manually by an operator.
- Every status change is audited.

## 10. Runbooks

See `docs/runbooks/`:

- `DATABASE_OUTAGE.md`
- `BOOKING_FAILURE.md`
- `DOUBLE_BOOKING.md`
- `PAYMENT_WEBHOOK_FAILURE.md`
- `PAYMENT_MISMATCH.md`
- `PAYMENT_RECONCILIATION.md`
- `OTP_PROVIDER_FAILURE.md`
- `EMAIL_DELIVERY_FAILURE.md`
- `REALTIME_OUTAGE.md`
- `SUBDOMAIN_FAILURE.md`
- `QUEUE_BACKLOG.md`
- `CACHE_INVALIDATION_FAILURE.md`
- `DEPLOYMENT_ROLLBACK.md`
- `BACKUP_RESTORE.md`

Each runbook has symptoms, likely causes, investigation, safe recovery, verification and escalation.

## 11. Dashboards

### Platform overview

- Venues: total, active, pending, suspended.
- Owners and players.
- Bookings today and this month.
- Completion and cancellation rate.
- Payment success and failure.
- Refunds.
- Subscription MRR and status.
- Open incidents.
- Failed jobs and queue depth.
- Readiness and provider state.

### Booking health

- Holds created and expired.
- Booking conflicts.
- Time to confirm.
- Manual bookings.
- No-shows.
- QR check-ins.

### Payment health

- Attempts, successes, failures.
- Pending over 30 minutes.
- Webhook lag and signature failures.
- Refund state.
- Settlement differences.
- Merchant status counts.

Every chart answers an operational question. No decorative charts. Empty states state what is missing.

## 12. Cost and retention

- Sentry: set a monthly event quota and sampling. Review noisy errors.
- OTLP: set sampling and retention at the vendor. Do not export PII.
- Logs: short retention for application logs, longer for audit records.
- Metrics: roll up after the operational window.
- Uptime: keep checks cheap and targeted.

## 13. Activation checklist

1. Create Sentry projects and set DSN and build token.
2. Create the OTLP backend and set endpoint and headers.
3. Add `instrumentation.ts` and provider configuration.
4. Create the uptime monitor account and alert contacts.
5. Add alert rules and test one delivery.
6. Apply the incident migration.
7. Add the System Health and Incidents routes.
8. Add queue health checks.
9. Run a failure drill: disable a dependency in staging and confirm detection, alert and runbook.
10. Record the drill result and the date.

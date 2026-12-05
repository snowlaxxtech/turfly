# Turfly target architecture

Date: 2026-11-03
Status: target design. The current implementation is described in `docs/audit/TURFLY_EXISTING_IMPLEMENTATION_AUDIT.md`. This document does not claim that any target component is deployed.

## 1. Purpose

Define one shared, multi-tenant platform that can serve 200 or more venues without per-venue deployments, while preserving the working booking engine, owner workspace and design language.

The target adds:

- A real platform control plane with roles, incidents, flags, support access and operations health.
- Provider-independent email, SMS and payments with honest `NOT_CONFIGURED` states.
- Durable background jobs and notification delivery.
- Tenant-aware caching and private realtime booking updates.
- Hosted observability, alerting and restore procedures.
- A database-backed demo tenant and scoped reset.

## 2. Principles

1. Postgres is the source of truth for identity, inventory, bookings, prices, payments and audit.
2. Every tenant relationship uses immutable `venue_id`. A slug is a routing label, not a foreign key.
3. Every server action, route handler and RPC revalidates session, tenant scope, role and permission. RLS is defence in depth.
4. Public data is read through safe projections. Guest PII never enters a public view, public API, cache key or broadcast payload.
5. Payment success is never inferred from a browser redirect, screenshot or client claim.
6. Cached availability is a hint. The booking transaction performs the final check.
7. External providers fail closed with a machine-readable reason. No simulated production success.
8. Managed services are preferred over self-hosted infrastructure unless the owner approves otherwise.
9. Observability carries correlation IDs, not secrets or personal data.
10. All schema changes are additive, forward-only and reviewed before a production window.

## 3. System context

```text
Browser and installed PWA
        |
        v
Vercel edge and Next.js 15 App Router (Root Directory web)
  - host resolution and reserved hosts
  - session refresh
  - public pages, owner workspace, platform console
  - API v1 and webhooks
        |
        +--> Supabase Postgres (schema, RLS, RPCs, pgmq)
        +--> Supabase Auth
        +--> Supabase Storage
        +--> Supabase Realtime
        +--> Upstash Redis (limits, idempotency, tenant cache)
        +--> Resend then Brevo (product email)
        +--> MSG91 (SMS OTP)
        +--> Cashfree and merchant UPI boundary (payments)
        +--> Sentry (errors and traces)
        +--> Managed OTLP backend (traces, metrics, logs)
        +--> External uptime monitor
        v
Scheduled worker invocation (Vercel cron or protected route)
  - reads pgmq jobs
  - calls email, SMS, payment and reconciliation handlers
  - writes results to Postgres
```

## 4. Domain and host model

| Host | Purpose | Current status |
|---|---|---|
| `turfly.live` | Marketplace and landing | Owner reported project domains fixed on 2026-11-03. Verify DNS and TLS externally |
| `www.turfly.live` | Redirect to canonical | Owner reported fixed. Verify redirect |
| `platform.turfly.live` | Platform console | Owner reported fixed. Console currently lives at `/platform-admin`. Verify protection and MFA |
| `manage.turfly.live` | Future central owner portal | Future item, not built |
| `{slug}.turfly.live` | Venue public website | Code exists. Wildcard attached per owner report. Verify a test venue host and certificate |
| `{slug}.turfly.live/admin` | Venue owner dashboard rewrite | Code exists. Verify on a test venue host |
| `turfly-sample.turfly.live` | Internal demo tenant | Host attached per owner report. Demo tenant not built |
| Verified custom domain | Venue public website | Code exists. DNS and TLS verification remains manual |

All public and authenticated hosts resolve to the same deployment. There is no per-venue build or database.

The recorded Vercel aliases in `docs/PROGRESS.md` are `turfly-web-two.vercel.app` and `turfly-lake.vercel.app`. They are deployment aliases, not the intended customer domains.

## 5. Tenant resolution pipeline

1. Read only the `Host` header. Ignore `X-Forwarded-Host`.
2. Reject missing, malformed, too long, userinfo, path, comma, control character and punycode hosts.
3. Normalize the hostname and strip a trailing dot.
4. Compare against the configured root domain.
5. Reject every reserved system label before any tenant lookup.
6. Extract exactly one label below the root domain.
7. Resolve a verified custom domain through a parameterized database function when the host is not a subdomain.
8. Resolve the venue by slug to an immutable `venue_id`.
9. Load only public configuration for public routes.
10. Require authentication, membership and permission for owner routes.
11. Block new bookings for suspended, archived, unentitled or unapproved venues.
12. Preserve owner access to historical bookings and financial records.
13. Return a neutral 404 or unavailable page. Never reveal whether a hidden venue exists.

The reserved list must be one configurable source used by host routing, slug validation, onboarding and tests. It must include at minimum:

`www`, `platform`, `admin`, `manage`, `api`, `support`, `status`, `mail`, `app`, `assets`, `static`, `docs`, `dev`, `staging`, `test`, `demo`, `auth`, `login`, `signup`, `account`, `owner`, `dashboard`, `cdn`, `localhost`.

## 6. Application layers

| Layer | Responsibility | Rule |
|---|---|---|
| Edge and middleware | Host validation, tenant rewrite, security headers, request ID, session refresh, admin MFA gate | No database business logic beyond the verified custom-domain lookup |
| Server components | Public and authenticated reads through safe projections | No service-role client |
| Server actions and route handlers | Validation, authorization, mutation orchestration | Revalidate claims on every call |
| Domain services | Pricing, availability, payments, jobs, notifications, permissions | No provider-specific code outside adapters |
| Postgres | Inventory, holds, constraints, RPC contracts, RLS, audit | Authoritative |
| Worker | Outbox and pgmq consumers, retries, dead letters, provider calls | Idempotent and service-role only |
| External providers | Email, SMS, payments, observability | Fail closed and observable |

## 7. Data flows

### 7.1 Booking

1. Player selects a court, date and slot.
2. Server validates publication, entitlement, operating hours and future time.
3. Server creates an atomic hold with an expiry and a price snapshot.
4. Player supplies identity and verifies mobile when the flow requires it.
5. Server confirms from the hold. Pay-at-venue confirms immediately. Online payment creates a pending payment.
6. A signed webhook confirms only after capture. Amount and currency must match.
7. Booking, notification, outbox and audit write in the same transaction where possible.
8. Worker publishes a minimal realtime event and sends notifications.
9. Database remains authoritative. A reconnect or poll re-reads it.

### 7.2 Payment

1. Server computes the amount from the booking and plan.
2. Server creates a payment intent with an idempotency key.
3. Provider adapter creates the order under the venue merchant context.
4. Client completes checkout. No success is shown until the webhook is verified.
5. Webhook verifies signature over the raw body, stores the provider event, deduplicates and applies the result.
6. Refund is a separate state machine and provider action.
7. Settlement is a separate imported record. Payment success is not settlement.

### 7.3 Notification

1. Business transaction writes the user-visible notification and a job request.
2. Job producer writes the `background_jobs` ledger row and a pgmq message in one transaction.
3. Worker reads the message, re-reads the ledger and calls the provider adapter.
4. Success, retry or dead letter is recorded with a safe error code.
5. Provider delivery status is recorded. No delivery is claimed without evidence.

### 7.4 Platform operations

1. Sentry, OTLP, uptime and queue health feed the incident view.
2. Incidents carry service, severity, affected venue, first and last seen, error rate, release and request or trace IDs.
3. A platform operator follows a runbook, retries a safe job or webhook, and records resolution.
4. Support access is a timed, audited, read-only session with a visible banner.

## 8. Security boundaries

| Boundary | Control |
|---|---|
| Browser to server | HTTPS, secure cookies, origin checks, CSRF-resistant mutations, CSP once enforced |
| Server to Supabase | Anon key for user context, service role only in server modules, no secret in `NEXT_PUBLIC_*` |
| Tenant to tenant | `venue_id` checks, RLS, permission-aware RPCs, safe projections |
| Player to guest data | Opaque lookup token, hashed at rest, no PII in public responses |
| Admin to platform | Explicit role, permission, MFA AAL2, audit, optional support session |
| Payment to merchant | Resolve venue merchant account, require active and verified, reject global fallback |
| Webhook to database | Raw body signature, provider event ID, amount and currency check, service role |
| Worker to provider | Allowlisted job payload, no PII, provider timeout, stable error codes |
| Cache | Key includes venue scope, private data never cached, tags invalidated on write |
| Realtime | Private channel, server-authorized subscription, minimal payload |
| Observability | Scrub secrets, OTPs, tokens, card data, KYC and unnecessary PII |

## 9. Managed infrastructure decisions

The owner has approved the following managed services. Approval does not mean credentials exist.

| Service | Approved use | Not allowed |
|---|---|---|
| Upstash Redis | Distributed rate limits, idempotency keys, tenant-aware short-lived cache | Source of truth, permanent booking or payment records, unbounded personal data |
| Supabase pgmq | Durable background jobs and retries | Per-venue queues, self-hosted queue server |
| Sentry | Frontend, backend and server action errors, performance traces, release context | Session replay on private or payment screens, secrets or PII |
| OpenTelemetry to managed OTLP | Traces, metrics and correlated logs | Self-hosted collector unless separately approved |
| Supabase | Postgres, Auth, Storage, Realtime, pgmq | Per-tenant projects |
| Vercel | One Next.js deployment, domains, cron | One project per venue |

Every integration must fail safely when credentials are absent. A missing credential produces `NOT_CONFIGURED`, not a simulated success.

## 10. Caching and realtime summary

- Public venue profile, branding, sports, amenities, policies, gallery metadata and website config may be cached with tags such as `venue:{venue_id}:profile`.
- Availability may be cached for seconds. It is never proof of availability.
- Customer, staff, payment, booking, admin, auth and private analytics data must not enter a shared cache.
- Realtime uses private tenant channels, for example `venue:{venue_id}:bookings`, with authenticated subscriptions.
- The database is authoritative. Realtime and cache are delivery and latency tools.

Detailed design: `docs/architecture/TURFLY_REALTIME_AND_CACHING.md`.

## 11. External dependencies

| Dependency | Used for | Failure behaviour | Owner action |
|---|---|---|---|
| Supabase | Database, auth, storage, realtime, pgmq | App cannot serve tenant data; readiness fails | Plan, project, backups |
| Vercel | Hosting and cron | App unavailable | Project and domains |
| Upstash Redis | Limits, idempotency, cache | Bounded local fallback for non-critical cache; security limits fail closed or degrade with alert | Account and credentials |
| Resend | Primary product email | Failover to Brevo, then explicit not sent | Account, domain DNS |
| Brevo | Secondary product email | Explicit not sent | Account, DNS |
| Supabase SMTP provider | Auth email | Auth email not delivered | SMTP configuration |
| MSG91 | SMS OTP | OTP unavailable, explicit error, no fake code | Account and DLT |
| Cashfree | Online payments and merchant onboarding | Online payments disabled | Partner approval and keys |
| Merchant UPI provider | Direct UPI confirmation | Manual verification only | Bank or PSP agreement |
| Sentry | Errors and traces | App continues; observability blind spot | Project and DSN |
| OTLP backend | Traces and metrics | App continues; telemetry dropped | Vendor and credentials |
| Uptime monitor | External availability | App continues; owner may not be alerted | Provider and contacts |

## 12. Deployment requirements

### 12.1 Vercel

- Project Root Directory: `web`. This is fixed and recorded as verified by a production build and live health checks. An incorrect root previously caused GitHub-triggered build failures.
- Install command: `npm ci` in `web`.
- Build command: `npm run build` in `web`.
- Node 22 or the current supported LTS.
- One production deployment for all hosts. No per-venue projects.
- Cron or protected worker invocation for hold expiry, subscription lifecycle, pgmq consumers, reconciliation and health checks.
- Preview deployments must not receive production service keys or provider webhooks.

### 12.2 Project domains and SSO protection

The owner reported on 2026-11-03 that the Vercel project domain setup and SSO protection were corrected. Record and verify the following:

| Control | Required state | Verification |
|---|---|---|
| Root Directory | `web` | Build log shows `web` and a successful deploy |
| Production aliases | Only the intended production project serves `turfly.live` | Open apex, `www`, `platform` and one venue host |
| Preview aliases | Team-only | Open a preview URL in a signed-out browser; SSO or protection must block it |
| Public production hosts | No SSO gate | Open marketplace and a public venue host signed out |
| Platform console | SSO or application auth plus MFA | AAL2 required; unauthenticated requests redirect |
| Wildcard domain | `*.turfly.live` attached with a valid certificate | Open a test venue host |
| Sample host | `turfly-sample.turfly.live` attached | Open sample host after demo tenant exists |
| DNS | Apex, `www`, `platform`, wildcard and custom domains | `dig` or host lookup plus certificate check |
| Webhook endpoints | Reachable without SSO or browser auth | Provider test event reaches the route |

SSO protection is an operational control, not an application feature. It must never block public venue pages, payment webhooks or uptime probes. It should protect preview deployments and any internal-only host.

### 12.3 Environment

- Validate configuration at startup or first provider use.
- Missing required auth or Supabase configuration fails readiness with a clear reason.
- Missing optional provider configuration returns `NOT_CONFIGURED`.
- Never expose service role, payment, SMS, email or observability secrets to the browser.
- See `docs/ENV.md`.

### 12.4 Database

- Apply migrations in order. The latest applied migration is recorded in `docs/DATABASE.md`.
- The pgmq migration must be reviewed and applied before any worker depends on it.
- Enable `pgmq` only when the Supabase plan and extension availability are confirmed. Fail closed if unavailable.
- Schedule hold expiry every minute and subscription lifecycle daily.
- Confirm backup and PITR settings before production traffic.

### 12.5 Worker

- A protected route or cron invocation reads pgmq jobs in small batches.
- The worker uses a server-only secret and a service-role database connection.
- It re-reads job metadata from `background_jobs`, never trusts the queue message for job type or payload.
- It applies retry, backoff, maximum attempts and dead letter rules.
- It exposes queue depth, oldest job age and failure counts to the platform health view.

## 13. Scale and capacity

- One Next.js deployment, one Supabase project, one Redis database and one worker pool.
- Tenant isolation is a query and RLS concern, not a deployment concern.
- Booking writes are short transactions with row or advisory locks scoped to a court.
- Public reads are cached and paginated. Admin reads are paginated and indexed.
- Analytics use precomputed summaries only when a real query pattern justifies them.
- Queue consumers are horizontally safe because jobs are claimed with visibility timeouts and idempotency keys.

## 14. Current to target mapping

| Capability | Current | Target | Gap owner |
|---|---|---|---|
| Platform console | Basic admin pages | Full operations console with incidents, flags, support, demo | Platform |
| Verification | Email boundary and uncommitted OTP core | Durable OTP, MSG91, delivery logs | Platform and verification |
| Payments | Disabled provider boundary; Cashfree and UPI QR code in uncommitted tree | Approved Cashfree and merchant UPI with reconciliation | Payments |
| Jobs | pgmq schema, job service and worker route in uncommitted tree | Applied queues, scheduled worker, retries and dead letters | Platform |
| Realtime | Notification `postgres_changes` | Private booking broadcast plus polling fallback | Realtime |
| Cache | Path revalidation, short HTTP cache, tenant cache helper in uncommitted tree | Tagged tenant cache and verified Redis limits | Performance |
| Observability | Health, logs and Sentry/OTel wiring in uncommitted tree | Configured Sentry, OTLP, uptime and incidents | Operations |
| Demo | Static preview | Database tenant with real onboarding and reset | Platform |
| PWA | Global manifest | Per-venue manifest and scoped cache | Frontend |

## 15. Architecture decisions

See `docs/DECISIONS.md`. The target relies on these decisions:

- One shared application and one database.
- Immutable `venue_id` tenancy.
- Postgres booking invariants.
- Managed Upstash, pgmq, Sentry and OTLP.
- No pooled customer funds.
- Provider adapters with capability flags.
- Honest `NOT_CONFIGURED` states.

## 16. Non-goals

- Per-venue codebases or deployments.
- A self-hosted Redis, queue, collector or payment orchestrator without separate approval.
- Marketplace commission or pooled customer funds.
- Fake reviews, metrics, OTP success or payment success.
- A generic CMS that replaces the venue website contract.
- Native mobile apps in this phase.

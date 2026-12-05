# Turfly Observability

Target operating model: `docs/operations/TURFLY_MONITORING.md`. That document covers hosted Sentry, managed OTLP, uptime, alert routing and the incident centre. This file records the current foundation.

Status: foundation. This document defines the health/readiness endpoints, the
first-party event intake, structured logging rules, external setup and alert
thresholds. Items marked **credentials required** cannot work until the named
account, key or DNS change exists.

Related: `docs/ANALYTICS_SPEC.md` (event catalogue and PII rules),
`Turfly_Growth_and_Analytics_Master_Plan.md` section 9,
`Turfly_Security_Blueprint.md` sections 6.5, 9.4 and 13.

## 1. Endpoint contracts

All endpoints return `Cache-Control: no-store`, `X-Content-Type-Options:
nosniff`, and `X-Request-Id` (incoming `x-request-id` when it matches
`[A-Za-z0-9][A-Za-z0-9._:-]{7,127}`, otherwise a generated ID). None expose environment
values, dependency URLs, credentials, stack traces or provider response bodies.

### `GET /api/health` (liveness)

Always `200` while the process can serve a request. No dependency checks.

```json
{
  "status": "ok",
  "service": "turfly-web",
  "timestamp": "2026-11-01T00:00:00.000Z"
}
```

Use for uptime monitors and platform liveness probes. Do not use it to decide
whether bookings can work.

### `GET /api/ready` (readiness)

Checks Supabase REST reachability with a **1500 ms** timeout:

- `HEAD {NEXT_PUBLIC_SUPABASE_URL}/rest/v1/`
- Sends the public anon/publishable key as `apikey` and bearer token.
- Refuses redirects (`redirect: 'error'`) so a bad URL cannot follow to another
  origin; never uses the service-role key.
- `200` when the dependency returns `2xx`/`3xx`.
- `503` when configuration is missing, the key is unauthorized, the request
  times out, the network fails, or the dependency returns `4xx`/`5xx`.

```json
{
  "status": "ready",
  "service": "turfly-web",
  "timestamp": "2026-11-01T00:00:00.000Z",
  "checks": {
    "supabase": { "status": "ok", "latency_ms": 42, "reason": "ok" }
  }
}
```

Failure shape (HTTP `503`):

```json
{
  "status": "not_ready",
  "service": "turfly-web",
  "timestamp": "2026-11-01T00:00:00.000Z",
  "checks": {
    "supabase": { "status": "fail", "latency_ms": 1500, "reason": "timeout" }
  }
}
```

Reason codes: `ok`, `not_configured`, `invalid_configuration`, `timeout`,
`network_error`, `unauthorized`, `dependency_error`, `unexpected_response`.

### `POST /api/events` (first-party analytics intake)

- `Content-Type: application/json` required; `415` otherwise.
- Maximum 8 KiB; `413` above the limit.
- Strict Zod validation against the allow-list in `docs/ANALYTICS_SPEC.md`.
- PII-shaped keys/values are rejected before any provider call or log write.
- Rate limit: 120 per 60 seconds per client key via the existing `rateLimit`
  helper. `429` includes `Retry-After`.
- Consent `denied` is accepted with `204` but not forwarded.
- Provider failure never fails the caller: the event is validated, then either
  forwarded or dropped with a structured warning. The source of truth for
  business facts remains Postgres, so a later outbox replay is safe.
- Success: `204 No Content`.
- Errors: `{ "data": null, "error": { "code": "...", "request_id": "..." } }`.

`GET /api/events` returns `405` with `Allow: POST`.

The endpoint is intentionally public and unauthenticated for first-party client
beacons. Treat its data as observational only: never use it for authorisation,
billing, inventory or reconciliation. A distributed rate limiter and bot
protection are still required before high-traffic launch.

## 2. Structured logging

`web/src/lib/analytics/logger.ts` emits one JSON object per line:

```json
{
  "timestamp": "2026-11-01T00:00:00.000Z",
  "level": "info",
  "service": "turfly-web",
  "event": "analytics_event_accepted",
  "request_id": "req_8f5c...",
  "analytics_event": "booking_confirmed",
  "route": "/t/:slug",
  "property_keys": ["method", "amount_paise"],
  "provider": "noop",
  "provider_ok": true
}
```

Rules:

- Never log request bodies, response bodies, OTPs, passwords, tokens, cookies,
  API keys, service-role keys, full payment data or provider payloads.
- Never log full phone numbers, emails or names. The logger redacts keys that
  look personal/credential-like and values that look like emails, phones, JWTs
  or known secret prefixes.
- Log IDs only. `tenant_id`/`venue_id` are acceptable correlation IDs; person
  identifiers are not.
- Request ID propagation: the endpoint accepts `x-request-id` when it matches
  the safe pattern and always returns it. Middleware may set it (middleware is
  owned elsewhere); this change does not modify middleware. When it is present,
  these endpoints and logs correlate automatically.
- A future Sentry event should use the same request ID as the user-facing error
  reference. This foundation does not install Sentry.
- Rejected events log only `reason` and `request_id`, never the payload.
- Analytics events are **not** audit records. Security-sensitive actions
  (sign-in, role changes, refunds, payout changes, exports, publish/unpublish)
  continue to use append-only `audit_logs` via server-side RPCs/service role.
  `/api/events` must never be used to authorise, confirm or reconcile money.

## 3. External setup

### 3.1 PostHog (optional product analytics) - **credentials required**

The adapter is provider-agnostic and uses the PostHog HTTP batch endpoint, so
no npm package is required. Without configuration it is a no-op.

Set on the server only:

| Variable | Purpose |
|---|---|
| `ANALYTICS_PROVIDER=posthog` | Enables the adapter. Any other value is a no-op. |
| `POSTHOG_API_KEY` | Project write key. Server-only; do not expose as `NEXT_PUBLIC_*`. |
| `POSTHOG_HOST` | Optional. Default `https://us.i.posthog.com`; use the EU host if the project is in the EU. |

Then in PostHog:

1. Create a project and copy the project API key. **Credentials required.**
2. Disable autocapture/session replay for authenticated and payment surfaces.
   If replay is ever enabled, mask all inputs and disable it on admin, finance,
   payment, OTP and customer-detail screens. This foundation does not enable
   replay.
3. Confirm the project is configured for no person profiles for server events:
   the adapter sends `$process_person_profile: false` and
   `$geoip_disable: true`.
4. Review retention and sign a DPA. **Credentials and legal review required.**
5. Verify events arrive with `event` names from `docs/ANALYTICS_SPEC.md` and
   `distinct_id` derived from `venue_id`/`tenant_id`/opaque `session_id`, never
   from PII.

If the variable is absent, `/api/events` still validates and returns `204`; the
provider result is `noop`.

### 3.2 Sentry (error tracking) - **credentials required**

Not installed by this change. Installing it requires package/config edits and a
root layout/instrumentation change owned by other agents. When enabled:

1. Create a Sentry project per environment. **Credentials required:** DSN,
   organisation, project and a build auth token for source-map upload.
2. Keep source maps private (upload, do not ship public maps).
3. Scrub PII and secrets in `beforeSend`; never send request bodies, cookies,
   authorization headers, OTPs or payment payloads.
4. Tag events with release SHA and the `x-request-id` value. Use the same ID as
   the user-facing error reference.
5. Ignore `/api/health` and `/api/ready` to avoid noise.
6. Alert on new error types in booking/payment paths and on 5xx rate, not on
   every occurrence.

### 3.3 Google Search Console and Bing - **credentials required for API export**

1. Verify the root domain as a **Domain property** with a DNS TXT record. This
   covers all venue subdomains. **DNS access required.**
2. Submit the sitemap index. Each venue host serves its own `/sitemap.xml` with
   only published, canonical pages.
3. Add Bing Webmaster Tools and import from Search Console; submit the sitemap.
4. Optional nightly Search Console API export requires a service account and
   GSC access. **Credentials required.** Aggregate by host; never expose
   per-customer data.
5. Review index coverage, queries, CTR, manual actions and Core Web Vitals
   weekly. Alert on sudden indexed-page drops or manual actions.

### 3.4 Uptime and synthetic checks - **account/credentials required**

- Monitor `GET /api/health` every 1-5 minutes.
- Monitor `GET /api/ready` every 5 minutes. Alert after **2 consecutive**
  failures.
- Add a synthetic public venue check every 5 minutes and a test-tenant
  create/cancel booking every hour when a test tenant exists.
- Keep the status page off-platform so it survives an app outage.

### 3.5 Optional web analytics

Plausible, Umami, Cloudflare Web Analytics or Vercel Speed Insights are not
implemented by this change. If added, keep them cookie-light, avoid PII, and do
not enable session replay on admin, finance, payment, OTP or customer-detail
screens. **Provider credentials required.**

## 4. Alert thresholds

Starting thresholds from the growth plan and security blueprint. Tune with real
traffic, but do not remove the owner/route.

| Signal | Target | Alert when | Severity |
|---|---|---|---|
| Public venue uptime | >= 99.9% monthly | 2 failed checks in a row | SEV2 |
| `/api/ready` | reachable | 2 consecutive failures | SEV2 |
| 5xx error rate | < 0.5% | > 2% for 5 min | SEV2 |
| Booking creation success (excluding user errors) | >= 99.5% | < 99% over 15 min | SEV2 |
| p95 booking/availability latency | < 500 ms | > 1 s for 10 min | SEV3 |
| Webhook processing delay | < 30 s p95 | > 2 min | SEV2 |
| Payment stuck in `pending` | 0 | any > 30 min | SEV1 |
| Payment webhook signature failures | baseline | any spike | SEV1 |
| Payment amount/currency mismatch or duplicate webhook anomaly | 0 | any | SEV1 |
| Subscription entitlement mismatch | 0 | any change not backed by a verified billing event | SEV1 |
| Subscription downgrade/grace state | server-enforced | data deletion or entitlement bypass observed | SEV1 |
| Notification created -> in-app delivered | < 5 s p95 | > 30 s | SEV3 |
| Email delivery success | >= 98% | < 95% | SEV3 |
| DB CPU / connections | < 70% | > 85% | SEV2 |
| Core Web Vitals (mobile p75) | LCP < 2.5 s, INP < 200 ms, CLS < 0.1 | worsens > 20% | SEV3 |
| Analytics event rejection rate | baseline | > 5% over 15 min | SEV3 |
| PostHog provider error/timeout | 0 | > 5% over 15 min | SEV3 |
| Analytics event volume | baseline | drops > 50% vs same hour last week | SEV3 |
| OTP send cost / failed OTP spike | baseline | sudden spike | SEV2 |
| Cross-tenant access denials | baseline | spike | SEV1 |

Severity routing (from the growth plan):

- **SEV1** payments down or data exposure: phone/WhatsApp on-call immediately.
- **SEV2** bookings degraded or readiness down: push + email.
- **SEV3** quality/analytics regression: daily digest.

## 5. Runbooks

### `/api/ready` returns 503

1. Check the Supabase status page and project health.
2. Confirm `NEXT_PUBLIC_SUPABASE_URL` and the anon/publishable key exist in the
   deployment environment; never paste them into tickets or chat.
3. If the probe reports `unauthorized`, rotate/refresh the public key and
   redeploy. If it reports `timeout` or `network_error`, check DNS/egress and
   the Supabase region.
4. Do not loosen the probe to `200` while the dependency is down.

### Analytics rejection spike

1. Check for a recent deploy that changed event names or properties.
2. Compare the rejection reason in structured logs (`reason`) with
   `docs/ANALYTICS_SPEC.md`.
3. Fix the call site or add the documented event; never weaken PII checks to
   make an event pass.
4. If the rejection is `rate_limited`, check for a retry loop or bot; the
   in-memory limiter is per-instance and should be replaced with a distributed
   limiter before multi-instance traffic.

### PostHog outage or credential failure

1. Ingestion still returns `204`; the event is lost for the provider but not
   for business truth in Postgres.
2. Confirm `ANALYTICS_PROVIDER`, `POSTHOG_API_KEY` and `POSTHOG_HOST`; rotate a
   leaked key immediately.
3. Replay business-critical facts from the Postgres outbox/booking records when
   the provider recovers. Do not add client retry storms.
4. Check `provider_error_code` in structured logs; never log the response body.

### Suspected analytics PII

1. Treat as a privacy incident: stop the offending event source, preserve logs
   (they contain no rejected payloads), and identify the call site.
2. Delete affected analytics identifiers/events at the provider per the DPA and
   `docs/ANALYTICS_SPEC.md` retention rules.
3. Add a regression test to `events.test.ts`; do not just patch the caller.

## 6. Credentials and environment checklist

| Capability | Required configuration | State |
|---|---|---|
| Liveness | none | Works |
| Readiness | `NEXT_PUBLIC_SUPABASE_URL` + anon/publishable key | 503 until configured |
| Event validation | none | Works |
| PostHog forwarding | `ANALYTICS_PROVIDER=posthog`, `POSTHOG_API_KEY`, optional `POSTHOG_HOST` | **Credentials required**; no-op otherwise |
| Web Vitals opt-out | `NEXT_PUBLIC_ANALYTICS_ENABLED=false` | Optional; enabled by default on public routes |
| Sentry | DSN + build auth token + project/org | **Credentials required**; not installed here |
| Search Console API export | service account + GSC access | **Credentials required** |
| Uptime monitor | provider account | **Credentials required** |
| Status page | off-platform provider | **Credentials required** |

`NEXT_PUBLIC_ANALYTICS_ENABLED` is a public opt-out flag only. `POSTHOG_API_KEY`,
`POSTHOG_HOST`, `SENTRY_AUTH_TOKEN`, Supabase service-role keys and payment
secrets must never be exposed to the browser.

## 7. What this foundation does not do

- No middleware change (request-ID propagation from middleware is owned by the
  middleware owner).
- No Sentry/PostHog npm dependency; the PostHog adapter uses HTTP.
- No database event table, outbox consumer or warehouse pipeline.
- No call-site instrumentation; feature owners wire their own events.
- No session replay, heatmaps, autocapture or DOM snapshots.
- No dashboards, owner-facing insights UI or scheduled reports.

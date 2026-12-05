# Turfly Security Audit - 2026-11-03

Status: audit only. No application source, migration, package file, env file or other doc was edited. Only this report and new test files were added. Nothing was committed.

Scope: `web/` production app, `supabase/migrations/`, storage policies, CI security config, and the uncommitted concurrent work in the working tree (pgmq, Redis, Sentry/OpenTelemetry, Cashfree/UPI QR, job worker, verification helpers).

## Working-tree caveat

`git status` at audit time showed tracked modifications plus new untracked migrations and modules, including:

- `supabase/migrations/20260316000000_pgmq_jobs.sql`
- `supabase/migrations/20260317000000_cashfree_upi_payments.sql`
- `web/src/lib/{jobs,redis,verification,observability}/`
- `web/src/app/api/{jobs,payments}/`
- `web/instrumentation.ts`, `web/instrumentation-client.ts`, `web/sentry.{server,edge}.config.ts`
- `web/src/lib/payments/{adapter.ts,upi-qr.ts,manual-verification.ts}`
- `web/src/app/api/webhooks/[provider]/route.ts`, `web/next.config.mjs`, `web/src/lib/ratelimit.ts`

The audit covers this working tree, not only the last commit. Findings against untracked code are still real defects if that code is merged.

## Verdict

| Severity | Count | Summary |
|---|---:|---|
| P0 | 1 conditional | Live checkout can use global platform provider credentials instead of venue-scoped merchant accounts. This becomes P0 when `PAYMENT_MODE=live` and provider keys are set. |
| P1 | 5 | Admin AAL2 is not enforced at the database/RPC boundary; suspended owners retain tenant PII/write access; rate limiting is not an effective control; Cashfree webhook HMAC uses the client secret; payment/refund state transitions can report false paid/refunded states. |
| P2 | 15 | Booking user-id trust, host allow-list gap, column-level exposure, upload/storage bypass, service-role env access compiled into a client chunk, observability scrub gaps, dependency risk, job payload/pgmq privilege gaps, dormant verification code, client-write policy gaps, a blanket capability read policy, and defense-in-depth gaps. |

The strongest positive result: all 60 public tables have RLS enabled, the anon table boundary is mostly closed, webhook routes verify a raw-body HMAC before the service-role RPC, the Razorpay HMAC is timing-safe, and no literal service-role key was found in the built static chunks. The key-name access path in a client chunk is still a P2 structural risk.

## Verification commands and results

Run from the repository root unless stated.

```powershell
git status --short
# tracked modifications plus untracked pgmq/cashfree/observability/jobs/payment files

# Static table/RLS comparison over all migrations
# CREATE TABLE count: 60; ALTER TABLE ... ENABLE ROW LEVEL SECURITY count: 60
# Tables without RLS: none

npm run typecheck
# passed

npm run lint
# passed: no ESLint warnings or errors

npx vitest run src/lib/observability/scrub.test.ts src/lib/observability/config.test.ts `
  src/lib/payments/adapter.test.ts src/lib/payments/cashfree-webhook.test.ts `
  src/lib/payments/manual-verification.test.ts src/lib/payments/upi-qr.test.ts `
  src/lib/jobs/auth.test.ts src/lib/jobs/service.test.ts `
  src/lib/redis/cache.test.ts src/lib/redis/client.test.ts `
  src/lib/redis/idempotency.test.ts src/lib/redis/ratelimit.test.ts `
  src/lib/verification/verification.test.ts
# 13 files, 123 tests passed

npx playwright test e2e/security.spec.ts --project=chromium
# 6 passed (security headers, analytics PII rejection, booking input validation,
# worker fail-closed, webhook fail-closed, readiness secret disclosure)

npm run build
# FAILED: "Invariant: no direct app page entry found for /account/bookings/[id]"
# (an earlier run failed on /_not-found; the working tree changed during the audit)
# This blocks a production-build verification of the current working tree.

npm audit --omit=dev --audit-level=critical
# 7 vulnerabilities (6 moderate, 1 high)
# high: postcss <=8.5.22 via next@15.5.28
# moderate: glob/minimatch via @sentry/nextjs/@sentry/bundler-plugins
# CI only fails on critical: .github/workflows/security.yml:37

# Secret scan of built static chunks (260 files)
# Found SUPABASE_SERVICE_ROLE_KEY name in
# web/.next/static/chunks/1038-3e37478013bea695.js
# No sb_secret_ literal, service-role JWT, or private key was found.
```

Not available locally:

- `gitleaks` is not installed; only the GitHub Action is configured.
- `supabase` CLI and `psql` are not installed.
- `SUPABASE_DB_URL` is not set in the shell and `127.0.0.1:54321` is closed.
- pgTAP tests were therefore not executed. No remote production database was used because the shell did not expose a verified non-production URL.

## P0 findings

### P0-1 - Live checkout uses global provider credentials, not venue-scoped merchant accounts

Severity: P0 when `PAYMENT_MODE=live` and provider credentials are configured; P1 otherwise because the code path is present but fails closed without keys.

Evidence:

- `web/src/lib/payments/adapter.ts:879-938` builds Razorpay, Cashfree and UPI QR adapters from global env values (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `CASHFREE_CLIENT_ID`, `CASHFREE_CLIENT_SECRET`, `UPI_QR_VPA`, `UPI_QR_PAYEE_NAME`).
- `web/src/lib/payments/adapter.ts:28` declares `PaymentOrderRequest.merchantAccountId`, but no adapter reads it. `RazorpayProvider.createOrder` (`:367`), `CashfreeProvider.createOrder` (`:583`) and `UpiQrProvider.createOrder` (`:839`) never use a venue merchant account.
- `web/src/app/api/bookings/route.ts:97-117` and `web/src/app/api/v1/bookings/route.ts:49-67` call `provider.createOrder({ bookingId, amountPaise, currency, userId, customerEmail })` with no merchant account, then call `create_payment_order` with only the global provider name and order id.
- `supabase/migrations/20260317000000_cashfree_upi_payments.sql:13-21` adds nullable `payments.merchant_account_id`; `create_payment_order` (`:369-422`) does not populate it for Razorpay, Cashfree or the global UPI QR path. Only `create_upi_qr_payment` (`:220-226`) sets it.
- `AGENTS.md` invariant 6 says online payments stay disabled until venue-scoped merchant onboarding and refunds exist. The previous adapter deliberately returned `UnconfiguredProvider` for live Razorpay (`docs/audit` history); this working tree changes that behavior.

Impact: a venue without an active, verified merchant account can be offered online checkout. Customer money would be collected into the platform's global provider account, with no venue attribution, settlement split, or venue-scoped refund path. This is a financial and compliance defect, not only a UI bug.

Recommendation: keep live adapters disabled until per-venue account resolution exists. Resolve `venue_payment_accounts` server-side by `venue_id`, require `kyc_status='verified'` and `account_status='active'`, pass and persist `merchant_account_id`, and verify it again inside `create_payment_order`. Add tests proving a venue without an active account cannot create an online order.

## P1 findings

### P1-1 - Admin AAL2 is enforced in Next.js middleware only, not at the database/RPC boundary

Evidence:

- No migration references `aal`, `assurance`, or `mfa` (searched all `supabase/migrations/*.sql`).
- `public.is_platform_admin()` checks only `platform_roles` (`supabase/migrations/20260101000000_production_hardening.sql:203-210`).
- Admin RPCs are granted to `authenticated` and check only `is_platform_admin()`: `admin_set_venue_status`, `admin_set_subscription`, `admin_set_booking_status`, `admin_upsert_plan`, `admin_set_support_status` (`supabase/migrations/20260201000000_platform_entitlements.sql:1462-1466`), `run_subscription_lifecycle`, `admin_update_platform_settings`, `admin_verify_venue_domain` (`supabase/migrations/20260301000000_operations_completion.sql:629-631`).
- AAL2 is checked in middleware for `/platform-admin` and `/admin` (`web/src/middleware.ts:256-265`) and in `admin-actions.ts:8-16`, but Supabase PostgREST is a public API. A stolen AAL1 access token can call the RPC directly with the public anon key.

Impact: an attacker with a password-only admin session (no TOTP step-up) can approve or suspend venues, change subscriptions, change booking status, change platform settings, verify custom domains, or run lifecycle jobs.

Recommendation: add a database `assert_aal2()` that reads `auth.jwt() ->> 'aal'` and require it in every admin RPC, or revoke admin RPC execute from `authenticated` and route them through a server action that verifies AAL2 with the service role. Add a pgTAP test that an `aal: aal1` platform admin JWT is rejected.

### P1-2 - Suspended owner accounts retain tenant PII and several write paths

Evidence:

- `owner_account_active()` correctly returns false for a suspended account (`supabase/migrations/20260315000000_permission_enforcement.sql:16-27`) and is used by `has_venue_membership` (`:128-150`) and `_venue_permission_for` (`:34-91`).
- `has_venue_role()` does not check `owner_account_active` (`supabase/migrations/20260304000000_owner_experience.sql:578-588`). It is used by:
  - `review_actor_allowed` and `review_requests_member_read` (`supabase/migrations/20260308000000_review_requests.sql:86-94`, `:295-298`). `review_eligible_players` returns normalized customer phone numbers (`:99-162`).
  - `venue_permissions_manage` and `venue_permissions_guard` (`supabase/migrations/20260314000000_owner_operations.sql:42-51`, `:118-185`), and `set_staff_permission` (`:193-300`) does not call `owner_account_active`.
  - `accept_staff_invitation` (`supabase/migrations/20260201000000_platform_entitlements.sql:1380-1398`) has no owner-active check; the invitation trigger branch (`members_guard_role_changes`, `:297-369`) accepts a pending invitation without checking the inviter's account state.
  - Venue/court/expense/payment-account/coupon/partner/branding/review-settings policies: `supabase/migrations/20260309000000_security_launch_fixes.sql:132-174`; `20260304000000_owner_experience.sql:296-302`, `:590-603`; `20260306000000_onboarding_fields.sql:33-35`; `20260308000000_review_requests.sql:289-304`; `20260314000000_owner_operations.sql:35-51`, `:1258-1260`.
- `decide_cash_handover` checks `has_venue_role` without `owner_account_active` (`20260314000000_owner_operations.sql:1258-1260`).

Impact: a suspended owner can still read recent customer names and phone numbers through review eligibility, read stored review requests, change staff permissions, invite staff, edit coupons/promotions/branding/review settings, and decide cash handovers. Suspension is not a reliable revocation boundary.

Recommendation: make `has_venue_role()` owner-active aware, or replace every policy/RPC use with a helper that checks `owner_account_active(auth.uid())` and the venue owner's state. Add pgTAP negatives for review PII, staff permission changes and invitation acceptance while suspended.

### P1-3 - Rate limiting is not an effective security control for booking inventory

Evidence:

- `web/src/lib/ratelimit.ts:199-209` is a synchronous process-local fixed-window map. `rateLimitAsync` (`:147-192`) uses Upstash when configured but is not called by any route (searched `web/src`; only tests/definition references).
- Every booking/payment route uses the sync `rateLimit`: `web/src/app/api/bookings/route.ts:25`, `web/src/app/api/v1/bookings/route.ts:20`, `web/src/app/api/v1/booking-holds/route.ts:16`, `web/src/app/api/payments/upi-qr/route.ts:20`, `web/src/app/api/payments/manual-verify/route.ts:20`.
- `clientIp` trusts `cf-connecting-ip`, then `x-real-ip`, then `x-forwarded-for` (`web/src/lib/ratelimit.ts:253-260`). On a deployment where those headers are not overwritten by the edge, a caller can choose its own bucket.
- The inventory RPCs are directly callable with the public anon key: `create_booking_hold` and `confirm_booking_from_hold` are granted to `anon, authenticated` (`supabase/migrations/20260201000000_platform_entitlements.sql:1472-1473`; `20260301000000_operations_completion.sql:632`). There is no database rate limit or CAPTCHA requirement.

Impact: on serverless or multi-instance hosting, the per-instance map is bypassed by distributing requests. Spoofable IP headers and direct RPC calls bypass the Next.js route limits entirely. An attacker can hold or confirm many future slots, including confirmed pay-at-venue bookings with no payment, causing inventory denial of service and customer-account spam.

Recommendation: use the distributed `rateLimitAsync` with a trusted edge IP source for all security-sensitive routes, fail closed for security-sensitive limits when Redis is configured but unavailable, and add a database-side limit or proof-of-work/CAPTCHA for anonymous hold/confirm RPCs. Do not treat route-level limits as protection for directly granted anon RPCs.

### P1-4 - Cashfree webhook HMAC uses the client secret; `CASHFREE_WEBHOOK_SECRET` is unused

Evidence:

- `CashfreeProvider` marks itself configured with `clientId`, `clientSecret` and `apiBase` only (`web/src/lib/payments/adapter.ts:545-553`). `webhookSecret` is accepted by the config type but is never read.
- Webhook verification computes `hmacBase64(this.cfg.clientSecret, timestamp + rawBody)` (`web/src/lib/payments/adapter.ts:726`), not `webhookSecret`.
- The test helper builds signatures with the client secret and constructs the provider without a webhook secret (`web/src/lib/payments/cashfree-webhook.test.ts:7-22`, `:88`). The test therefore encodes the defect.

Impact: legitimate Cashfree webhooks signed with the configured webhook secret will fail unless the client secret and webhook secret are identical, so online payments will not confirm. The intended secret separation is broken; a leak of the client secret also allows webhook forgery.

Recommendation: require `webhookSecret` in `configured`, use it for the HMAC, and update tests to sign with the webhook secret and to prove the client secret is rejected.

### P1-5 - Payment and refund state transitions can report false paid/refunded states

Evidence:

- `apply_payment_event` marks the whole booking `payment_status='refunded'` for any `refunded` outcome (`supabase/migrations/20260202000000_payment_ops.sql:126-130`), even though Razorpay/Cashfree refund events are for partial amounts. The adapters set `amountPaise = null` for refund events (`web/src/lib/payments/adapter.ts:513-517`, `:762-767`), so the database cannot compare a partial refund amount to the original payment total; there is no refund amount/remainder state.
- A late `captured` event after the customer cancelled a `pending_payment` booking updates the payment to captured but only confirms the booking if it is still `pending_payment` (`20260202000000_payment_ops.sql:116-125`). The captured payment remains on a cancelled booking with no automatic refund.
- `cancel_own_booking` sets `payment_status='refunded'` and inserts an `initiated` refund row for any non-pay-at-venue paid booking, without calling a provider refund (`supabase/migrations/20260201000000_platform_entitlements.sql:913-933`). `owner_set_booking_status` does the same for venue cancellations (`supabase/migrations/20260314000000_owner_operations.sql:1433-1441`).
- `verify_upi_payment_manually` marks a UPI QR payment `captured`, `verification_status='verified'`, and the booking `paid` from a staff-entered 6-64 character reference, with no signed provider event (`supabase/migrations/20260317000000_cashfree_upi_payments.sql:311-330`). It is permission-gated but is a manual attestation path, not webhook confirmation.

Impact: staff/customer screens can show money as refunded when no provider refund was executed. Partial refunds are represented as full refunds. Late captures are not reconciled. A staff member with collection permission can fabricate an online UPI capture, although this is closer to the existing cash-attestation model than a remote exploit.

Recommendation: separate manual collection from online capture, require provider status/refund API confirmation or an explicit reconciliation workflow, store refund amount and remaining balance per refund, handle late captures with an automatic refund task, and add integration tests for partial refunds and cancel-then-capture races.

## P2 findings

### P2-1 - `confirm_booking_from_hold` trusts a client-supplied `p_user_id` and does not enforce hold ownership

Evidence: the only check is `IF p_user_id IS NOT NULL AND v_hold.created_by IS NOT NULL AND v_hold.created_by <> p_user_id` (`supabase/migrations/20260301000000_operations_completion.sql:565-567`). Anonymous holds have `created_by = NULL`, so an anonymous caller can confirm a hold and set `p_user_id` to another user's UUID. `bookings_select` then exposes the booking to that user (`supabase/migrations/20260315000000_permission_enforcement.sql:200-207`). The function is granted to `anon, authenticated` (`20260301000000_operations_completion.sql:632`).

Impact: an attacker who knows a victim UUID and a hold id can inject a fake booking into the victim's account; any caller can confirm any hold by passing `p_user_id = NULL`. The impact is integrity/spam rather than data read.

Recommendation: require `p_user_id IS NULL OR p_user_id = auth.uid()`, and require `v_hold.created_by IS NULL OR v_hold.created_by = auth.uid()`. Prefer deriving the user id from `auth.uid()` inside the RPC and removing the parameter.

### P2-2 - Unknown Host headers are accepted after custom-domain lookup fails

Evidence: `middleware.ts:313-345` attempts `resolve_venue_domain` for any syntactically valid host with a dot, but if no verified domain is found it falls through to `passThrough()` (`:391`). `parseHostHeader` validates syntax only (`web/src/lib/security/host.ts:100-192`), and `isCustomDomainCandidate` accepts any dotted hostname (`:245-252`). There is no final allow-list rejection.

Impact: the app can be served on an arbitrary attacker-controlled hostname that points at the deployment. This enables brand phishing, canonical/OpenGraph poisoning, and host-header-dependent redirect/cookie confusion. It is not a direct cross-tenant data read because the database still enforces tenant membership.

Recommendation: after tenant/custom-domain resolution, reject any host that is not the configured app host, a reserved subdomain, or a verified custom domain. Return 400/404 before rendering.

### P2-3 - Direct public reads expose internal columns on closure and branding tables

Evidence:

- `GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon` (`supabase/migrations/20260101000000_production_hardening.sql:196`) plus `closures_select` (`:270-271`) lets anon select `venue_closures.*`, including `created_by` and `reason`, for published venues. The safer `availability_blocks` view explicitly revokes `created_by` and grants only safe columns (`20260315000000_permission_enforcement.sql:453-456`), so the direct table is a bypass.
- `venue_branding_versions` is granted to anon (`20260304000000_owner_experience.sql:294`) and the policy returns published rows (`:300-302`), including `created_by` and the full config. Config is intended public, but `created_by` is an internal user UUID.
- `special_hours` has a public SELECT policy (`20260201000000_platform_entitlements.sql:1214-1218`), exposing `note`.

Impact: internal staff/owner UUIDs and internal notes are visible to anonymous users for published venues. This is low-sensitivity but violates the least-privilege projection used elsewhere.

Recommendation: revoke broad anon SELECT on `venue_closures` and `venue_branding_versions`, then grant only public columns; or route public reads through security-invoker views. Do the same for `special_hours.note` if it is internal.

### P2-4 - Storage policy and upload route allow any venue member to bypass upload validation

Evidence:

- `web/src/app/api/owner/uploads/route.ts:33-39` checks only `venue_members` existence, not `has_venue_permission('manage_website'/'manage_resources')` or `owner_account_active`. Any staff/bookings-only member can upload.
- The route reads `request.formData()` before enforcing the 8 MB limit (`:22`, `:45-50`), so the limit is applied after buffering.
- The bucket is created without `file_size_limit` or `allowed_mime_types` (`supabase/migrations/20260102000000_storage_policies.sql:5-7`). The Storage INSERT policy checks membership only (`:28-32`), so a member can call the Supabase Storage API directly with any MIME type/size, bypassing `validateUpload` (which is otherwise strong: `web/src/lib/security/upload.ts:128-163`).

Impact: authenticated tenant members can store arbitrary files in a public bucket, including SVG/HTML or oversized content, outside the server-side validation path. This is a stored-content/phishing risk on the storage origin, not an app-origin script execution path.

Recommendation: set bucket `file_size_limit` and `allowed_mime_types`; require `manage_website`/`manage_resources` and active owner in the route and Storage policy; stream/limit the body before `formData()`.

### P2-5 - Service-role env access is compiled into a client chunk

Evidence: `web/src/components/owner/NotificationBell.tsx:25` imports `supabaseBrowser`; `web/src/lib/supabase/browser.ts:2` imports `getEnv`; `web/src/lib/env-init.ts:6` calls `parseEnv`; `web/src/lib/env.ts:7,21` defines and reads `SUPABASE_SERVICE_ROLE_KEY`. The generated chunk `web/.next/static/chunks/1038-3e37478013bea695.js` contains `SUPABASE_SERVICE_ROLE_KEY:K.env.SUPABASE_SERVICE_ROLE_KEY||void 0`.

The same scan found no `sb_secret_` literal, service-role JWT, or private key in the 260 static chunks. The local `.env` has an empty service-role value, and `git ls-files web/.env*` returns only `web/.env.example`. So no literal secret was found in this build, but the access path is in the browser module graph.

Impact: a future build-time inlining change, a `process.env` polyfill, or a different bundler mode could expose the service-role key. The invariant "service-role key never reaches client bundles" is not structurally enforced.

Recommendation: split public env parsing from server env, add `import 'server-only'` to `web/src/lib/env.ts`, `web/src/lib/supabase/admin.ts`, `web/src/lib/cache.ts`, `web/src/lib/redis/*`, `web/src/lib/jobs/*`, and never import `getEnv` from a client component. Add a build assertion that static chunks contain no `SUPABASE_SERVICE_ROLE_KEY` reference.

### P2-6 - Observability scrub has gaps and accepts HTTP exporters

Evidence: `web/src/lib/observability/scrub.ts:26` does not treat generic `code`, `state`, or `signature` keys as sensitive; `sanitizeUrl` (`:87-113`) scrubs query values but not path segments; `scrubQueryString` (`:115-127`) uses the same key list. `web/src/lib/observability/config.ts:91-97` and `:224-230` allow `http:` DSN/OTLP endpoints, and `parseOtlpHeaders` accepts arbitrary authorization headers.

Impact: an OAuth callback error can send `?code=...` or a webhook signature header to Sentry; a misconfigured HTTP exporter can send traces and auth headers in clear text. Sentry `sendDefaultPii:false` and the broad scrubber reduce but do not eliminate this.

Recommendation: add `code`, `state`, `signature`, `x-*-signature`, `error_description` to the sensitive-key set, scrub URL path segments that look like tokens, require HTTPS for DSN/OTLP in production, and add tests for these cases.

### P2-7 - Dependency risk is above the CI gate

Evidence: `npm audit --omit=dev --audit-level=critical` reports 7 vulnerabilities: 1 high (`postcss <=8.5.22` via `next@15.5.28`) and 6 moderate (`glob`/`minimatch` via `@sentry/nextjs@11.10.0` and `@sentry/bundler-plugins`). `.github/workflows/security.yml:37` runs `npm audit --omit=dev --audit-level=critical`, so high/moderate findings do not fail CI.

Impact: the high PostCSS advisory is primarily a build-time dependency, but the Sentry/glob chain is a current production dependency and the gate does not block it.

Recommendation: upgrade Next/PostCSS and Sentry/glob to patched versions, or remove the unused Sentry dependency until observability is configured; change the CI gate to fail on high, and document accepted moderate findings.

### P2-8 - pgmq payload safety is only top-level in the database, and pgmq schema privileges are not revoked

Evidence: `job_payload_is_safe` checks only top-level JSON keys (`supabase/migrations/20260316000000_pgmq_jobs.sql:24-38`), and the `background_jobs`/`dead_letter_jobs` CHECK constraints use it (`:154-155`, `:211-212`). The TypeScript producer validates nested keys/values (`web/src/lib/jobs/idempotency.ts:44-73`), but a service-role caller can bypass TypeScript. The migration revokes public access to the new public tables/functions (`:1159-1207`) but contains no `REVOKE` on the `pgmq` schema, its tables or its `send/read/archive` functions.

Impact: nested PII can be stored in job payloads/dead letters by a service-role producer. If the `pgmq` schema is exposed through PostgREST or another SQL surface, queue messages are not covered by the RLS/grants applied to `public`.

Recommendation: add a recursive JSON PII check in the database or a strict allow-list of payload keys, and explicitly revoke `pgmq` schema usage and function/table privileges from `PUBLIC`, `anon` and `authenticated`.

### P2-9 - New Redis, jobs and verification modules are dormant; verification stores plaintext phone in memory and returns raw provider config

Evidence: `web/src/lib/redis/*`, `web/src/lib/jobs/*` and `web/src/lib/verification/*` are not imported by application routes except the new `api/jobs` routes and `ratelimit.ts` (which still uses the sync limiter). `rateLimitAsync` is unused. `OtpChallengeService` explicitly uses an in-memory store and stores `phone` in the challenge (`web/src/lib/verification/otp-challenge.ts:36-58`, `:160-190`); `validateVerificationConfig` returns raw `authKey`/`senderId` in the config object (`web/src/lib/verification/config.ts:94-116`). These are documented as development-only, but the modules have no `server-only` marker.

Impact: no live exposure today because the code is not wired. If a future agent wires it without the documented durable store/limiter, OTP challenges are lost across instances and phone numbers sit in process memory; raw SMS credentials could be serialized by a diagnostic caller.

Recommendation: add `import 'server-only'`, implement the Postgres-backed challenge store and distributed limiter before wiring, and redact/omit raw provider credentials from any returned config.

### P2-10 - Client-write policies allow low-privilege members to change review replies, support state and branding publish state

Evidence:

- `reviews_owner_reply` allows any venue member (not only owner/manager) to update `owner_reply` (`supabase/migrations/20260101000000_production_hardening.sql:314-315`); the column grant limits the writable columns but not the role.
- `support_tickets` grants INSERT on all columns (`20260201000000_platform_entitlements.sql:1199`) with a policy that checks only `opened_by` and venue membership (`:1238-1239`). A client can insert `status='resolved'` or `admin_reply` directly.
- `branding_member_all` grants owner/manager direct UPDATE on `venue_branding_versions` (`20260304000000_owner_experience.sql:296-302`), while `publish_branding` has a phone-verification gate (`:324-347`). A direct update can set `status='published'` without that RPC.
- `venue_domains` read policy exposes `verification_token` to every venue member (`20260304000000_owner_experience.sql:610-615`).

Impact: internal role separation is weaker than the UI suggests; a staff member can forge a support reply/status, publish branding without the phone gate, or read a domain verification token.

Recommendation: use role/column-specific policies and triggers for these state fields, and require owner/manager plus active account for domain token reads.

### P2-11 - `owner_phone_verified` is an arbitrary-user boolean oracle and public email is auto-published

Evidence: `owner_phone_verified(p_user_id UUID DEFAULT auth.uid())` returns a boolean for any supplied user id (`supabase/migrations/20260304000000_owner_experience.sql:264-271`) and is granted to authenticated (`:704`). It does not expose the phone, but it confirms whether an arbitrary account has a verified mobile. Separately, onboarding sets `public_email: auth.user.email` (`web/src/app/owner/onboarding/actions.ts:408`) and `public_venues` exposes `public_email` (`web/src/lib/supabase/queries.ts:14-15`), so the owner's login email can become public without a separate opt-in.

Impact: low-sensitivity account-state oracle and an unintended public contact email.

Recommendation: restrict `owner_phone_verified` to self/platform-admin (like `owner_phone_status`), and require an explicit public contact email instead of copying the auth email.

### P2-12 - CSP is report-only with inline script allowance; auth email origin comes from the request Origin header

Evidence: `web/src/lib/security/headers.js:7`, `:91`, `:93`, `:138` ships `Content-Security-Policy-Report-Only` and `'unsafe-inline'` script/style. `web/src/app/owner/auth-actions.ts:19-22` uses `headers().get('origin')` for `emailRedirectTo`/`redirectTo` (`:58`, `:79`, `:93`, `:121`); `web/src/app/owner/auth/callback/route.ts:10-21` builds redirects from `url.origin`. `safeRedirectPath` correctly constrains the path, but the origin is not compared to the configured app origin.

Impact: the CSP does not enforce XSS mitigation, and a request with a manipulated Origin/Host can influence auth email links or callback redirects. Next.js Server Action origin checks and the Host syntax checks reduce exploitability, so this is defense-in-depth.

Recommendation: move to a nonce-based enforcing CSP, and derive auth redirect origins only from `NEXT_PUBLIC_APP_URL` (or a configured allow-list), not from request headers.

### P2-13 - Webhook body limit is applied after buffering; raw provider payloads retain PII

Evidence: `web/src/app/api/webhooks/[provider]/route.ts:21-25` calls `req.text()` and only then checks `MAX_WEBHOOK_BYTES`. The raw JSON is passed to `apply_payment_event` (`:76-85`), which stores it in `webhook_events.payload` and `payments.raw_event` (`supabase/migrations/20260202000000_payment_ops.sql:85-88`, `:119`).

Impact: a large webhook body can consume memory before the 256 KB check. Provider payloads may contain customer contact data and are retained indefinitely in service-role-only tables.

Recommendation: enforce `Content-Length` and stream with a hard limit; define a retention policy for raw provider payloads and redact fields not needed for reconciliation.

### P2-14 - API v1 booking payment-init failure leaves the booking pending

Evidence: `web/src/app/api/v1/bookings/route.ts:49-74` catches provider order failures and returns the booking but does not expire/release it, unlike `web/src/app/api/bookings/route.ts:136-151`.

Impact: a failed online payment initialization leaves a `pending_payment` booking consuming inventory until the expiry job runs.

Recommendation: use the same best-effort release/expire path as `api/bookings`, or make `create_payment_order` failure atomic with booking state.

### P2-15 - Payment provider capability table has a blanket authenticated read policy

Evidence: `payment_provider_capabilities` uses `FOR SELECT TO authenticated USING (true)` (`supabase/migrations/20260317000000_cashfree_upi_payments.sql:126-127`). The table currently contains provider names, methods and capability flags, not tenant data or secrets.

Impact: the policy is intentionally wide but is a precedent for future columns. If a credential, merchant id or internal note is added to this table, every authenticated user can read it.

Recommendation: replace the blanket policy with a projection/view that exposes only public capability fields, and keep any credential or merchant metadata in an owner/admin-only table.

## Positive controls verified

- RLS catalog: 60 public tables created, 60 with `ENABLE ROW LEVEL SECURITY`; no missing table.
- Service-role-only tables: `booking_qr_tokens`, `check_ins`, `offline_collections`, `daily_closings`, `cash_handovers`, `settlements`, `venue_permissions`, job tables and `notification_deliveries` have no anon/authenticated grants or no policies.
- Anonymous booking/hold/payment/refund/audit/webhook reads are blocked at the table layer; public availability goes through `public_venue_day` and returns no customer PII.
- Razorpay webhook HMAC is timing-safe and uses the webhook secret (`web/src/lib/payments/adapter.ts:482-488`); Cashfree timestamp freshness is checked (`:714-720`), but the secret bug is P1-4.
- `apply_payment_event` checks amount and currency and uses `(provider, event_id)` idempotency (`supabase/migrations/20260202000000_payment_ops.sql:85-112`).
- Service-role client imports are confined to server routes/actions (`api/webhooks`, `api/bookings`, `api/v1/bookings`, `owner/venue-actions` dynamic import, `platform-admin/settings` server component); no client component imports `supabase/admin`.
- No literal service-role key, `sb_secret_` value, private key, AWS key, Google API key, OpenAI key or Stripe live key was found in tracked source or built static chunks.
- `web/.env` and `web/.env.local` are untracked (`git ls-files web/.env*` returns only `web/.env.example`); `.gitignore` excludes `.env` and `.env.*`.
- Security headers are present on all routes (`web/next.config.mjs:15-26`), including HSTS in production, `nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY`, COOP/CORP and report-only CSP.
- Upload validation in `web/src/lib/security/upload.ts` rejects SVG/HTML/PDF and checks magic bytes, extension/MIME consistency, size and unsafe filenames. The bypass is the direct Storage/role path, not the helper.
- `safeRedirectPath` rejects scheme, protocol-relative, backslash, control-character and double-encoded traversal forms (`web/src/lib/url-safety.ts:142-165`).
- Observability `sendDefaultPii:false`, `beforeSend`/`beforeBreadcrumb` scrubbers, and no payload/body logging in the job worker (`web/src/lib/jobs/service.ts:1000-1060`).
- `rateLimitAsync` and Redis cache/idempotency helpers reject PII-shaped cache values and hash caller-supplied keys (`web/src/lib/redis/cache.ts`, `idempotency.ts`). They are currently unused.

## New test artifacts

- `supabase/tests/database/009_security_audit_2026_11_03.test.sql` - self-contained pgTAP regression checks for RLS coverage, cross-tenant negatives, suspended-owner PII/write access, AAL1 admin RPCs and closure column exposure. Expected-failure checks are marked `todo` so the suite records the known gaps without failing a database run.
- `web/e2e/security.spec.ts` - credential-free Playwright checks for security headers, analytics PII rejection, booking input validation, webhook fail-closed behavior and worker auth.

Both are new files only. No existing test was modified.

## Blockers and not-run checks

1. Database tests not run: no `supabase` CLI, no `psql`, no `SUPABASE_DB_URL` in the shell, and local port 54321 is closed. The pgTAP file is written to be transactional and self-contained, but it has not been executed against a live Postgres instance.
2. Production build failed: `next build` reached "Collecting page data" and then failed with `Invariant: no direct app page entry found for /account/bookings/[id]` (an earlier run failed on `/_not-found`). This is a current working-tree blocker, likely from concurrent app changes. It prevents verifying the final route manifest and static chunk set; the static scan above used the chunks produced before the failure.
3. Gitleaks not run locally: the `gitleaks` binary is not installed. CI runs `gitleaks/gitleaks-action@v2` on push/PR and weekly (`.github/workflows/security.yml:13-21`). A local regex scan of tracked source found no known secret patterns, and `.env` files are untracked.
4. `npm audit` was run; it reports the dependency findings in P2-7. The audit command exits non-zero for high findings; CI's critical-only gate would not fail.

## Recommended remediation order

1. Keep live online payments disabled until P0-1 and P1-5 are fixed. Do not deploy `PAYMENT_MODE=live` with global provider keys.
2. Add database AAL2 enforcement (P1-1) before any platform-admin mutation is exposed.
3. Make suspension a complete revocation boundary (P1-2), then re-run the pgTAP audit test.
4. Fix the Cashfree webhook secret (P1-4) and add a signed-webhook integration test.
5. Replace per-instance, spoofable rate limiting with a distributed, trusted-IP limiter and add a database-side anonymous booking limit (P1-3).
6. Close the P2 client-bundle, storage, host, column-projection and observability gaps before launch hardening sign-off.


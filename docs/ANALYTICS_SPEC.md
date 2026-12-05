# Turfly Analytics Spec

Status: foundation contract. This document defines the typed event catalogue,
the first-party ingestion endpoint and the privacy rules. It does **not** claim
that every event has a call site yet. Feature owners must instrument their own
flows after this foundation is merged.

Source inspiration: `Turfly_Growth_and_Analytics_Master_Plan.md` section 9.5.
Security constraints: `Turfly_Security_Blueprint.md` sections 6.5, 9.4 and 13.

## 1. Principles

1. Business-critical facts are emitted server-side from trusted code paths
   (webhook handlers, RPCs, outbox workers). Client events are UX hints only.
2. Event names use `object_action` in snake_case. Every event is allow-listed.
3. Event properties are flat, typed, bounded and documented here. Unknown keys
   are rejected.
4. No raw PII in events. Phone, email, name, address, OTP, tokens, payment
   instruments, IP addresses and user agents are forbidden.
5. IDs in events are opaque. `tenant_id` and `venue_id` are UUIDs; `session_id`
   is a random opaque value. Never use a phone number or email as an identifier.
6. Client-supplied `tenant_id`, `venue_id`, `role` or `plan` is never used for
   authorisation. Server guards remain the authority.
7. No session replay, DOM snapshots or input capture. Web Vitals send only four
   fields (see section 8).
8. Analytics must never break a request. Ingestion returns `204` even when the
   configured provider is unavailable; the source of truth remains Postgres.
9. Analytics is not an audit log. Use `audit_logs` for security-sensitive
   actions and never use `/api/events` to authorise or reconcile money.

## 2. Event envelope

`POST /api/events` accepts one event per request:

```json
{
  "event": "booking_confirmed",
  "properties": {
    "method": "pay_at_venue",
    "amount_paise": 50000
  },
  "context": {
    "venue_id": "11111111-1111-4111-8111-111111111111",
    "role": "customer",
    "device_type": "mobile",
    "locale": "en-IN",
    "route": "/t/demo-turf",
    "source": "organic",
    "session_id": "sess_abc12345"
  }
}
```

Rules:

| Rule | Value |
|---|---|
| Body encoding | `application/json` (charset suffix allowed) |
| Maximum body | 8 KiB (8192 bytes) |
| Events per request | 1 |
| Maximum property keys | 20 |
| Maximum context keys | 20 |
| Unknown top-level keys | rejected |
| Unknown event names | rejected (`unknown_event`) |
| Unknown property/context keys | rejected |
| Response | `204 No Content`, `Cache-Control: no-store` |
| Failure envelope | `{ "data": null, "error": { "code": "...", "request_id": "..." } }` |

Error codes: `rate_limited`, `unsupported_media_type`, `payload_too_large`,
`invalid_payload`, `invalid_json`, `unknown_event`, `invalid_properties`,
`invalid_context`, `pii_detected`, `method_not_allowed`.

Rate limit: 120 requests per 60 seconds per client key (existing in-memory
`rateLimit` helper, keyed by `x-forwarded-for`). `429` responses include
`Retry-After`. A distributed limiter is required before relying on this across
multiple instances.

## 3. Common context properties

Context is optional. Empty objects are accepted. All keys are optional.

| Key | Type | Allowed values / constraint |
|---|---|---|
| `tenant_id` | string | UUID. Business/tenant identifier. |
| `venue_id` | string | UUID. Venue identifier. |
| `role` | string | `owner`, `manager`, `staff`, `bookings_only`, `customer`, `platform_admin`, `anonymous`. Non-authoritative client hint. |
| `plan` | string | Lowercase slug, max 64. Example: `growth`. |
| `device_type` | string | `mobile`, `tablet`, `desktop`, `bot`, `unknown`. |
| `locale` | string | `xx` or `xx-YY`, max 10. Example: `en-IN`. |
| `app_version` | string | Max 32, `[0-9A-Za-z][0-9A-Za-z._-]*`. |
| `experiment_variant` | string | Lowercase slug, max 64. |
| `session_id` | string | 8-64 chars, `[A-Za-z0-9_-]`. Opaque random value, not a person ID. |
| `route` | string | Sanitized path, starts `/`, max 120, no query/hash, no `//` or `..`. |
| `source` | string | `direct`, `organic`, `referral`, `social`, `paid`, `email`, `whatsapp`, `unknown`. |
| `utm_source` | string | Normalized lowercase token, max 80, `[a-z0-9._~-]`. |
| `utm_medium` | string | Same as `utm_source`. |
| `utm_campaign` | string | Same as `utm_source`. |
| `utm_term` | string | Same as `utm_source`. |
| `utm_content` | string | Same as `utm_source`. |
| `consent` | string | `granted` or `denied`. A denied event is dropped and still returns `204`. |

Common properties **not** accepted: `user_id`, `email`, `phone`, `name`,
`address`, `ip`, `user_agent`, `token`, `otp`, `password`, `card`, `upi`,
`account_number`, `aadhaar`, `pan`, `dob`, latitude/longitude, notes/messages.
See section 6 for the defence-in-depth value checks.

## 4. Property types

| Type | Constraint |
|---|---|
| `slug` | Lowercase `[a-z0-9][a-z0-9_-]*`, max 64. |
| `code` | `[A-Za-z0-9][A-Za-z0-9_-]*`, max 64. Opaque referral/provider codes only. |
| `reason_code` | Lowercase `[a-z0-9][a-z0-9_]*`, max 40. Stable machine code, not free text. |
| `event_type` | Lowercase `[a-z0-9][a-z0-9._-]*`, max 40. |
| `sport` | Lowercase `[a-z0-9][a-z0-9-]*`, max 40. |
| `provider` | Lowercase `[a-z0-9][a-z0-9_-]*`, max 40. |
| `amount_paise` | Integer `0..100000000` (rupees x 100). |
| `count` | Integer `0..100000`. |
| `duration_minutes` | Integer `15..300`. |
| `lead_time_hours` | Integer `0..8760`. |
| `score` | Integer `0..10` (NPS). |
| `rating` | Integer `1..5` (feedback). |
| `route` | Sanitized path, starts `/`, max 120. |
| `step` | `account`, `business`, `venue`, `resources`, `hours`, `pricing`, `website`, `publish`, `review`. |

## 5. Event catalogue

All properties listed below are required unless marked `?`. Empty `{}` means
the event has no event-specific properties; context is still allowed.

| Area | Event (`object_action`) | Properties | Preferred source |
|---|---|---|---|
| Acquisition | `landing_viewed` | `{}` | Client |
| Acquisition | `cta_clicked` | `{ cta_id: slug, placement?: slug }` | Client |
| Acquisition | `pricing_viewed` | `{ interval?: monthly \| annual \| unknown }` | Client |
| Acquisition | `demo_requested` | `{ channel: form \| whatsapp \| email \| phone }` | Client |
| Acquisition | `whatsapp_clicked` | `{ placement: slug }` | Client |
| Acquisition | `signup_started` | `{ method: email \| phone \| google \| unknown }` | Client |
| Acquisition | `signup_completed` | `{ method: email \| phone \| google \| unknown }` | Client/server |
| Acquisition | `referral_link_visited` | `{ referral_code: code }` | Client |
| Onboarding | `onboarding_step_viewed` | `{ step }` | Client |
| Onboarding | `onboarding_step_completed` | `{ step }` | Client |
| Onboarding | `otp_requested` | `{ channel: sms \| whatsapp \| email }` | Server |
| Onboarding | `otp_verified` | `{ channel: sms \| whatsapp \| email }` | Server |
| Onboarding | `slug_checked` | `{ available: boolean }` | Client |
| Onboarding | `slug_reserved` | `{}` | Client/server |
| Onboarding | `resource_created` | `{ resource_type: court \| ground \| table \| other, sport?: sport }` | Client/server |
| Onboarding | `pricing_rule_created` | `{ rule_type: peak \| weekend \| special_date \| venue_wide \| court_specific \| other }` | Client/server |
| Onboarding | `website_previewed` | `{}` | Client |
| Onboarding | `venue_published` | `{}` | Client/server |
| Onboarding | `onboarding_abandoned` | `{ step }` | Client |
| Owner activation | `first_calendar_view` | `{}` | Client |
| Owner activation | `first_manual_booking_created` | `{ amount_paise?: amount }` | Server |
| Owner activation | `first_online_booking_received` | `{ method: payment_method, amount_paise?: amount }` | Server |
| Owner activation | `first_review_request_opened` | `{}` | Client/server |
| Owner activation | `staff_invited` | `{ role: manager \| staff \| bookings_only }` | Server |
| Owner activation | `qr_scan_succeeded` | `{}` | Server |
| Owner activation | `daily_closing_completed` | `{ bookings_count: count }` | Server |
| Owner activation | `activation_achieved` | `{ milestone: first_booking \| first_online_booking \| first_review \| daily_closing }` | Server |
| Booking | `venue_site_viewed` | `{ sport?: sport }` | Client |
| Booking | `book_cta_clicked` | `{ placement: slug }` | Client |
| Booking | `sport_selected` | `{ sport: sport }` | Client |
| Booking | `slot_viewed` | `{ slots?: count }` | Client |
| Booking | `slot_selected` | `{ duration_minutes: duration }` | Client |
| Booking | `hold_created` | `{ duration_minutes: duration, amount_paise: amount }` | Client/server |
| Booking | `hold_expired` | `{}` | Server |
| Booking | `checkout_started` | `{ method: payment_method }` | Client |
| Booking | `payment_succeeded` | `{ method: payment_method, amount_paise: amount }` | Server |
| Booking | `payment_failed` | `{ method: payment_method, reason_code: reason }` | Server |
| Booking | `booking_confirmed` | `{ method: payment_method, amount_paise: amount }` | Server |
| Booking | `slot_conflict_shown` | `{ reason_code: reason }` | Client/server |
| Booking | `booking_cancelled` | `{ cancelled_by: customer \| venue \| system, reason_code?: reason }` | Server |
| Booking | `booking_rescheduled` | `{ lead_time_hours?: integer 0..8760 }` | Server |
| Payments | `provider_kyc_started` | `{ provider: provider }` | Server |
| Payments | `provider_active` | `{ provider: provider }` | Server |
| Payments | `payment_webhook_processed` | `{ provider: provider, event_type: event_type }` | Server |
| Payments | `refund_initiated` | `{ provider: provider, reason_code?: reason }` | Server |
| Payments | `settlement_received` | `{ provider: provider, amount_paise: amount }` | Server |
| Notifications | `notification_created` | `{ channel: in_app \| email \| sms \| whatsapp \| push, template: slug }` | Server |
| Notifications | `notification_delivered_in_app` | `{ template: slug }` | Server |
| Notifications | `notification_opened` | `{ template: slug }` | Client |
| Notifications | `email_sent` | `{ template: slug }` | Server |
| Notifications | `email_bounced` | `{ bounce_type: hard \| soft \| complaint \| unknown }` | Server |
| Notifications | `email_opened` | `{}` | Server (consented only) |
| Notifications | `preference_changed` | `{ channel: in_app \| email \| sms \| whatsapp \| push, enabled: boolean }` | Client/server |
| Review requests | `review_request_eligible` | `{}` | Server |
| Review requests | `review_wa_link_opened` | `{}` | Client/server |
| Review requests | `review_request_skipped` | `{ reason_code: reason }` | Client/server |
| Review requests | `review_opt_out` | `{}` | Client/server |
| Website editor | `website_section_toggled` | `{ section: slug, visible: boolean }` | Client |
| Website editor | `theme_changed` | `{ preset_id?: slug }` | Client |
| Website editor | `website_published` | `{}` | Client/server |
| Website editor | `website_version_restored` | `{}` | Client/server |
| Retention | `weekly_active_venue` | `{ bookings_count: count }` | Server |
| Retention | `report_viewed` | `{ report_type: slug }` | Client/server |
| Retention | `export_requested` | `{ export_type: slug }` | Server |
| Retention | `feature_used` | `{ feature: slug }` | Client/server |
| Support/quality | `error_boundary_shown` | `{ error_code: reason }` | Client |
| Support/quality | `offline_banner_shown` | `{}` | Client |
| Support/quality | `feedback_submitted` | `{ category: slug, rating?: 1..5 }` | Client |
| Support/quality | `nps_submitted` | `{ score: 0..10 }` | Client |
| Growth loops | `powered_by_clicked` | `{ placement: slug }` | Client |
| Growth loops | `referral_created` | `{}` | Server |
| Growth loops | `referral_converted` | `{}` | Server |
| Growth loops | `free_tool_used` | `{ tool: slug }` | Client |
| Growth loops | `review_qr_poster_downloaded` | `{}` | Client/server |
| Performance | `web_vital_reported` | `{ metric: LCP \| CLS \| INP \| FCP \| TTFB, value: number, rating: good \| needs-improvement \| poor, route: path }` | Client |

`payment_method` = `pay_at_venue`, `upi`, `card`, `netbanking`, `wallet`,
`online`, `other`.

### Key funnels

1. `signup_started` -> `otp_verified` -> `resource_created` ->
   `pricing_rule_created` -> `venue_published` -> `booking_confirmed`.
2. `venue_site_viewed` -> `book_cta_clicked` -> `slot_selected` ->
   `hold_created` -> `checkout_started` -> `payment_succeeded` /
   `booking_confirmed`.
3. `referral_link_visited` -> `signup_completed` -> `venue_published` ->
   subscription activation (server-side billing event).
4. `review_request_eligible` -> `review_wa_link_opened` -> owner-entered review
   count change (business metric, not an event property).

## 6. PII rejection

Validation runs before any provider call or log write.

Key check: keys matching personal or credential fields are rejected with
`pii_detected`. This includes `email`, `phone`, `mobile`, `whatsapp`, `name`,
`first_name`, `last_name`, `address`, `street`, `city`, `state`, `postal`,
`zip`, `otp`, `token`, `password`, `secret`, `aadhaar`, `pan`, `dob`, `birth`,
`card`, `upi`, `ifsc`, `account_number`, `ssn`, `ip`, `user_agent`,
`latitude`, `longitude`, `geo`, `location`, `notes`, `message`, `body` and
`contact`.

Value check: string values that look like emails, 10-15 digit phone numbers,
JWTs or known secret prefixes (`sk_`, `pk_`, `ghp_`, `github_pat_`, `xox...`)
are rejected even under an allowed key.

The route does **not** log rejected payloads. Only the stable rejection code and
request ID are logged.

## 7. Attribution and consent

`web/src/lib/analytics/attribution.ts` implements:

- One host-only cookie, `tf_attr`, `Path=/`, `SameSite=Lax`, `Secure` on HTTPS,
  30-day default `Max-Age`, maximum 512 bytes. No `Domain` attribute.
- Allow-listed UTM keys only: `utm_source`, `utm_medium`, `utm_campaign`,
  `utm_term`, `utm_content`. Values are lowercased, bounded to 80 chars and
  stripped to `[a-z0-9._~-]`.
- External referrer **host only** (no path/query), never same-site, never
  localhost or an IP address.
- No person identifiers. Email/phone-shaped values are dropped.
- `attributionToContext()` maps stored values into the event context allow-list
  and infers `source` (`paid`, `social`, `email`, `whatsapp`, `organic`,
  `referral`, `direct`).

Consent: when `context.consent` is `denied`, `/api/events` returns `204` and
does not forward the event. Consent collection UI and the privacy notice are
outside this file and remain product/legal work. No consent banner is created
here.

## 8. Web Vitals

`web/src/lib/analytics/web-vitals.ts` sends only:

```json
{
  "event": "web_vital_reported",
  "properties": {
    "metric": "LCP",
    "value": 2150,
    "rating": "good",
    "route": "/t/:slug"
  }
}
```

- Metrics: LCP, CLS, INP, FCP, TTFB.
- Values are bounded and rounded; rating is computed from Web Vitals
  thresholds, not trusted from the caller.
- Routes are sanitized: query/hash removed, UUIDs/numeric IDs/emails replaced
  with `:id`, venue slugs under `/t` and `/venues` replaced with `:slug`.
- Disabled on owner, platform-admin, admin, tenant-admin, staff, account,
  auth/login/signup, booking, checkout, payment, OTP/verification, finance,
  billing and API routes, and on any path containing `book`, `payment`,
  `checkout`, `otp`, `verify`, `finance` or `billing` segments.
- Respects Do Not Track by default. Opt out with
  `NEXT_PUBLIC_ANALYTICS_ENABLED=false`.
- No session replay, no DOM snapshots, no input values, no referrers, no
  cookies sent to `/api/events` (`credentials: 'omit'`).
- `<WebVitalsReporter />` and `<AttributionCapture />` are invisible client
  components. The public layout owner must mount them; this change does not
  edit layouts.

## 9. Data dictionary

Definitions used by dashboards and warehouse queries. These are working
definitions until the reporting layer ships.

| Term | Definition |
|---|---|
| Active venue | Venue with at least one confirmed or completed booking in the trailing 7 days. |
| Weekly active venue | Same as active venue, measured per ISO week. |
| Activated venue | Venue whose first confirmed booking exists on or after `created_at`, regardless of manual/online; tied to `activation_achieved`. |
| Booking value | `bookings.amount_paise` snapshot for bookings whose status is confirmed, checked_in or completed. Excludes cancelled/expired/no_show. |
| Collected | Sum of provider-verified payments in `paid` state minus refunds, in paise. Pay-at-venue cash is `collected` only after an owner marks it received. |
| Occupancy | Booked court-minutes divided by available court-minutes within operating hours for the period; excludes blocked/closed time. |
| Churn | A subscription moves to `cancelled`/`expired` without renewal in the billing period. MRR churn is the lost monthly recurring value. |
| Conversion rate | `booking_confirmed` divided by `venue_site_viewed` for the same venue and period, client events deduplicated by `session_id`. |

## 10. Retention and access

- Raw analytics events: target 13 months; aggregates longer. Vendor retention
  must match the published privacy notice.
- Owner-facing insights must be per-tenant and aggregated. No cross-tenant
  analytics reads.
- Deletion requests: remove/drop the opaque `session_id` mapping and purge raw
  events containing that identifier. No PII should exist to delete.
- Access: internal analytics dashboards are staff-only; owner reports use
  RLS-protected reporting views (not built here).
- PostHog: no person profiles (`$process_person_profile: false`), no GeoIP
  (`$geoip_disable: true`), no replay on admin/finance/payment/OTP screens.

## 11. Validation

- Every event name and property schema lives in
  `web/src/lib/analytics/events.ts`. Adding an event requires updating this
  document and the schema in the same change.
- `web/src/lib/analytics/events.test.ts` covers allow-list, typed properties,
  size limits and PII rejection.
- Production consideration: CI should fail if a call site emits a name that is
  absent from the catalogue. A future lint/type-level call-site helper can
  enforce this; the runtime endpoint already rejects unknown names.

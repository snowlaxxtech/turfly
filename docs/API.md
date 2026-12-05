# API v1

All responses: `{ "data": ..., "error": null | { "code": string, "issues"?: zodIssues }, "meta"?: object }`.
Auth uses Supabase SSR cookies (browser) or `Authorization` via a Supabase session for external clients.
Personalized endpoints send `Cache-Control: no-store`.

## Public

### `GET /api/v1/public/venues`
Query (Zod-validated): `city`, `locality` (alias of q), `sport`, `q`, `price_min`, `price_max`
(rupees), `rating_min`, `sort` (`relevance|price_asc|price_desc|rating_desc|newest`),
`cursor` (ISO timestamp), `limit` (1-50, default 24).
Returns only `venue_is_public` rows via the safe `public_venues` view. `meta.next_cursor` is the
last `created_at` when a full page is returned. Cursor mode forces newest-first ordering.

### `GET /api/v1/public/venues/[slug]`
Venue + courts, hours, active price rules and the last 10 public reviews (first name only).
Unpublished venues return `404` even if the slug exists (no existence oracle beyond 404).

### `GET /api/v1/public/venues/[slug]/availability?date=YYYY-MM-DD&court_id=uuid`
Backed by `public_venue_day` (SECURITY DEFINER, no PII). Returns
`{ slots: [{ slot_id, court_id, date_str, start_time, end_time, duration_minutes, price_paise, status, is_peak_hour }], timezone }`.
`status` is one of available, held, booked, blocked or past. Public slots are cacheable for ~20s;
holding/booking remains authoritative in Postgres.

## Booking (guest allowed)

### `POST /api/v1/booking-holds`
Body: `{ slug, court_id, sport_slug, date, start_time, duration_minutes }`.
Creates a 10-minute hold and returns the server price snapshot (`amount_paise`, `applied_rule_id`,
`expires_at`). Rate-limited (20/min/IP). Never accepts a price or venue id from the client.

### `POST /api/v1/bookings`
Body: `{ hold_id, customer_name, customer_phone (+91…), customer_email?, team_size, payment_method }`.
Confirms from the hold. `pay_at_venue` → confirmed immediately with `payment_status=pay_at_venue`.
Online methods → `pending_payment`; when a provider is configured a provider order + payment row are
created and checkout config is returned. Confirmation requires the signed webhook for online money.
Rate-limited (10/min/IP).

## Customer (authenticated)

- `GET /api/v1/customer/bookings?cursor=&limit=`  -  own bookings only (RLS + explicit user filter).
- `POST /api/v1/customer/bookings/[id]/cancel`  -  body `{ reason? }`; policy-based refund via
  `cancel_own_booking`.

## Owner (membership required)

- `GET /api/v1/owner/venues`  -  venues covered by the caller’s memberships.
- `POST /api/v1/owner/venues`  -  creates a **draft** (unlimited); slug/status validated by triggers.
- `PATCH /api/v1/owner/venues/[id]`  -  allowlisted fields only; status/verified are admin-only.
- `GET /api/v1/owner/bookings?venue_id=&resource_id=&start_date=&end_date=&status=&cursor=&limit=`
   -  membership-scoped through RLS; date bounds use Asia/Kolkata.
- `POST /api/v1/owner/bookings/manual`  -  same atomic conflict rules as online bookings.
- `POST /api/v1/owner/availability-blocks`  -  maintenance closure `{ venue_id, court_id?, starts_at, ends_at, reason }`.

## Webhooks

`POST /api/v1/webhooks/[provider]` (and legacy `/api/webhooks/[provider]`):
raw-body signature verification → service-role client → `apply_payment_event` RPC.
Events are idempotent by `(provider, event_id)`; amount/currency must match the payment row.
`payment captured` → booking confirmed + paid; failed/refunded never confirm a booking.

## Errors
- `400 invalid_query|invalid_body` (with Zod issues)
- `401 unauthorized`
- `403 forbidden` (membership checks)
- `404 venue_not_found|booking_not_found`
- `409 slot_not_available|hold_expired|payment_method_unavailable|invalid_transition|rate_limited`
- `500` internal; `502 payment_init_failed`

Legacy UI endpoints (`/api/slots`, `/api/owner/slots`, `/api/bookings`) remain and share the same
RPCs/validation; they will be kept for the current interface.
## v4 additions

- `POST /api/v1/bookings` accepts optional `coupon_code`; validation/discount happen inside the
  confirm RPC, and the response amount is the net total. Invalid/expired coupons return
  `coupon_invalid`.
- Rescheduling is exposed through the authenticated server action/RPC `reschedule_booking`
  (not a public API); owner/customer UIs use it. Slot conflicts, policy windows and paid-price
  mismatches are rejected server-side.
- Custom-domain resolution is internal middleware -> `resolve_venue_domain(host)` RPC; only verified
  domains resolve and the public venue page still enforces entitlement/publication.
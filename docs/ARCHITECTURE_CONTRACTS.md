# Turfly  -  Frozen Architecture Contracts (v2, production upgrade)

Owner: lead coordinator. Any change requires updating this file in the same PR.
Repo facts: `web/` = product, `supabase/migrations` = forward-only, `src/` = legacy.

## 1. Domain model & vocabulary

| Entity | Storage | Rules |
|---|---|---|
| Owner account | `owner_accounts` (1:1 auth user) + `profiles` | Business identity/billing unit; created lazily on first venue or onboarding |
| Venue membership | `venue_members` | Roles: `owner`, `manager`, `staff`, `bookings_only`; access is membership-based, never client-claimed |
| Venue | `venues` | Physical location; `owner_user_id` + `owner_accounts`; unlimited drafts |
| Court/resource | `courts` | Independently bookable inventory; belongs to one venue; supports many sports |
| Sport | `sports` + `court.supported_sports[]` | Text slugs (`football-5`, `box-cricket`, ...) |
| Operating hours | `operating_hours` | Per venue/court/weekday; `special_hours` overrides a date |
| Price rule | `price_rules` | Precedence: court-specific > venue-wide; special_date > peak_hours > weekend/weekday; then `priority` |
| Hold | `booking_holds` | 10-minute TTL, exclusion-protected, no PII |
| Booking | `bookings` | Price snapshot (`amount_paise`, `applied_rule_id`, `pricing_snapshot`), time_range, public_code, opaque lookup hash |
| Subscription | `subscriptions` + `subscription_plans` | Plan config is data, never hardcoded prices |
| Entitlement override | `subscription_entitlement_overrides` | Admin-granted, auditable, per venue |
| Payment | `payments` | Provider ids only; never bank credentials |
| Refund | `refunds` | Tracked money movement, provider reference |
| Review | `reviews` | One per completed booking (verified), owner reply |
| Staff invitation | `staff_invitations` | Email + role + token; acceptance flow is explicit |
| Support | `support_tickets` (+ messages later) | Customer/owner tickets, admin replies |
| Audit | `audit_logs` | Written only by SECURITY DEFINER RPCs/service role |

**Booking statuses**: `held -> pending_payment -> confirmed -> checked_in -> completed` plus
`cancelled_by_customer | cancelled_by_venue | no_show | expired`.
**Payment statuses**: `pending | paid | failed | refunded | pay_at_venue`.
**Venue statuses**: `draft | pending_review | approved | rejected | suspended | archived`.
**Subscription statuses**: `trialing | active | past_due | grace | suspended | cancelled | expired`.

## 2. Publication & entitlement contract (frozen)

- Owners may hold unlimited `draft` venues. Submission for review requires
  completeness only; it is always allowed.
- **Public visibility** is a database predicate:
  `venue_is_public(venue_id)` = `status='approved'` AND subscription entitled
  (`trialing|active|past_due|grace` within period) AND the venue is within the
  owner's published-venue allowance (plan `max_active_venues` + overrides,
  ranked by `published_at, created_at`).
- Admin approval sets visibility eligibility, but never bypasses entitlement.
- Lapsed subscription hides public pages but **never deletes bookings or
  customer access** (existing bookings remain manageable and refundable).
- Court creation is limited by plan `max_courts` (+ override) via DB trigger.
- All checks appear in SQL (`venue_is_public`, triggers, RPCs); UI may show
  hints but is never the enforcement point.
- `venue_is_published(uuid)` remains an alias of `venue_is_public` for policy
  compatibility.

## 3. Booking engine contract

- Public availability **only** via `public_venue_day(p_slug, p_court_id,
  p_date)` (SECURITY DEFINER): returns slot statuses without PII.
- Mutations only via RPCs: `create_booking_hold`, `confirm_booking_from_hold`,
  `create_manual_booking`, `create_closure`, `cancel_own_booking`,
  `cancel_booking_by_token`, `owner_set_booking_status`.
- Holds and bookings are both exclusion-constrained per court and time range;
  hold creation takes a transaction-scoped advisory lock on `court_id`.
- Confirmation copies the amount/rule snapshot from the hold. Later price-rule
  edits never change historical bookings.
- Online payments confirm only through the provider webhook, with amount and
  currency verified; duplicate events are no-ops.
- Expiration: holds after 10 minutes; pending online bookings after
  `payment_expires_at` (default 30 min) release inventory.
- Manual bookings use the same availability rules and are audited.
- Timezone: stored `timestamptz` (UTC), venue rendering uses `venues.timezone`
  (default `Asia/Kolkata`). Intervals are start-inclusive/end-exclusive.

## 4. API contract (v1)

All endpoints return `{ data, error, meta? }`, Zod-validated, with
`Cache-Control: no-store` for personalized data. Public listings use cursor
pagination (`created_at,id`), max `limit=50`.

| Method/Route | Auth | Notes |
|---|---|---|
| `GET /api/v1/public/venues` | anon | filters: city, locality, sport, price_min/max, rating_min, sort, cursor, limit |
| `GET /api/v1/public/venues/[slug]` | anon | safe public fields only |
| `GET /api/v1/public/venues/[slug]/availability` | anon | date, court_id, duration |
| `POST /api/v1/booking-holds` | anon | rate-limited; returns hold id + server amount |
| `POST /api/v1/bookings` | anon/guest | confirm from hold, method must be enabled |
| `GET /api/v1/customer/bookings` | user | own bookings only |
| `POST /api/v1/customer/bookings/[id]/cancel` | user | policy refund |
| `GET /api/v1/owner/venues` | member | memberships only |
| `POST /api/v1/owner/venues` | owner | creates draft (unlimited) |
| `PATCH /api/v1/owner/venues/[id]` | member | allowlisted fields |
| `GET /api/v1/owner/bookings` | member | cursor + filters |
| `POST /api/v1/owner/bookings/manual` | member | atomic conflict validation |
| `POST /api/v1/owner/availability-blocks` | member | closures |
| `POST /api/v1/webhooks/[provider]` | signature | raw body, service role, idempotent |

Legacy `/api/slots`, `/api/bookings`, `/api/owner/slots` remain for the current
UI and must stay behavior-identical.

## 5. Route map (frozen)

Public: `/`, `/explore`, `/turfs` (alias), `/sports`, `/sports/[sport]`,
`/venues/[slug]` is an alias of `/t/[slug]`; `/how-it-works`, `/for-owners`.
Auth: `/login`, `/signup`, `/auth/{login,signup,forgot-password,verify}` aliases,
`/account/**` (overview, bookings, bookings/[id], saved, reviews, support,
notifications, profile, guest-lookup).
Owner: `/owner/login`, `/owner/signup` (alias `/owner/register`), `/owner/onboarding`,
`/owner/dashboard`, `/owner/venues`, `/owner/venues/new`,
`/owner/venues/[id]/{calendar,bookings,customers,settings,pricing,photos,payments,website,staff,reports,reviews,expenses}`,
`/owner/subscription`.
Admin: `/platform-admin/*` (`overview`, `owners`, `venues`, `approvals`, `plans`,
`subscriptions`, `payments`, `refunds`, `reviews`, `support`, `audit-logs`,
`settings`); `/admin` redirects to `/platform-admin/overview`.
Subdomain: `<slug>.<ROOT_DOMAIN>` is rewritten to `/t/[slug]`; reserved slugs
rejected; unknown/unpublished -> 404 (suspended -> clear unavailable page).

## 6. Design-system contract

- Tokens only: `background/card/foreground/muted/border/primary/accent`,
  warm paper surfaces, pitch-green primary, floodlight accent, status tokens
  (`--success|warning|danger|info`). No raw palette hex in components
  (migrations/seed images excepted).
- Type: Hanken Grotesk UI and display; Tinos italic editorial accents; 11px floor for meta.
- Primitives in `components/ui`; shells in `components/shell`; every async
  surface: skeleton -> empty -> error-with-retry -> success.
- Motion is purposeful and progressive: content visible without JS; respects
  `prefers-reduced-motion`.
- Accessibility: visible focus, 44px mobile tap targets for primary actions,
  semantic headings, `aria-live` for booking state changes, skip link.
- Booking statuses share one color mapping across customer/owner/admin.

## 7. Security contract

- Every exposed table: RLS enabled + explicit least-privilege grants.
- Public reads only through the `public_venues` view/policies requiring
  `venue_is_public`; never expose PII, notes, membership or payment data.
- Members can modify venue content, but only owners/managers may manage
  membership; only platform admins may change status/verified/entitlements.
- Customer bookings: own rows; guest access only via opaque lookup token.
- SECURITY DEFINER functions: fixed `search_path`, membership/admin checks,
  explicit `GRANT EXECUTE`, no dynamic SQL.
- Webhooks: raw-body signature verification, service-role DB writes, event
  idempotency, amount verification.
- Secrets: service-role and payment keys server-only; `.env.example` is the
  single source of required variables.

## 8. Legacy policy

Root `src/` is reference-only. It must never be deployed; its fake auth/localStorage
flows are not part of the product. `web/` is the only deploy target.

---

## v4 addendum
- **New entities**: coupons/redemptions, partners/allocations, platform settings, notification
  outbox, venue custom domains.
- **New invariants**: coupon discounts are computed/validated in the confirm RPC; reschedule uses the
  same exclusion/advisory constraints and rejects paid price changes; owner archive requires
  owner/manager and no future confirmed bookings; custom domain resolution only for verified rows
  and never bypasses publication; lifecycle jobs change subscription states only; partner allocations
  are records, not transfers.
- **New optional flows (credentials)**: Resend email delivery with outbox fallback, gated phone OTP,
  Razorpay Checkout client that stays pending until webhook verification, custom-domain DNS/TLS.
- **Public additions**: `/explore?view=map`, owner calendar week/month + mobile agenda.
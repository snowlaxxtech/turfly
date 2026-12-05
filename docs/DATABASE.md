# Database

Postgres on Supabase. Migrations are forward-only, applied in alphabetical order.

> Working-tree note (2026-11-03): two candidate migrations are uncommitted and not applied: `20260316000000_pgmq_jobs.sql` and `20260317000000_cashfree_upi_payments.sql`. Do not treat their tables or columns as live until they are reviewed and applied.

1. `supabase/migrations/20250101000000_initial_schema.sql`  -  core tables, enums, bookings + time_range, first reserve_slot (superseded)
2. `supabase/migrations/20260101000000_production_hardening.sql`  -  production tables/columns/RLS/RPCs
3. `supabase/migrations/20260102000000_storage_policies.sql`  -  `venue-images` bucket + policies (objects keyed `venue-images/{venue_id}/{file}`)
4. `supabase/migrations/20260201000000_platform_entitlements.sql`  -  plans, overrides, subscriptions, `venue_is_public`
5. `supabase/migrations/20260202000000_payment_ops.sql`  -  payment accounts, refunds, payout references, webhook idempotency
6. `supabase/migrations/20260301000000_operations_completion.sql`  -  coupons, partners, staff invites, domains, manual bookings, booking events
7. `supabase/migrations/20260302000000_fix_owner_account_trigger.sql`  -  owner account/profile trigger hardening
8. `supabase/migrations/20260303000000_fix_pgcrypto_search_path.sql`  -  pgcrypto search-path fix
9. `supabase/migrations/20260304000000_owner_experience.sql`  -  owner businesses, onboarding drafts, slug reservations, phone verification gate, versioned branding, promotions, availability blocks, RLS hardening
10. `supabase/migrations/20260305000000_owner_admin_host.sql`  -  tenant `/admin` resolver and slug-change guard
11. `supabase/migrations/20260306000000_onboarding_fields.sql`  -  onboarding venue/court fields and `venue_media`
12. `supabase/migrations/20260307000000_owner_notifications.sql`  -  in-app notifications, preferences, delivery attempts, booking triggers, Realtime publication (applied)
13. `supabase/migrations/20260308000000_review_requests.sql`  -  review settings, eligible-player resolver, wa.me request records and suppressions (applied)
14. `supabase/migrations/20260309000000_security_launch_fixes.sql`  -  definer scoping, role-scoped tenant writes, trial subscription RPC and public column grants (applied)
15. `supabase/migrations/20260310000000_fix_promotion_duration_cast.sql` - numeric to integer promotion-duration cast fix
16. `supabase/migrations/20260311000000_privacy_and_legacy_rpc_fixes.sql`  -  owner-status guard, legacy RPC revocation, protected co-owner deletion
17. `supabase/migrations/20260312000000_public_venue_domains.sql`  -  safe verified-domain projection for sitemaps/LLM indexes
18. `supabase/migrations/20260313000000_entitlement_active_venue_limit.sql`  -  max_active_venues enforcement (applied)
19. `supabase/migrations/20260314000000_owner_operations.sql`  -  QR check-in, offline collections, daily closing, cash handovers, staff permission matrix, provider settlement imports (applied)
20. `supabase/migrations/20260315000000_permission_enforcement.sql` - permission-aware RLS, co-owner/first-owner membership, slug attachment RPC, suspended-owner gates, hidden internal views, export_data RPC and access-path indexes (applied)

`supabase/seed.sql` is **development only** (never run on prod).

## Tables

- `profiles` (1:1 `auth.users`; full_name/phone/avatar)
- `platform_roles` (`platform_admin`, `support_agent`)  -  granted only via service role/SQL
- `venues`  -  slug unique, `status` draft/pending_review/approved/rejected/suspended, `starting_price_paise`, `sports[]`, policies, contact, `whatsapp_greeting`
- `venue_members`  -  tenancy role owner/manager/staff/bookings_only, UNIQUE(venue_id,user_id)
- `courts`  -  bookable physical resources, `supported_sports[]`, duration + buffer
- `operating_hours`  -  per venue/court/weekday open/close (`UNIQUE(venue_id, court_id, weekday)`)
- `price_rules`  -  default/weekday/weekend/peak_hours/special_date, precedence scoring in `resolve_booking_price`
- `venue_closures`  -  maintenance/offline blocks (court_id nullable = all courts)
- `booking_holds`  -  10-minute expiring holds (`hold_expires_at`)
- `bookings`  -  `public_code` unique, `time_range` generated TSTZRANGE, exclusion constraint on court overlaps for live statuses, `user_id` to attach owner accounts, opaque `lookup_token_hash`
- `payments`, `refunds`  -  provider ids/status only, idempotency_key
- `venue_payment_accounts`  -  provider account references (never bank credentials)
- `subscriptions`  -  starter/pro, price stored, admin-managed until billing provider live
- `reviews`  -  verified via booking, public read only for approved venues
- `audit_logs`  -  admin actions + manual bookings
- `webhook_events`  -  provider/idempotent event log
- `reserved_slugs` + `RESERVED_SLUGS` in `web/src/lib/slug.ts`  -  tenant namespace protection
- `owner_businesses` / `venue_onboarding_drafts`  -  owner business identity and recoverable eight-step onboarding state
- `venue_slug_reservations` / `venue_slug_history`  -  24-hour reservations, suggestions and auditable slug changes
- `venue_branding_versions`  -  draft/published branding config; public pages read only the published version
- `promotions`  -  time-boxed, court-scoped discounts resolved server-side; booked/blocked slots never qualify
- `booking_events` / `availability_blocks`  -  append-only booking timeline and owner maintenance blocks
- `venue_media`  -  ordered media metadata linked to venues and courts

## Booking invariants (enforced in Postgres)

- Venue must be `approved`; court must belong to that venue and support the sport.
- Slot must lie within opening hours for that weekday, in the future, 15-300 min.
- Overlap protection = exclusion constraint on `bookings (court_id, time_range)` for live statuses + RPC-level checks including holds and closures.
- Holds expire (10 min) and are consumed on use; `expire_stale_holds()`/pg_cron cleans up.
- Price is computed server-side in `resolve_booking_price`; client amount is never trusted.
- Online payment creates `pending_payment` bookings  -  confirmed only via captured webhook.

## Money & time

Money: integer paise (BIGINT). Instants: `timestamptz` stored in UTC; client renders in `Asia/Kolkata` (venues.timezone)  -  the booking UI uses a fixed +05:30 offset assumption which is correct for that zone now, but switch to a tz library when adding non-India venues.

---

## v2 upgrade (migrations 20260201000000, 20260202000000)

**New tables**: `owner_accounts`, `subscription_plans`, `subscription_entitlement_overrides`,
`special_hours`, `venue_favorites`, `expenses`, `staff_invitations`, `support_tickets`.
**New columns**: venues (`amenities`, `social_links`, `seo_*`, `published_at`, `archived_at`,
`theme_color`, `logo_url`), bookings (`applied_rule_id/name`, `pricing_snapshot`,
`payment_expires_at`, `checked_in_at`, `completed_at`, `updated_by`), holds (`amount_paise`,
`applied_rule_id/name`), profiles (notification prefs), subscriptions (`trial_ends_at`,
`grace_until`, `cancelled_at`, status set expanded; plan FK references `subscription_plans`).

**Entitlements**
- `subscription_plans` is the only price/limit source (starter ₹999 / growth ₹1,299 seeded;
  admin-editable via `admin_upsert_plan`).
- `venue_is_entitled(venue)` requires trialing/active, or past_due/grace within grace window.
- `venue_is_public(venue)` = approved **and** entitled **and** active courts at or below the plan/override limit.
  Existing public policies call `venue_is_published`, now an alias of `venue_is_public`.
- `venue_max_courts` honours per-venue/owner overrides; courts trigger enforces only once a venue
  is approved (drafts stay unlimited).
- Admin overrides/status changes are audited; members can only move `draft` to `pending_review`.

**Booking**
- Holds and bookings are both GiST-exclusion constrained on `(court_id, tstzrange)`; hold creation
  takes `pg_advisory_xact_lock(court)` and deletes expired holds first.
- `resolve_booking_price` returns amount + rule id/name; `create_booking_hold` stores the snapshot;
  `confirm_booking_from_hold` copies it. Later rule edits cannot change historic amounts.
- Online bookings are `pending_payment` with `payment_expires_at` (30 min) and become `expired`
  when `expire_stale_holds()` runs. Pay-at-venue confirms instantly.
- `public_venue_day(slug,date)` returns courts/hours/special hours/busy intervals/price rules as
  JSON (no PII) and backs public availability.
- `owner_set_booking_status` / `cancel_own_booking` / `cancel_booking_by_token` own transitions,
  refunds and audit writes. Members cannot update booking money/ownership directly (policy removed).
- Payments: `apply_payment_event` (service-role only) verifies amount/currency, is idempotent per
  `(provider,event_id)`, and only confirms on captured.

**Safe reads**
- `public_venues` view exposes only public fields (no owner ids, internal/review notes, memberships)
  and is the source for marketplace/venue pages + API.
- Ratings/review_count are recomputed by trigger; verified reviews require a completed booking
  owned by the reviewer.

**Indexes**: venue public/city + name/locality trigram, owner, member-user, bookings by
venue/court/customer/payment-expiry, reviews by venue/time, payments provider/order, refunds,
closures, audit, subscriptions public-status, holds expiry.
---

## v4 operations completion (20260301000000)

New tables: `platform_settings` (singleton), `coupons`, `coupon_redemptions`, `partners`,
`partner_allocations`, `notification_outbox`, `venue_domains`.
New booking columns: `coupon_id/code`, `discount_paise`, `rescheduled_at`, `reschedule_count`.

- `confirm_booking_from_hold(..., p_coupon_code default null)` validates an active coupon inside
  the transaction, stores gross/discount/net and a redemption, and keeps the server as price authority.
- `reschedule_booking` re-validates court/hours/future/conflicts under an advisory lock, recomputes the
  price, clears discounts, and rejects paid bookings whose price would change.
- `owner_archive_venue` requires owner/manager role, forbids future confirmed bookings, and sets
  `archived` (enum value added) so public reads stop while historic data remains.
- `run_subscription_lifecycle` moves lapsed subscriptions trialing/active -> past_due -> suspended ->
  expired using `platform_settings.grace_days`; bookings are untouched. Intended for a daily job.
- `platform_settings` is admin-writable via audited RPC; `admin_verify_venue_domain` verifies custom
  domains; `resolve_venue_domain(host)` is the anon-safe resolver used by middleware.
- Partner allocations are generated/updated by a trigger for confirmed bookings and voided on cancel;
  they are calculations, never bank transfers.
- Coupon RLS: venue members manage coupons; guests can only exercise a coupon through the booking RPC.
- Domain RLS: public can read verified rows; members manage their domains; admin verifies.
- Outbox is admin-readable only; service-role writes provider results.

---

## v5 owner operations (20260315)

New tables: `booking_qr_tokens`, `check_ins`, `offline_collections`,
`daily_closings`, `cash_handovers`, `venue_permissions`, `settlements`.

- `booking_qr_tokens` - SHA-256 hash of the raw 32-byte token, one row per booking.
  Raw tokens are only returned by `issue_booking_qr()`; they are never stored or logged.
  Reissue replaces the hash, so the previous credential stops working immediately.
  Credential lifetime is `bookings.ends_at + 24 hours`.
- `check_ins` - one row per booking (`UNIQUE(booking_id)`); only written by
  `check_in_booking()`. Check-in opens 60 minutes before the start and closes at
  `GREATEST(starts_at + 60 minutes, ends_at)`. Duplicate scans return the existing
  row with `duplicate = true` instead of creating another row.
- `offline_collections` - cash/UPI/card/other collections, with a partial unique
  index on `(venue_id, idempotency_key)`. Collection amounts are validated against
  the booking outstanding balance. `bookings.total_amount_paise` is never changed;
  a partial collection leaves `payment_status = 'pay_at_venue'`, and a full
  collection sets `payment_status = 'paid'`.
- `daily_closings` - `UNIQUE(venue_id, business_date)` in the venue timezone.
  `expected_cash_paise` = cash offline collections minus expenses whose
  `paid_via` contains `cash`. The `totals` JSON also records UPI/card/other
  collections, captured online payments, refunds, all expenses, booking totals,
  outstanding balances, approved cash handovers, and
  `provider_settlements_included = false`. Approved closings are immutable through
  `close_day()`.
- `cash_handovers` - requested/approved/rejected cash movement between venue users.
  The target must be an owner/manager; owners/managers decide, and nobody can
  decide their own request.
- `venue_permissions` - `PRIMARY KEY (venue_id, user_id, permission)`, with
  `granted` overrides. Owner always has every permission; manager defaults to all;
  staff are explicit-only; `bookings_only` defaults to `view_bookings`,
  `manage_bookings`, `check_in`, `mark_collected`. Revoked membership always
  returns false. Only an owner (or platform admin) may grant `refund` or
  `manage_staff` to a `bookings_only` account.
- `settlements` - provider import-only. No client grants or RPCs; no money
  movement or provider settlement is inferred by `close_day()`.
- `bookings.checked_in_at` and `bookings.completed_at` already existed from
  20260201 and are used by check-in and status hardening; no schema change was
  needed.

### RPC signatures (all followed by grants)

```sql
public.has_venue_permission(p_venue_id uuid, p_permission text) returns boolean
public.set_staff_permission(p_venue_id uuid, p_user_id uuid, p_permission text, p_granted boolean) returns jsonb
public.list_staff_permissions(p_venue_id uuid) returns jsonb
public.issue_booking_qr(p_booking_id uuid) returns jsonb
public.check_in_booking(p_token text) returns jsonb
public.booking_payment_summary(p_booking_id uuid) returns jsonb
public.record_offline_collection(p_booking_id uuid, p_amount_paise bigint, p_method text, p_note text default null, p_idempotency_key text default null) returns jsonb
public.close_day(p_venue_id uuid, p_date date, p_actual_cash_paise bigint, p_note text default null) returns jsonb
public.approve_daily_closing(p_closing_id uuid) returns jsonb
public.request_cash_handover(p_venue_id uuid, p_amount_paise bigint, p_to_user uuid, p_note text default null) returns jsonb
public.decide_cash_handover(p_handover_id uuid, p_approve boolean, p_note text default null) returns jsonb
public.venue_operations_summary(p_venue_id uuid, p_date date default null) returns jsonb
```

All are `SECURITY DEFINER` with a fixed search path. Client RPCs are granted to
`authenticated` (plus `service_role`); anon has no execute grant. QR/check-in and
finance tables have no anon/authenticated table grants; `venue_permissions` grants
read/write to authenticated with RLS (staff may read only their own rows) and the
audited `set_staff_permission()` is the canonical write path. A guard trigger
prevents direct writes from bypassing target/owner/refund rules.

`owner_set_booking_status()` was hardened in this migration: check-in requires
`check_in`, completion/confirmation/expiry require `manage_bookings`, cancellation
and no-show require `cancel_bookings`, and a paid venue cancellation also requires
`refund`. UI/server actions must still re-check the effective permission before
calling these RPCs.

### Known limitations (documented, not hidden)

- Partial payments remain represented by `payment_status = 'pay_at_venue'` because
  the existing enum has no `partially_paid` value.
- `_daily_totals()` dates captured online payments by `payments.created_at`, not a
  provider capture timestamp (the table has no separate captured_at).
- Cash refunds cannot be derived from `refunds` (it links only to provider
  payments). Provider refunds are reported in totals; expected cash excludes them.
- Provider settlements are import-only and are not used for expected cash. A
  verified importer and reconciliation workflow are still external.
- `bookings_only` defaults are intentionally operational only; `cancel_bookings`,
  `refund`, `view_finance`, pricing, website, staff, export, reviews and
  notification permissions require explicit grants.
- `reschedule_booking()`, `create_manual_booking()` and `create_closure()` now
  require `manage_bookings` at the database level (closures also require
  `manage_resources`). Server actions still re-check the effective permission.
  Website and staff write paths keep role RLS and must re-check the permission
  matrix in the server layer.
- Cash handovers are request/approval records; their amount is not validated
  against computed cash-on-hand. Approval is an audited human decision, not a
  payment movement.

---

## v6 permission enforcement (20260315)

Forward-only migration `20260315000000_permission_enforcement.sql` closes the
audited permission/ownership gaps without changing the earlier RPC contracts.

**Permission-aware RLS**
- `bookings_select` requires `view_bookings` or `manage_bookings` for venue
  users; the customer's own `user_id = auth.uid()` row remains readable.
- `booking_holds` has a SELECT policy for `view_bookings`/`manage_bookings`,
  owner/manager or platform admin so the owner calendar can see held slots.
- `payments` and `refunds` require `view_finance`;
  `booking_events` requires `view_bookings`.
- `staff_invitations` is owner/manager or the invitee email;
  `subscriptions` is owner/manager or `view_finance`;
  `support_tickets` is self, owner/manager or admin;
  `venue_members` is self, owner/manager or admin.
- `price_rules` writes require `manage_pricing`; `operating_hours`,
  `special_hours` and `venue_closures` writes require `manage_resources`.
- `create_manual_booking`, `reschedule_booking` and `create_closure` enforce
  `manage_bookings` in the database (closures additionally require
  `manage_resources`).

**Ownership, slugs and accounts**
- A `venue_members.role = 'owner'` row now receives the full permission matrix.
- The venue creator can insert the first owner membership; managers can add
  operational staff but cannot grant owner.
- `attach_slug_reservation(p_slug text, p_venue_id uuid) returns jsonb` links an
  owner-held reservation to the matching venue. Direct INSERT/UPDATE/DELETE on
  `venue_slug_reservations` is revoked. The onboarding action must call this RPC
  after creating the venue; the previous direct update is now a hard permission
  error rather than a silent no-op.
- `owner_account_active(uuid)` returns false only for an explicit
  `owner_accounts.status = 'suspended'` row. `has_venue_membership`,
  `_venue_permission_for` and `venue_is_public` respect it: a suspended owner
  loses tenant access and public publication until reactivated.

**Boundaries and exports**
- `pending_online_payments` is `security_invoker` and has no anon/authenticated
  grants; `business_members` is revoked from anon/authenticated.
- `availability_blocks` no longer grants `created_by` to anon/authenticated.
- `has_venue_membership(venue, user)` now answers only for the caller or a
  platform admin, removing the arbitrary-user membership oracle.
- `venue_is_entitled` and `venue_max_courts` are no longer anon-executable;
  `venue_is_public` remains anon-safe.
- `export_venue_bookings(p_venue_id uuid, p_from date, p_to date) returns jsonb`
  requires `export_data` (or platform admin), returns only the requested venue
  and date range, and writes an audit row. The existing CSV route still reads
  `bookings` directly; it must switch to this RPC (or pre-check
  `has_venue_permission(..., 'export_data')`) as a frontend follow-up.

**Indexes (non-concurrent, transactional)**
- `venue_permissions(user_id, venue_id, permission) WHERE granted`
- `bookings(venue_id, status, starts_at DESC)`
- `booking_holds(venue_id, hold_expires_at)`
- `payments(booking_id, status)`
- `review_requests(venue_id, normalize_review_phone(customer_phone), created_at DESC)`
- `cash_handovers(venue_id, decided_at) WHERE status = 'approved' AND decided_at IS NOT NULL`
- `audit_logs(created_at DESC)`
- `staff_invitations(venue_id, created_at DESC)`

Legacy role-only policies (for example some website/staff settings) still use
`has_venue_role`; permission-gated data paths and the public publication gate are
the enforced boundary for suspension. Server actions must continue to re-check
membership, platform-admin claims and effective permissions.

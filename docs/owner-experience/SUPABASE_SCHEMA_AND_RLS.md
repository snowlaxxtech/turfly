# Supabase schema and RLS

> Historical design and audit note: this file predates later owner operations, permission, theming and onboarding work. Status tables and gap lists may be out of date. Current status is in `docs/PROGRESS.md` and `docs/STATUS_AND_HANDOFF.md`.

Database: Supabase Postgres. Migrations are forward-only in
`supabase/migrations/`; never rewrite an applied migration. The product reads
through Supabase clients; public availability and all booking mutations use
SECURITY DEFINER RPCs.

Legend: **IT** implemented · **CR** credentials required · **DNS** manual
DNS/provider approval · **NI** not implemented.

## Core entities

| Entity | Purpose | Key invariant |
|---|---|---|
| `profiles` | Auth-linked person | 1:1 `auth.users` |
| `platform_roles` | Admin/support claims | Never grantable at signup |
| `owner_accounts` | Business profile | 1:1 user; no separate business id |
| `venues` | Location and public site config | Unique slug, status enum |
| `venue_members` | Access | `(venue_id,user_id)` unique |
| `courts` | Bookable inventory | Supports many sports |
| `operating_hours` / `special_hours` | Availability windows | Venue or court scoped |
| `price_rules` | Deterministic pricing | Court > venue, type, priority |
| `booking_holds` | 10-minute inventory hold | Exclusion constrained |
| `bookings` | Confirmed/held inventory | Price snapshot, exclusion |
| `venue_closures` | Maintenance blocks | Court or all courts |
| `payments` / `refunds` | Provider money records | Webhook-managed |
| `subscriptions` | Per-venue plan | Entitlement inputs |
| `subscription_plans` | Plan data | Prices are data |
| `subscription_entitlement_overrides` | Admin grants | Expiring, audited |
| `venue_domains` | Custom hosts | Verified rows only resolve |
| `coupons` / `coupon_redemptions` | Booking discounts | Per-venue unique code |
| `reviews` | Verified reviews | One per completed booking |
| `staff_invitations` | Staff onboarding | Token hash, 7-day expiry |
| `expenses`, `partners`, `partner_allocations` | Operations | No payouts |
| `support_tickets`, `audit_logs`, `notification_outbox` | Operations | Admin/service writes |

Missing versus the master model: `owner_businesses`, `business_members`,
`venue_onboarding_drafts`, `venue_media`, `venue_branding_versions`, `sports`
(as a table), `court_sports`, `promotions`, `customers` (derived), and a
first-class `venue status history`. These are **NI**.

## Enumerations

- Venue: `draft | pending_review | approved | rejected | suspended | archived`.
- Booking: `held | pending_payment | confirmed | checked_in | completed |
  cancelled_by_customer | cancelled_by_venue | expired | no_show`.
- Payment: `pending | paid | failed | refunded | pay_at_venue`.
- Role: `owner | manager | staff | bookings_only`.
- Subscription: `trialing | active | past_due | grace | suspended | cancelled |
  expired`.
- Domain: `pending | verified | rejected`.

## RLS matrix

| Data | Anonymous | Venue member | Customer | Platform admin |
|---|---|---|---|---|
| Public venue fields | Published only via `public_venues` | Own venues | Published only | All |
| Courts/hours/rules | Published venue only | Own venue | Published only | All |
| Bookings | No PII; RPC availability only | Own venue rows | Own bookings | All |
| Booking holds | RPC only | Delete own venue holds | No direct insert | All |
| Members | No | Own venue | No | All |
| Subscriptions | No | Read own venue | No | Write |
| Coupons | No | Own venue | No | All |
| Payments/refunds | No | Read own venue | Booking status only | All |
| Reviews | Public rows | Reply own venue | Insert own completed | All |
| Staff invites | No | Own venue | No | All |
| Domains | Verified rows only | Own venue manage | No | Verify |
| Audit logs | No | No direct read | No | Read/insert |
| Profiles | No | Self | Self | Self |

The matrix describes read scope. Booking, hold, cancellation, reschedule,
closure and status changes are RPC-only; direct `bookings` inserts are denied.
Public venue reads use `public_venues` (`security_invoker=true`) filtered by
`venue_is_public`. `venues_public_read` also allows members and admins to see
non-public rows for preview.

## High-risk policies and gaps

1. **Storage is public-read.** The `venue-images` bucket is public. Draft
   uploads can be fetched by URL before publication. Membership gates
   upload/update/delete by the first path segment, but not read.
2. **Venue update is membership-wide.** Any member can update venue fields
   except admin-only fields blocked by trigger. Staff roles are not separated.
3. **Staff invites are membership-wide.** `bookings_only` can invite staff
   through RLS; the server action does not check role.
4. **Domains expose rows to anon.** The verified-only policy still returns
   `verification_token` and `created_by`; narrow the projection or move it to a
   view.
5. **Customer CRM is derived.** There is no consent-aware customer table;
   owners read booking PII for their own venue. Do not add marketing sends
   without consent.
6. **Cancellation/refund** creates a refund record but does not execute a bank
   transfer. Payouts are out of scope.
7. **Domain verification** and custom-domain TLS are manual.

## Server-authoritative functions

`create_booking_hold`, `confirm_booking_from_hold`, `create_manual_booking`,
`create_closure`, `owner_set_booking_status`, `reschedule_booking`,
`cancel_own_booking`, `cancel_booking_by_token`, `public_venue_day`,
`resolve_booking_price`, `venue_is_public`, `owner_entitlements`,
`accept_staff_invitation`, `admin_set_venue_status`, `admin_set_subscription`,
`admin_verify_venue_domain`. All fix `search_path`, check membership/admin or
publication, and have explicit grants.

## Storage

Bucket `venue-images`, object path `{venue_id}/{uuid}.{ext}`. Public read,
member write/update/delete. Client uploads max 5 MB and image MIME only; server
policy verifies path membership, not MIME. No thumbnails, virus scanning, EXIF
stripping, or signed draft URLs.

## Migrations

```text
20250101000000_initial_schema.sql
20260101000000_production_hardening.sql
20260102000000_storage_policies.sql
20260201000000_platform_entitlements.sql
20260202000000_payment_ops.sql
20260301000000_operations_completion.sql
20260302000000_fix_owner_account_trigger.sql
20260303000000_fix_pgcrypto_search_path.sql
```

Apply in order to a staging project, run `supabase test db`/RLS specs, then
production. Schedule `expire_stale_holds()` every minute and
`run_subscription_lifecycle()` daily (pg_cron or host cron)  -  **CR**.

## Verification limits

SQL/RLS specs are authored but not executed in this environment (no Supabase
CLI/Docker). The recorded live DB smoke suite is not a substitute for a
staging apply. Never include service-role keys, database passwords, or full
connection URLs in docs or screenshots.

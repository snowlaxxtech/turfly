# Multi-venue management

> Historical design and audit note: this file predates later owner operations, permission, theming and onboarding work. Status tables and gap lists may be out of date. Current status is in `docs/PROGRESS.md` and `docs/STATUS_AND_HANDOFF.md`.

Turfly supports multiple venues per signed-in owner, multiple courts per venue,
and membership-based staff access. The business layer is shallow: there is no
separate business entity shared by several users.

Legend: **IT** implemented · **CR** credentials required · **DNS** manual
DNS/provider approval · **NI** not implemented.

## Entity separation

| Layer | Table | Key relationship | Notes |
|---|---|---|---|
| Account | `profiles` | 1:1 `auth.users` | Player/owner identity |
| Business profile | `owner_accounts` | 1:1 `auth.users` | Name, type, billing email, phone |
| Venue | `venues` | `owner_user_id → auth.users` | No `business_id` column |
| Court/resource | `courts` | `venue_id` | Individually bookable inventory |
| Membership | `venue_members` | `(venue_id, user_id)` | Roles below |
| Subscription | `subscriptions` | `venue_id` | Plan is per venue |
| Staff invite | `staff_invitations` | `venue_id` + email | Token hash, 7-day expiry |

Because `owner_accounts` is keyed by user, two co-owners cannot share one
business profile, and a venue cannot belong to a business independent of its
`owner_user_id`. **A true business → locations → resources model is NI.**

## Membership roles

`venue_role`: `owner`, `manager`, `staff`, `bookings_only`.

- Owners can be added only by an existing owner; the last owner cannot be removed.
- Managers can add/remove members except granting owner.
- All members pass `has_venue_membership`; database guards restrict owner
  changes and last-owner removal.
- The UI currently shows the same navigation and most write forms to every role.
- `bookings_only` is not prevented from editing settings, website, staff or
  expenses. Role-scoped server actions are **NI**.

Acceptance flow: owner invites an email and role; the server creates a SHA-256
token hash and returns a copyable `/staff/accept?token=...` link. Email delivery
is optional via Resend (**CR**); without it the owner shares the link manually.
Acceptance calls `accept_staff_invitation`, checks the token hash, pending
status, expiry and that the signed-in Auth email matches the invited email,
then inserts the membership and marks the invitation accepted. There is no
revoke/disable UI and no role-edit UI.

## Plan entitlements

Plans live in `subscription_plans`, seeded as:

| Plan | Price | Courts | Active venues | Trial |
|---|---|---|---|---|
| Starter | INR 999/mo | 3 | 1 | 14 days |
| Growth | INR 1,299/mo | 10 | 1 | 14 days |

Prices and limits are data, not hardcoded client checks. A court insert trigger
enforces `max_courts` plus an active override. `venue_is_public` enforces:

- venue `approved`;
- subscription `trialing|active`, or `past_due|grace` within the grace window;
- active courts within the plan/override limit.

Drafts are unlimited. Admin approval never bypasses entitlement. A lapsed
subscription hides the public page but preserves bookings and owner access.

Gap: `max_active_venues` is displayed by `owner_entitlements` and in the owner
plan copy, but `venue_is_public` does not rank or cap the number of published
venues. Do not claim the active-venue allowance is enforced until SQL enforces
it.

Billing is manual during beta: owners request a plan change, which opens a
support ticket. No card charge, invoice, GST document, payout or recurring
billing exists (**NI**).

## Cross-venue owner experience

`/owner/dashboard` aggregates memberships into venue count, today’s bookings,
today’s booked value and collectable value. It lists venues and upcoming
bookings across all memberships. `/owner/venues` lists each venue with status and
plan. The venue workspace has a header dropdown and sidebar list for switching.

There is no business-level grouping, combined occupancy trend, per-location P&L,
or staff assignment matrix. The aggregation is a convenience over memberships,
not a business analytics product.

## Resource separation

Each court is its own inventory. A physical court shared by football and cricket
must be one court with multiple `supported_sports`; creating two court rows for
the same physical surface permits double-booking. The wizard does not detect
this duplication.

Operating hours and price rules may be venue-wide or court-specific. Bookings,
holds and closures always key on court and time, so plans can be per venue while
inventory remains per court.

## Multi-venue publication

Each venue needs its own unique slug and its own subscription row. An owner with
three locations has three slugs, three public pages, three calendars and three
subscription records. A single payment beneficiary across locations is a future
billing decision; no sharing logic exists.

## Required next steps

1. Introduce `businesses` and `business_members`; move venues under a business.
2. Enforce `max_active_venues` in the publication predicate.
3. Add role-scoped navigation and server actions.
4. Add invitation revoke, role edit, and access audit views.
5. Add business-level analytics only when business ids exist.
6. Add a clear duplicate-resource warning in court setup.

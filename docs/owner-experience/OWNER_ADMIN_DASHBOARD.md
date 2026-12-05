# Owner admin dashboard

> Historical design and audit note: this file predates later owner operations, permission, theming and onboarding work. Status tables and gap lists may be out of date. Current status is in `docs/PROGRESS.md` and `docs/STATUS_AND_HANDOFF.md`.

The owner console currently lives on the root domain under `/owner`. The
requested `https://<venue-slug>.<ROOT_DOMAIN>/admin` experience does not exist.

Legend: **IT** implemented · **CR** credentials required · **DNS** manual
DNS/provider approval · **NI** not implemented.

## Implemented routes

| Route | Purpose | State |
|---|---|---|
| `/owner/login` | Owner sign-in | **IT** |
| `/owner/dashboard` | Cross-venue overview | **IT** |
| `/owner/venues` | Venue cards, plan state, archive | **IT** |
| `/owner/venues/new` | Draft wizard | **IT** |
| `/owner/venues/[id]/calendar` | Day/week/month calendar | **IT** |
| `/owner/venues/[id]/bookings` | Search, status, reschedule | **IT** |
| `/owner/venues/[id]/customers` | Booking-derived CRM | **IT** |
| `/owner/venues/[id]/pricing` | Price rules | **IT** |
| `/owner/venues/[id]/coupons` | Coupon engine | **IT** |
| `/owner/venues/[id]/photos` | Cover/gallery | **IT** |
| `/owner/venues/[id]/website` | Brand/SEO/domain/QR | **IT** |
| `/owner/venues/[id]/staff` | Invitations/members | **IT** |
| `/owner/venues/[id]/reports` | 30-day aggregates/CSV | **IT** |
| `/owner/subscription` | Plans, entitlements, request change | **IT** |

Also present: expenses, partners, payments, reviews and settings. Some are
placeholders or read-only; see the relevant docs.

## Venue-subdomain `/admin`

**NI.** `middleware.ts` rewrites `<slug>.ROOT_DOMAIN/admin` to
`/t/<slug>/admin`. No `app/t/[slug]/admin` route exists, so the result is a 404.
`/admin/login` is similarly rewritten and missing. The root `/admin` route
redirects to the platform-admin console, not a venue workspace.

To implement safely:

1. Resolve the hostname to one venue, never trust the host alone.
2. Read the Supabase session on that host.
3. If absent, redirect to a login route with an absolute, allowlisted return URL.
4. On login, verify `venue_members` membership for the resolved venue.
5. Show access denied to authenticated non-members.
6. Allow a venue switcher only across memberships.
7. Re-check membership on every server action and RPC; UI hiding is not auth.

The current host-only cookies mean a root-domain login is not available on the
venue host. Either keep per-host login or deliberately adopt a parent-domain
cookie after a security review. Do not silently set `Domain=.ROOT_DOMAIN`.

## Auth return URL

**IT (relative) / NI (cross-host).** Guards redirect to
`/owner/login?next=<encoded current path>`. `safeRedirect` accepts only a
single-slash path and rejects `//host` or absolute URLs. This prevents open
redirects but cannot express “return to `https://slug.example.com/admin`”.
Without `next`, the shared sign-in action falls back to `/account`, not the
owner dashboard. A subdomain admin login needs an allowlisted absolute return
target validated against the configured root domain.

## Membership and authorization

`requireVenueAccess(venueId, nextPath)` requires a session, then finds a
membership in `venue_members`; otherwise it redirects to the dashboard with
`access_denied`. `requireOwner` only requires a session and is used by the
cross-venue dashboard. The database independently enforces membership through
RLS and RPC checks.

Gaps: all member roles see all navigation and most write forms. `bookings_only`
is not prevented from editing venue settings or inviting staff. The UI does not
hide owner-only payment, plan or staff controls by role. Treat role labels as
labels until server actions enforce them.

## Mobile navigation

**IT (partial).** Desktop shows a 248 px sidebar. Mobile opens the same sidebar
in a sheet from a menu button, with 40-44 px controls and a sticky header.
There is no bottom navigation, no agenda-first calendar default beyond the day
view, and no filter bottom sheet.

Current strengths: full-width content, horizontally scrollable slot strips,
responsive booking cards, large primary buttons, visible focus rings, and
`prefers-reduced-motion` handling. Known issues: long venue names truncate,
sidebar lists 14 destinations, and the calendar does not expose a persistent
legend on the smallest screens.

## Dashboard content

The overview uses real aggregates: venue counts, today’s bookings and value,
awaiting payment, upcoming bookings, per-venue plan state. It does not fabricate
charts. Quick actions link to calendar, new venue, website share and plans.

Missing: paid vs collected vs outstanding breakdown, occupancy trend, recent
activity feed, resource performance, QR check-in, and a revenue chart with real
history.

## Acceptance

- `/admin` on a venue host renders the correct venue or a designed 404.
- Unauthenticated access redirects to login and returns to the same venue host.
- A member of venue A cannot open venue B by changing the slug.
- Staff see only permitted actions; server actions reject forbidden roles.
- Mobile navigation reaches calendar, bookings, manual booking and website in
  no more than two taps.
- Every async section has loading, empty, error/retry and success states.

# Security model

## Sessions & auth
- Cookie-based Supabase sessions via `@supabase/ssr`; refresh handled in `web/src/middleware.ts` (`supabase.auth.getUser()`, which validates the JWT cryptographically against the project's key).
- Browsers never see service credentials; the anon key is the only public token and grants only what RLS allows.
- Platform admin flags live in `platform_roles`, written only from migrations/service-role actions; no self-service path grants admin.
- Ownership is **membership-based**, not role-switch based; deleting membership removes access everywhere.

## Server-side authorization
- Every protected page starts with a guard (`requireUser/requireOwner/requireVenueAccess/requirePlatformAdmin`) which validates session + DB membership; UI hiding is cosmetic only.
- Every mutation goes through a server action or route handler that re-validates relevant claims and uses Zod for input shapes (`venue-actions.ts`, `admin-actions.ts`, `api/bookings`).

## Row Level Security
- Enabled on every exposed table. Highlights:
  - Public reads (venues/courts/hours/price_rules/reviews) require the parent venue to be `approved` (`venue_is_published`), plus `is_active` flags.
  - Members (owner/manager/staff) get CRUD only within `has_venue_membership(venue_id, uid)`  -  includes parent ownership and membership checks, so id-swapping across tenants fails.
  - Bookings: select limited to own user or venue members; **insert is forbidden** from clients (RPC-only).
  - Holds can only be created by the `create_booking_hold` RPC (prevents slot-flooding DoS by anonymous clients).
  - Payments/refunds/subscriptions/payment accounts/webhook events/audit logs are not publicly readable.
- `revoke`-first grant strategy: explicit `GRANT` statements after a `REVOKE ALL ... FROM PUBLIC`.

## Input & abuse
- Zod schema validation on booking, profile, venue inputs; money decimals not accepted (paise integer).
- Rate limiting on booking creation (`10/min/IP`, fixed-window; swap to a distributed limiter for multi-instance).
- Uploads: the `venue-images` storage policy restricts writes to authenticated members of the tenant path (`venue-images/{venue_id}/...`).
- No PII in logs; audit log keeps actions + non-sensitive ids/metadata; secrets never logged.

## Guest privacy
- Payment/lookup/confirmation pages rely on an opaque random token returned at booking time; `public_code` alone reveals only non-PII status (`check_booking_status`), never PII (`lookup_booking_secure` requires the full token, hashed compare).

## Known limitations
- Rate limiter is per-instance (documented).
- Single timezone validation uses +05:30 fixed offset (correct for India now).
- The legacy prototype under `src/` is NOT part of the production app and must not be deployed.

---

## v2 hardening (audit-driven)

- Migration ordering bug fixed: all `GRANT EXECUTE` now run after function definitions.
- Guests read availability **only** through `public_venue_day` (SECURITY DEFINER, no PII); the
  `bookings`/`holds` tables remain closed to anon.
- Member self-approval blocked by trigger: members may only `draft → pending_review`; `verified`,
  `featured`, rating, review notes, published_at and status changes require platform admin/service.
- Venue INSERT must be `draft` with `verified=false`, `featured=false`, and a non-reserved slug.
- Staff escalation closed: only owner/manager may add members; only owners may grant `owner`;
  last-owner deletion blocked; role changes audited/guarded.
- Booking money/ownership cannot be edited by members (policy removed); status flows through audited
  RPCs. Audit log inserts are admin-only; regular users cannot forge entries.
- Reviews must be tied to the reviewer’s completed booking for that venue; ratings derive from
  public reviews only.
- Public queries use the `public_venues` view; no `select('*')` on venues for public pages.
- Webhooks: raw-body HMAC verification, service-role client (`SUPABASE_SERVICE_ROLE_KEY`,
  server-only), idempotent event table, amount/currency verification; redirects never mark paid.
- Storage: bucket `venue-images`; objects must be `{venue_id}/{file}`, membership checked in policy;
  client uploads validate image MIME and ≤5 MB.
- API v1: Zod validation, max page sizes, sort allowlist, cursor pagination, rate limits on
  availability/holds/bookings, no client-supplied ids/amounts trusted.
- Subscription publication predicate is enforced in Postgres and re-evaluated on every read;
  lapsed plans hide pages but preserve bookings/customer access.
---

## v4 additions

- Coupon validation happens inside the SECURITY DEFINER booking RPC (never client-side); redemption is
  recorded atomically and counts against limits.
- Reschedule uses a court advisory lock + conflict checks, never trusts client price, and rejects paid
  bookings when the new price differs (cancel/rebook instead of silent under/overcharge).
- Owner archive is role-checked and blocked while future confirmed bookings exist.
- `run_subscription_lifecycle` is limited to platform admins/service role and is audited; it only changes
  subscription status (no data deletion).
- Custom domains: only `verified` rows resolve; the mapping RPC returns a slug (non-sensitive) and the
  venue page still enforces publication/entitlement. DNS/TLS changes remain human-approved.
- Platform settings are admin-only; environment secrets are never rendered.
- Email outbox records delivery attempts; without provider credentials, the UI explicitly falls back
  to a copyable staff-invite link instead of claiming delivery.
- Phone OTP is disabled unless explicitly enabled and configured in Supabase Auth; no simulated codes.
- Online checkout is generated from server orders and remains pending until the verified webhook;
  the browser callback never marks a booking paid.

---

## v5 hardening (CSP nonces, HttpOnly auth cookies, short JWT & RLS)

- **Enforced Content Security Policy (`Content-Security-Policy`):** Upgraded from report-only to enforced CSP across `web/src/lib/security/headers.js` and `web/src/middleware.ts`. Interactive, authenticated, checkout, owner, admin, and API routes receive a fresh per-request cryptographic nonce (`'nonce-<value>' 'strict-dynamic'`) with zero `'unsafe-inline'` in `script-src`; GTM initialization loads from static `/gtm-init.js`.
- **HttpOnly, Secure, SameSite=Lax Auth Cookies:** All Supabase SSR server actions, route handlers, and middleware force `httpOnly: true`, `sameSite: 'lax'`, and `secure: true` in production (`web/src/lib/supabase/cookie-options.ts`, `clients.ts`, `middleware.ts`). Browser-side session reads were removed (`LivePreviewOnboarding` uses `/api/auth/session`; `NotificationBell` polls `/api/owner/notifications`), keeping session JWTs invisible to `document.cookie`.
- **Short JWT Lifetime & Defense-in-Depth RLS:** Configure Supabase Dashboard → `Authentication → Settings → JWT Expiry = 3600` (1 hour) with Refresh Token Rotation enabled. Owner API routes (`/api/owner/notifications`, `/api/v1/owner/bookings`, etc.) explicitly re-verify `venue_members` membership server-side on top of Postgres RLS.
- **Public Stack Headers:** Standard headers (`server: Vercel`, `x-matched-path`, `NEXT_PUBLIC_SUPABASE_URL`) are intentionally treated as public; security relies on strong authentication, HttpOnly cookies, CSP nonces, and Postgres RLS rather than obscurity.

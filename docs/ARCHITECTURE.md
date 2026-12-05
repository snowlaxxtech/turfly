# Turfly Architecture

Target design: `docs/architecture/TURFLY_TARGET_ARCHITECTURE.md`, with tenant, booking, payment, realtime and caching documents in the same directory. This file describes the current runtime.

## Runtime

- Next.js 15 App Router in `web/` on Vercel.
- Supabase Postgres/Auth/Storage/Realtime; all schema changes are forward-only in `supabase/migrations/`.
- Server components render public and owner pages; server actions/route handlers enforce auth, membership and validation.
- Middleware resolves the host: main marketplace, `*.ROOT_DOMAIN` venue hosts, verified custom domains and tenant `/admin`.

## Host resolution

1. `ROOT_DOMAIN`/`NEXT_PUBLIC_ROOT_DOMAIN`, falling back to the app hostname without `www`.
2. One subdomain label maps to a venue slug; reserved labels never resolve.
3. Verified custom domains resolve through `resolve_venue_domain`.
4. Tenant root rewrites to `/t/[slug]`; tenant `/admin` rewrites to `/tenant-admin`; SEO endpoints are passed through.
5. Refreshed Supabase cookies are copied to every rewrite response.

## Public surface

- `/` marketplace, `/explore`, `/turfs`, `/sports`, `/sports/[sport]`.
- `/t/[slug]` public venue site; `/t/[slug]/policies`; `/t/[slug]/book` redirects to the live booking section; `/venues/[slug]` redirects to the canonical page.
- Per-venue metadata, canonical, OG/Twitter, JSON-LD and OG image.
- `/sitemap.xml`, `/robots.txt`, `/llms.txt`, `/llms-full.txt`; machine-readable output is host-aware.

## Booking truth

- Availability comes from `public_venue_day` (no PII).
- Prices resolve in SQL and mirror in the TypeScript preview; holds and bookings use `tstzrange` + exclusion constraints.
- Promotions are server-resolved and never discount blocked/booked inventory.
- Payment redirects are not confirmation; webhooks are idempotent and service-role only.

## Owner surface

- Auth: Supabase email/password, optional Google (flag), mandatory confirmed phone for submit/publish.
- Onboarding drafts are recoverable; venue creation starts a starter trial through `start_venue_trial`.
- Venue workspace: calendar, bookings, customers, pricing, promotions, reports, expenses, reviews, review requests, staff, website, photos, payments, settings.
- Notifications: in-app table/outbox trigger, bell/inbox/preferences; Realtime with polling fallback.
- Review requests: per-venue Google link, SQL eligibility, atomic `link_opened` record, `wa.me` link. Status never claims delivery.

## Admin surface

Platform admin pages under `/platform-admin`, tenant `/admin` resolves to the owner workspace. Approval, entitlements, domains, support, plans, payments/refunds and audit surfaces exist; several are read-only pending provider work.

## Data and security

- Tenant tables use RLS; `SECURITY DEFINER` helpers have fixed `search_path`.
- Guest personal data must never appear in public views/APIs; public venue reads use safe projections.
- Notification/review tables add recipient/venue-scoped RLS and no client inserts.
- Secrets remain server-only; no credentials are committed.

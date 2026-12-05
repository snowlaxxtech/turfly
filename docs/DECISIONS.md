# Architecture Decisions

## ADR-001  -  Keep the existing Next.js + Supabase stack

Use the current `web/` app and forward-only migrations. Do not rebuild the legacy Vite prototype or introduce a parallel backend.

## ADR-002  -  Host-aware SEO endpoints instead of one static sitemap

`/sitemap.xml`, `/robots.txt`, `/llms.txt` and `/llms-full.txt` are dynamic route handlers. They derive the canonical host from request headers and only expose venues in `public_venues`. Each subdomain/custom domain therefore serves its own machine-readable identity.

## ADR-003  -  Marketplace and subdomain canonicals are self-referential

`/t/[slug]` canonicals itself on the main domain; a venue subdomain/custom domain canonicals its own home. Both remain indexable; JSON-LD identifies the venue. This preserves marketplace discovery and owner-brand discovery without redirecting one into the other.

## ADR-004  -  Notifications use an in-transaction trigger + outbox table

Booking state changes insert `notifications` rows in the same transaction. This prevents a rolled-back booking from producing a notification. Recipients are resolved in SQL; clients cannot choose recipients. Email delivery can consume `notification_deliveries` later.

## ADR-005  -  Review requests are owner-mediated `wa.me`

Turfly never claims a WhatsApp message was delivered. It records `link_opened` atomically after eligibility checks and opens a prefilled `wa.me` link. A future WhatsApp Business adapter is feature-gated.

## ADR-006  -  No direct client subscription insert

Owners cannot write `subscriptions`. `start_venue_trial` is a narrowly scoped SECURITY DEFINER RPC requiring venue ownership. This removes the launch blocker while keeping entitlement writes server-controlled.

## ADR-007  -  Promotions are computed server-side only

Availability resolves active promotions and discounts before display; booking RPCs re-resolve the amount. Client price/status is never authoritative.

## ADR-008  -  Provider credentials are explicit boundaries

SMS, Google OAuth, SMTP, Razorpay, WhatsApp Business and DNS/TLS stay disabled or return honest configuration errors until credentials and approvals exist. No fake production success.

## ADR-009  -  Use the open fallback type pair until NH Grotesk is licensed

The product direction calls for a Neue Haas Grotesk role and a Times role. No web licence for Neue Haas Grotesk has been supplied, so the fallback profile uses self-hosted Hanken Grotesk for interface text and Tinos for editorial italic accents. The WOFF2 files are committed under `web/public/fonts`, so production and CI builds do not fetch fonts from a third-party CDN. The CSS variables remain role-based (`--font-body`, `--font-display`, `--font-serif`) so a licensed profile can be swapped in later without rewriting components.

## ADR-010  -  Sample venue is a labelled preview, not fake inventory

The product has no live public venues yet, but the team needs to review the complete venue surface. `/demo/venue` renders a static, noindex sample venue with an explicit Sample label, a disabled booking path and no reviews, ratings or live availability. It is not inserted into discovery, sitemap or booking inventory, and it cannot be mistaken for a real listing.

## ADR-011  -  Copy is checked in CI

UI source must not contain em dashes, en dashes, mojibake or banned marketing phrases such as "seamless", "elevate" or "unlock". `npm run check:copy` enforces this on every push so the interface keeps a plain, specific voice.

## ADR-012  -  Warm paper and pitch green replace the earlier forest and lime palette

Public pages use a warm paper background, near-black ink and pitch-green primary actions, with a floodlight accent reserved for dark surfaces. This replaced the earlier forest and lime visual language so venue pages read closer to matchday print than a generic SaaS dashboard. Tokens live in `web/src/app/globals.css`; venue themes may override only validated accent, signal and paper/surface values.
## ADR-013 - Managed Redis, pgmq, Sentry and OpenTelemetry are approved

The owner has explicitly approved managed Upstash Redis, Supabase pgmq, hosted Sentry and OpenTelemetry exported to a managed OTLP backend. Use Redis only for distributed rate limits, idempotency keys and tenant-aware cache; use pgmq for durable background jobs; use Sentry for exceptions and tracing context; use OTel for traces and metrics. Do not run a self-hosted collector, Redis server or queue unless separately approved. Each integration must fail safely when its credentials are absent and must never expose secrets or PII.

## ADR-014 - The job ledger is Postgres, the delivery mechanism is pgmq

`background_jobs` is the authoritative job record with idempotency, attempts, status, safe error code and tenant scope. pgmq carries the wake-up message. Consumers re-read the ledger and never trust the queue message for job type, payload or tenant. A missing pgmq extension records an unavailable backend and fails closed. This keeps job truth queryable and auditable without a self-hosted queue.

## ADR-015 - Redis is a bounded accelerator, not a source of truth

Redis stores distributed rate limits, idempotency keys and short-lived tenant-scoped cache entries. It never stores bookings, payments, audit records or customer profiles. A Redis outage falls back to Postgres for cache reads and degrades security limits with an alert. Cache keys must include tenant or venue scope.

## ADR-016 - Online payments remain venue-owned and disabled until merchant approval

The platform does not pool customer funds and does not take booking commission. Cashfree or merchant UPI may be used only after written provider confirmation, venue merchant approval, refund execution and reconciliation exist. Pay at venue and audited offline collection remain available without a provider. A browser redirect, screenshot or client claim never confirms a payment.

## ADR-017 - Public cache is tenant tagged and availability is never proof

Public venue data may be cached with tags such as `venue:{venue_id}:profile`. Private data is never cached in a shared layer. Cached availability is a display hint only. The hold and confirmation transactions recheck inventory in Postgres.

## ADR-018 - Platform admin roles are explicit and support access is audited

Platform access is never inferred from an email domain or a client flag. Roles are explicit, permissions are centrally defined, MFA is required for privileged accounts, and support access is a timed, read-only session with a reason and a visible banner. Finance, support and read-only audit capabilities are separated.

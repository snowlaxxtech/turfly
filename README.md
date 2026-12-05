# BookTurfly - Multi-Tenant Turf OS & Direct Booking Platform

BookTurfly is a multi-tenant operating system and 0%-commission direct booking platform for sports turfs in India (`bookturfly.in`). The production web application lives in `web/` (Next.js 15 App Router, TypeScript, Tailwind CSS, Supabase Postgres + Auth). Database migrations are forward-only in `supabase/migrations/`.

## Quick start

```bash
cd web
cp .env.example .env.local
npm ci
npm run dev
```

Configure Supabase Auth and apply `supabase/migrations/*.sql` in order via `npm run db:migrate`, then verify with `web/scripts/db-smoke.cjs` and the pgTAP test suites in `supabase/tests/database/`. See `docs/ENV.md`, `docs/EXTERNAL_SETUP.md`, and `docs/DEPLOYMENT.md`.

## Commands

```bash
cd web
npm run dev
npm run build
npm run typecheck
npm run lint
npm test
npm run test:e2e
npm run check:copy
npm run check:design
npm run check:security
npm run db:migrate   # requires SUPABASE_DB_URL
```

## Staging & Production Dual-Remote Workflow

This repository supports clean environment separation across two GitHub remotes:

- `origin` (`yantr-manav/turfly.git`): **Staging / Testing** (connected to Staging Vercel project + Staging Supabase project; keep `NEXT_PUBLIC_SITE_INDEXING_READY="false"` on staging so search engines never index staging URLs).
- `prod` (`snowlaxxtech/turfly.git`): **Production** (connected to Production Vercel project + Production Supabase project + `bookturfly.in`).

```bash
# 1. Develop and test on Staging (origin)
git push origin <feature-branch>

# 2. Promote verified code to Production (snowlaxxtech/turfly)
git push prod HEAD:main
```

## Platform Capabilities

- **Direct Branded Turf Websites (`*.bookturfly.in` + custom domains):** Automated Vercel Domains API v10 provisioning, simplified 3-tap booking templates, live availability, and host-aware SEO/sitemap/robots/JSON-LD.
- **Collision-Free Booking & Direct UPI:** Postgres-enforced holds & exclusions, 1-minute `pg_cron` hold expiry + reconciliation poller, persistent `/checkout/[bookingId]` recovery, direct PhonePe Business / Paytm for Business ₹0 UPI + Pay-at-Venue auto-fallback, and Razorpay fallback.
- **Owner Console & Caretaker Ops:** Live calendar, walk-in bookings, traffic channel attribution (Google Maps / WhatsApp / Instagram), staff permission matrix, QR check-in, cash handover, daily closing, and reports.
- **Platform Admin & Security:** AAL2 MFA-gated founder rescue console, RLS defence-in-depth, encrypted merchant gateway credentials (AES-256-GCM), signed idempotent webhooks, and automated CI secret/bundle audits.

## Documentation

- **Architecture & Contracts:** `docs/ARCHITECTURE.md`, `docs/ARCHITECTURE_CONTRACTS.md`, `docs/architecture/`, `docs/DATABASE.md`, `docs/API.md`, `docs/DECISIONS.md`
- **Setup & Deployment:** `docs/ENV.md`, `docs/EXTERNAL_SETUP.md`, `docs/DEPLOYMENT.md`, `docs/LAUNCH_CHECKLIST.md`, `docs/COMMANDS.md`
- **Security & Payments:** `docs/SECURITY.md`, `docs/security/TURFLY_SECURITY_AUDIT_2026-11-03.md`, `docs/PAYMENT_INTEGRATION.md`, `docs/integrations/`
- **Operations & Runbooks:** `docs/operations/TURFLY_MONITORING.md`, `docs/operations/TURFLY_BACKUPS_AND_RECOVERY.md`, `docs/runbooks/`
- **Product, Analytics & QA:** `docs/PRODUCT_BRIEF.md`, `docs/PRICING_AND_ICP.md`, `docs/GROWTH_LAUNCH.md`, `docs/ANALYTICS_SPEC.md`, `docs/OBSERVABILITY.md`, `docs/QA_GUIDE.md`, `docs/qa/`, `docs/owner-experience/`

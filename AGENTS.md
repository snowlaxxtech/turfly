# AGENTS.md - BookTurfly repository guide

BookTurfly is a multi-tenant turf operating system and 0%-commission direct booking platform for India (`bookturfly.in`). The production app is `web/` (Next.js 15 App Router, TypeScript, Tailwind, Supabase). Database migrations are forward-only in `supabase/migrations/`.

## Commands

```bash
cd web
npm run dev
npm run build
npm run lint
npm run typecheck
npm test
npm run test:e2e
npm run check:copy
npm run check:design
npm run check:security
npm run db:migrate   # requires SUPABASE_DB_URL
```

## Non-negotiable invariants

1. Never trust client-supplied price, venue/owner id, role, amount, status or permission.
2. Booking inventory lives in Postgres: holds, exclusions and RPCs. Public availability uses `public_venue_day` and never exposes PII.
3. RLS is defence-in-depth; every server action/route revalidates membership and platform-admin claims. Admin mutations require AAL2.
4. Public visibility = approved + subscription-entitled + within court/active-venue entitlement + active owner (`venue_is_public(uuid)`).
5. Owners may create unlimited drafts; publishing limits are server/DB entitlement rules.
6. Pay-at-venue is real. Direct UPI (PhonePe/Paytm) and Razorpay stay venue-scoped with encrypted merchant keys and automatic Pay-at-Venue fallback. Never mark paid from a redirect; webhooks are signed and idempotent.
7. Guest personal data is private; lookup requires an opaque token.
8. Secrets never enter the browser bundle, `.env.example`, or git (`SUPABASE_SERVICE_ROLE_KEY`, `ENCRYPTION_KEY`, payment provider secrets, SMS/email keys, Upstash and observability tokens, Vercel tokens, DB credentials).
9. UI uses the warm paper/turf-green token system, Hanken Grotesk for UI and Tinos italic for editorial accents, purposeful motion, accessible focus and 44px mobile targets.
10. Do not claim a flow works unless it is wired to Postgres and tested, or explicitly documented as credentials-required.

## Read first

- `docs/PRODUCT_BRIEF.md`, `docs/ARCHITECTURE.md`, `docs/ARCHITECTURE_CONTRACTS.md`, `docs/DECISIONS.md`, `docs/COMMANDS.md`
- `docs/architecture/TURFLY_TARGET_ARCHITECTURE.md`, `TURFLY_TENANT_ISOLATION.md`, `TURFLY_BOOKING_ARCHITECTURE.md`, `TURFLY_PAYMENT_ARCHITECTURE.md`, `TURFLY_REALTIME_AND_CACHING.md`
- `docs/DATABASE.md`, `docs/SECURITY.md`, `docs/API.md`, `docs/PAYMENT_INTEGRATION.md`
- `docs/EXTERNAL_SETUP.md`, `docs/ENV.md`, `docs/DEPLOYMENT.md`, `docs/LAUNCH_CHECKLIST.md`
- `docs/security/TURFLY_SECURITY_AUDIT_2026-11-03.md`
- `docs/operations/TURFLY_MONITORING.md`, `TURFLY_BACKUPS_AND_RECOVERY.md`, `docs/runbooks/`
- `docs/integrations/`, `docs/GROWTH_LAUNCH.md`, `docs/ANALYTICS_SPEC.md`, `docs/OBSERVABILITY.md`

## Ownership boundaries

- `supabase/migrations/*` - forward-only, never rewrite an applied migration.
- `web/src/lib/{auth,supabase,bookings,payments,security,analytics}` - shared contracts.
- `web/src/app/platform-admin/**` - admin experiences.
- `web/src/app/owner/**`, `web/src/app/account/**` - role dashboards.
- `web/src/components/{ui,shell}` - shared UI kit; do not fork primitives.

# Deployment

## Topology
- **Web**: `web/` (Next.js 15 App Router) on Vercel (or any Node host). One deployment serves all tenants.
- **DB/Auth/Storage**: Supabase project. Migrations in `supabase/migrations`, applied in order.
- **Domains**: apex/`www` for marketplace; wildcard `*.ROOT_DOMAIN` for venue subdomains (Vercel Domains,
  Pro plan for wildcard; TLS managed automatically). `/t/[slug]` remains the fallback/canonical route.

## 0. Current production configuration (2026-11-03)

This section records operational state, not an aspiration. Verify each row in the provider dashboard.

| Control | State | Evidence / action |
|---|---|---|
| Vercel Root Directory | `web` | Fixed and recorded as verified by a successful production build and live health/readiness checks. Commit `eee2ff9` pins the documentation. |
| Deployment project | One Next.js project serves all tenants | Do not create per-venue projects |
| Recorded production aliases | `turfly-web-two.vercel.app`, `turfly-lake.vercel.app` | Confirm which alias is the intended production project |
| Project domains | Owner reported corrected on 2026-11-03 | Confirm the exact host list and redirects in the Vercel dashboard |
| Apex `turfly.live` | Attached per owner report | Verify DNS and TLS from an external network |
| `www.turfly.live` | Redirect per owner report | Verify redirect to canonical |
| `platform.turfly.live` | Attached per owner report | Console currently lives at `/platform-admin`. Verify protection and application MFA |
| Wildcard `*.turfly.live` | Attached per owner report | Verify one test venue host and certificate |
| `turfly-sample.turfly.live` | Attached per owner report | Requires the demo tenant before it can render |
| SSO / deployment protection | Corrected on 2026-11-03 per owner report | Verify previews and internal hosts are team-only and public venue hosts are not gated |
| Webhook reachability | Must bypass browser SSO | Verify a signed test event reaches the route |
| Health and readiness | `/api/health`, `/api/ready` | Uptime monitor still required |

Rules:

1. SSO protection must never block public venue pages, payment webhooks or uptime probes.
2. Preview deployments must not receive production provider secrets or production webhooks.
3. A host is not live until DNS resolves and a valid certificate is served. Routing code alone is not proof.
4. The platform console requires application authentication plus MFA AAL2 even when Vercel SSO is enabled.

## 1. Supabase
1. Create a project (Postgres 15+, Auth, Storage).
2. `supabase link --project-ref <ref>` then `supabase db push` (or paste migrations 1â†’8 into SQL editor).
3. Auth â†’ Providers: enable Email. Set Site URL + redirect URLs (`https://app.example.com/**`,
   `https://*.ROOT_DOMAIN/**` if wildcard preview needed).
4. Configure SMTP for verification/reset if you want real delivery; otherwise those emails will not send.
5. Promote the first admin (server-side SQL only):
   ```sql
   insert into public.platform_roles (user_id, role)
   values ('<auth-user-uuid>', 'platform_admin') on conflict do nothing;
   ```
6. Storage bucket `venue-images` is created by migration; verify public read + member upload policies.
7. Schedule hold expiry every minute (pg_cron):
   ```sql
   select cron.schedule('expire-holds', '* * * * *', $$ select public.expire_stale_holds(); $$);
   ```
   (or call the RPC from an external scheduler with the service role).
8. Enable PITR/backups (see below).

## 2. Web (Vercel)
1. Vercel project Root Directory: `web` (not repository root). Build `npm run build`, install `npm ci`.
2. Env (Production + Preview):
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-only; never `NEXT_PUBLIC_*`)
   - `ROOT_DOMAIN`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_PLATFORM_URL`
   - Keep `PAYMENT_MODE=unconfigured` until a venue merchant is approved and refunds are tested.
   - Provider names and secret scope: `docs/ENV.md`. Do not add a key and assume the feature is live.
   - Managed infrastructure: `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN`, `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_HEADERS`, `WORKER_SECRET`, `CRON_SECRET`.
3. Add the custom domain + wildcard (`*.your-domain`) in Vercel; create DNS records shown by Vercel.
4. Register the payment webhook for the approved provider. The current route is `/api/v1/webhooks/[provider]` with the older `/api/webhooks/[provider]` alias.

## 3. Go-live order
1. Apply migrations â†’ seed plans exist (starter/growth) â†’ create admin.
2. Deploy web with Supabase envs only (payments unconfigured). Verify: signup/login, owner draft,
   submit review, admin approval, subscription activation, public venue booking (pay-at-venue),
   guest pass lookup/cancel, owner calendar/manual booking, admin audit log entries.
3. Configure email delivery; test verification/reset.
4. Configure DNS wildcard/TLS; test `<slug>.ROOT_DOMAIN` and `/t/<slug>`.
5. Configure Razorpay KYC/keys/webhook; enable `PAYMENT_MODE=live`; test one live capture + refund.
6. Enable scheduled hold expiry; monitor logs for failed expiries/webhooks.

## 4. Backups & recovery (tested procedure)
- Supabase Dashboard â†’ Database â†’ Backups: enable daily backups + PITR for production.
- Quarterly restore drill: restore to a staging project, run migrations checks and a read-only smoke
  (`/api/v1/public/venues`), rotate staging credentials afterwards.
- Data-loss risks: never run `supabase db reset` or seed on production; `supabase/seed.sql` is dev-only.
- Document RPO/RTO: PITR RPO â‰ˆ minutes, restore RTO depends on project size (measure in drill).

## 5. Observability
- Vercel logs + Supabase logs (API/Postgres/Auth/Storage).
- Alerts to add in the hosting dashboard (not bundled): 5xx rate, webhook failures, Supabase API
  errors, DB connection saturation. No PII/secrets in logs.
- Key metrics available from DB: booking creation conflicts (RPC errors), hold expiry count,
  subscription status distribution, payments stuck in `created` (`pending_online_payments` view).

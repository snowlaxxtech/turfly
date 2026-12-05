# External Setup

Provider-specific setup lives in `docs/integrations/`: `EMAIL_PROVIDER_SETUP.md`, `SMS_PROVIDER_SETUP.md`, `CASHFREE_SETUP.md`, `CASHFREE_QUESTIONS.md` and `MERCHANT_UPI_SETUP.md`. Owner actions are tracked in `docs/OWNER_ACTION_CHECKLIST.md`.

## 1. Supabase

- Project URL and publishable key in `web/.env.local` or deployment env.
- Server-only service role key in `web/.env` / deployment env. Never expose in `NEXT_PUBLIC_*`.
- Apply every migration in order. The latest migrations are:
  - `20260314000000_owner_operations.sql`
  - `20260315000000_permission_enforcement.sql`
- Generate/refresh TypeScript DB types if your workflow uses them.
- Configure Auth email confirmations and SMTP.
- Set the Supabase Auth Site URL to `https://turfly-web-two.vercel.app`.
- Add these allowed redirect URLs in Supabase Auth URL configuration:
  - `https://turfly-web-two.vercel.app/auth/callback`
  - `https://turfly-web-two.vercel.app/owner/auth/callback`
  - `https://turfly-lake.vercel.app/auth/callback`
  - `https://turfly-lake.vercel.app/owner/auth/callback`
  - `http://localhost:3000/auth/callback`
  - `http://localhost:3000/owner/auth/callback`
- If the Site URL remains `http://localhost:3000`, Supabase falls back to localhost even when the application sends a production `redirectTo`.
- Enable SMS provider for owner phone verification. Without it, OTP actions return a configuration error and no code is sent.
- Optional: enable Google provider and set `NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED=true`.

## 2. Domains and TLS

- Point `ROOT_DOMAIN` and `*.ROOT_DOMAIN` at Vercel with a wildcard certificate.
- Add the root and wildcard domains in Vercel.
- Custom domains require DNS verification and a certificate; the app resolves only rows marked `verified`.
- Submit each venue sitemap or the main sitemap to Google Search Console/Bing. Subdomains serve `/sitemap.xml` and `/robots.txt` automatically.

## 3. Payments

- Use a provider arrangement that supports venue-owned merchant accounts and KYC.
- Add provider credentials only on the server.
- Register webhook URL(s), verify signatures, and test duplicate/late events in sandbox.
- Do not enable online checkout until merchant state is active.

## 4. Email / notifications

- Resend is the primary product email provider and Brevo is the fallback. Configure both accounts and SPF/DKIM/DMARC.
- Supabase Auth email still uses custom SMTP for verification, reset and email change.
- The notification delivery worker is not yet scheduled; in-app notifications work after migration.
- Email preferences do not imply emails are sent until a worker/provider is configured.
- SMS OTP uses MSG91 and requires DLT registration. See `docs/integrations/SMS_PROVIDER_SETUP.md`.

## 5. WhatsApp / Google reviews

- Review requests use `wa.me` and require no WhatsApp Business approval.
- Owners paste a Google Business Profile review link or Place ID; no Google API credentials are required for the link flow.
- Optional automated WhatsApp Business sending requires approved templates and opt-in.

## 6. Legal

- Terms, privacy, refund and cancellation policies require legal review before launch.
- Confirm merchant identity, grievance contact and DPDP consent wording.

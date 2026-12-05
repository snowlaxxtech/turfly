# Launch checklist

## Recorded evidence
- [x] TypeScript, lint (0 errors), copy check, 315 unit tests, production build
- [x] Migrations applied through `20260315`; pgTAP suites 003-008 passed 307/307; db-smoke passed 12/12
- [x] RLS/entitlement guards, booking constraints, price snapshots, webhook idempotency logic
- [x] Playwright public suite: 28 passed / 4 skipped pending credentials
- [x] Warm-paper design refresh, Hanken Grotesk and Tinos fonts, and the labelled `/demo/venue` sample

## 1. Supabase project (required)
- [ ] Create project; set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- [ ] Add server-only `SUPABASE_SERVICE_ROLE_KEY` (never exposed to browser)
- [ ] Apply migrations in order: `supabase db push`
- [ ] Confirm `subscription_plans` has starter ₹999 / growth ₹1,299 (editable in admin)
- [ ] Enable Email auth; set Site URL + redirect URLs
- [ ] Configure SMTP for verification/password-reset delivery (otherwise emails do not send)
- [ ] Create the first platform admin via SQL (see docs/DEPLOYMENT.md)
- [ ] Schedule `expire_stale_holds()` every minute (pg_cron or external cron)
- [ ] Verify `venue-images` storage bucket + member upload policy

## 2. Tenancy/DNS
- [ ] Set `ROOT_DOMAIN` and `NEXT_PUBLIC_APP_URL`
- [ ] Add wildcard `*.ROOT_DOMAIN` DNS + TLS (Vercel Pro wildcard)
- [ ] Verify `<slug>.ROOT_DOMAIN` and `/venues/<slug>` render identically
- [ ] Reserved slugs (`www`, `admin`, `api`, `auth`, `platform-admin`, …) 404/blocked
- [ ] Draft/pending/unentitled venues show 404 publicly; members see preview banner

## 3. End-to-end acceptance (staging)
- [ ] Customer signup → verify email → login → account dashboard → logout
- [ ] Owner signup → business profile → venue wizard → draft → review submission
- [ ] Admin approves → owner sees entitlement/usage → activates subscription (admin RPC)
- [ ] Public venue appears only when approved + entitled + courts within plan
- [ ] Guest books pay-at-venue: availability → hold → confirmation → secure pass lookup → cancel
- [ ] Owner manual booking crashes into the same slot → conflict error
- [ ] Hold left open expires and the slot frees (scheduler running)
- [ ] Change a price rule after booking → historic amount unchanged
- [ ] Owner A cannot open Owner B’s venue/booking URLs or API ids
- [ ] Staff invite link accepted by invited email; role limits hold; last owner cannot be removed
- [ ] Owner dashboard day KPIs match DB rows for the Asia/Kolkata day
- [ ] Admin approve/reject/suspend, plan edit, support reply, review moderation, audit entries
- [ ] Mobile 390px + keyboard-only pass on home/explore/venue/checkout/owner calendar

## 4. Payments (manual/provider approval)
- [ ] Keep `PAYMENT_MODE=unconfigured` until KYC is approved (pay-at-venue only)
- [ ] Confirm the payment provider and venue merchant model with written provider approval (Cashfree is the target; Razorpay is the legacy boundary)
- [ ] Complete venue merchant onboarding and KYC; online payment stays disabled until the merchant is active
- [ ] Set provider credentials and webhook secret on the server only
- [ ] Register the provider webhook at `/api/v1/webhooks/[provider]` and confirm signature verification
- [ ] Test in sandbox: capture confirms once; duplicate webhook no-op; failure does not confirm;
      amount mismatch rejected; refund recorded; merchant without active status is rejected
- [ ] Enable `PAYMENT_MODE=live` for one venue only; run a controlled test and monitor reconciliation

## 5. Operations
- [ ] PITR/backups enabled; quarterly restore drill documented
- [ ] Error/uptime monitoring connected (host-level; no bundled provider)
- [ ] Legal pages (terms/privacy/refund policy) published before taking real payments
- [ ] Rate limiting reviewed for expected traffic (in-memory limiter is per-instance)
- [ ] Support inbox monitored (`/platform-admin/support`)

## 6. v4 completion items
- [ ] Apply migrations 1-15 (including the operations completion and two runtime fixes); verify venue enum includes `archived`
- [ ] Schedule `run_subscription_lifecycle()` daily (grace/suspension states, no deletion)
- [ ] Configure `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, `EMAIL_FROM` to deliver staff invitations;
      without it the UI shows the copyable invite link (no fake email)
- [ ] Enable phone OTP only after configuring an SMS provider in Supabase Auth and setting
      `NEXT_PUBLIC_ENABLE_PHONE_OTP=true`; otherwise `/auth/otp` shows disabled
- [ ] Custom domains: owner requests domain, add DNS record/TLS at the host, admin verifies in
      `/platform-admin/domains`; only verified rows resolve
- [ ] Online checkout: after Razorpay credentials, verify the browser opens Checkout and the booking
      stays pending until the webhook; test duplicate/amount-mismatch/failure paths
- [ ] Test coupons (valid/expired/maxed/invalid), reschedule (conflict/window/paid-price mismatch),
      archive (future bookings block), partner allocations (void on cancel), lifecycle transitions
- [ ] Run authenticated Playwright specs with `E2E_CUSTOMER_EMAIL/PASSWORD` and `E2E_OWNER_EMAIL/PASSWORD`
- [ ] Run `supabase test db` in a local stack (SQL/RLS specs); record results
# QA Guide

## Public / SEO

1. Main `https://<app>/` renders; view source contains Organization/WebSite JSON-LD.
2. `/robots.txt`, `/sitemap.xml`, `/sitemaps/main.xml`, `/sitemaps/venues/1.xml`, `/llms.txt`, `/llms-full.txt` return 200 with the expected content type.
3. Open a published venue subdomain: `/`, `/policies`, `/robots.txt`, `/sitemap.xml`, `/llms.txt`; confirm canonical, OG/Twitter and LocalBusiness JSON-LD.
4. Confirm a suspended/draft venue is absent from sitemaps/llms and returns noindex.
5. Confirm `/booking/lookup` and owner/account pages are noindex/disallowed.

## Owner onboarding

1. Sign up; verify email if SMTP configured.
2. Verify mobile; without SMS provider, confirm honest error and no code.
3. Save/exit/return; no duplicate venue is created.
4. Reserve a slug; test a taken slug and suggestions.
5. Create one court and business hours; add price rules.
6. Upload cover/logo/gallery; choose a theme; preview draft.
7. Submit; unverified phone must be blocked.
8. Publish branding; public page changes only after publish.

## Notifications

1. Apply migration `20260307000000_owner_notifications.sql`.
2. Create a booking as customer; owner bell unread increments.
3. Cancel/reschedule/check in; correct title/body and old→new data.
4. Mark read and mark all read; another owner receives nothing.
5. Disconnect Realtime; polling fallback refreshes.
6. Roll back a booking transaction; no notification row.

## Review requests

1. Apply migration `20260308000000_review_requests.sql`.
2. Configure a Google review link or Place ID; invalid non-Google URL must be rejected.
3. Wait for a confirmed booking to end plus delay; player appears once.
4. Click Send on WhatsApp; browser opens `wa.me` with the correct encoded message; database status is `link_opened`.
5. Repeat click: no duplicate row.
6. Opt out/suppress; player disappears and cooldown is enforced.
7. Download QR; it encodes exactly the stored URL.
8. Staff of Venue A cannot access Venue B review requests.

## Booking integrity

1. Two concurrent requests for one slot: one wins.
2. Closure and booking overlap rejected.
3. Expired hold releases inventory.
4. Promotional slot shows discounted price; booking charges the same server price.
5. Pay-at-venue is not counted as collected until an authorised collection action exists.

## Commands

```bash
cd web
npm run typecheck
npm run lint
npm test -- --run
npm run build
npm run test:e2e
```

Use a non-production project for destructive/manual QA.

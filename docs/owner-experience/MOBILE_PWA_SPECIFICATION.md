# Mobile PWA specification

> Historical design and audit note: this file predates later owner operations, permission, theming and onboarding work. Status tables and gap lists may be out of date. Current status is in `docs/PROGRESS.md` and `docs/STATUS_AND_HANDOFF.md`.

A PWA shell now exists: `web/public/manifest.webmanifest`, icons under
`web/public/icons/`, `web/public/sw.js`, `web/src/app/offline/page.tsx`, and a
global `PwaRegistration` client component wired in the root layout. It is a
public-marketplace shell, not an owner workspace. There is no cached calendar
and no owner-specific install scope.

Legend: **IT** implemented · **PARTIAL** partially implemented · **CR**
credentials required · **DNS** manual DNS/provider approval · **NI** not
implemented.

## Current state

| Capability | State |
|---|---|
| Responsive public page | **IT** |
| Responsive owner console | **IT** |
| Web manifest + icons | **IT** |
| Service worker | **IT** (production, secure context only) |
| Install prompt | **IT** (browser prompt, floating button) |
| Offline shell | **IT** (`/offline`, network-first navigation) |
| Online/offline indicator | **IT** (global, floating) |
| Last-sync indicator | **PARTIAL** (browser online time, not data sync) |
| Cached calendar snapshot | **NI** |
| Per-venue offline scope | **NI** |
| Explicit offline write guard | **PARTIAL** (POST is not handled by SW) |
| Update-available UI | **NI** |

Mobile web uses viewport-based sticky bars, 40-44 px controls, sheet navigation,
horizontally scrollable slot strips and stacked cards. Manifest, icons, service
worker and offline page are static assets; no credentials are needed.

## Manifest as implemented

- `id: "/"`, `name: "Turfly"`, `scope: "/"`, `start_url: "/"`;
- `display: "standalone"`, `orientation: "any"`;
- `theme_color: #0B241A`, `background_color: #F6F8F3`;
- 192 and 512 any-purpose icons, a 512 maskable icon and an SVG icon.

Because `start_url` is `/`, installing opens the public marketplace, not
`/owner/dashboard`. A future owner app needs a separate manifest/start URL and
must not let one installed app silently open another venue’s admin context.

## Service worker policy as implemented

The worker only handles same-origin GET requests:

1. Precache `/offline`, the manifest, icons and icon-discovered static chunks.
2. Navigations use network-first with an 8-second timeout and fall back to the
   offline page. Navigation HTML is never stored.
3. `/_next/static/`, `/icons/`, `/fonts/` and same-origin static extensions use
   cache-first, except private paths and range requests.
4. Requests under `/api/`, `/auth/`, `/account/`, `/admin/`, `/owner/`,
   `/platform-admin/`, `/staff/`, `/booking/`, `/login` and `/signup` are not
   cached. RSC/prefetch requests are skipped.
5. Cache-first responses with `Set-Cookie` or `Cache-Control: no-store` are not
   stored. Versioned `turfly-pwa-*` caches are deleted on activate.
6. POST and cross-origin requests are not intercepted, so there is no write
   queue and no background replay.

This is safe but incomplete: no authenticated HTML, booking JSON or payment data
is cached. The worker does not provide an offline calendar.

## Offline read-only calendar

**NI.** Required target behaviour:

- Cache the last successful calendar snapshot per venue and date range.
- Store only time, court name, status, public code and coarse payment state.
  Never store customer phone/email, notes, tokens or payment ids.
- Show a persistent “Offline  -  read only” banner and a last-sync timestamp in
  the venue timezone.
- Mark stale data after a configured TTL (for example 15 minutes).
- Clear the snapshot on sign-out, venue switch, account switch or membership
  loss.
- Never use the snapshot to accept a booking, confirm payment, change price or
  alter inventory.

The current “last sync” is only the timestamp of the browser’s last `online`
event, stored in `localStorage`. It is not tied to a calendar fetch or venue.

## Offline mutations

There is no offline queue. The service worker does not intercept POST, so a
manual booking, closure, status change, reschedule, cancellation, price edit or
coupon attempt fails at the network layer. However, the UI does not proactively
disable write buttons or show a venue-specific “reconnect” state. Required:
fail closed with a clear message, revalidate membership/conflicts/price when the
connection returns, and never replay a stale write.

## Network and sync UX

Current: a floating widget shows `Online`/`Offline` and a timestamp; it appears
on both public and private pages. Missing:

- an owner-header connection state tied to the active venue;
- a manual Refresh action;
- distinguishing “no bookings” from “could not load” (calendar errors still
  collapse to empty days);
- retry/backoff feedback;
- disabling slot selection and submit while offline.

## Install and update flow

An install button appears when the browser fires `beforeinstallprompt`; it is
not delayed until a meaningful action and is not owner-specific. The worker
calls `skipWaiting` on install and does not show an “update available” prompt.
A future update must not activate mid-booking; prompt and reload deliberately.
Install must never be required to use the product.

## Testing matrix

Test at 320, 360, 390, 414, 768 and 1024 px; Android Chrome, iOS Safari,
installed standalone, slow 3G, offline→online, expired session, venue switch and
reduced motion. Verify DevTools cache storage contains no private HTML, tokens
or customer data, and that `/owner/*` returns the offline page rather than a
cached dashboard.

## Acceptance

- Manifest is valid and installable where supported.
- Offline shell is reachable and honest.
- No auth token, customer PII or calendar is cached today.
- No offline mutation is queued or replayed.
- Owner install scope and per-venue last sync remain blocked until implemented.
- Public page remains usable and honest when the network fails.

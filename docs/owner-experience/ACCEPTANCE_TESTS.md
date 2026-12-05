# Acceptance tests

Verification date: 2026-11-01. Commands run from `web/`.

> Historical snapshot: current evidence (315 unit tests, 28 public Playwright tests, pgTAP 307/307) is recorded in `docs/PROGRESS.md` and `docs/STATUS_AND_HANDOFF.md`.

Legend: **PASS** verified locally · **CODE** implemented, not browser/DB-verified
here · **PARTIAL** some behaviour exists · **CR** blocked on credentials/providers
· **DNS** blocked on DNS/TLS or manual approval · **FAIL** known gap · **NI** not
implemented.

## Local verification

| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | **PASS** |
| Unit tests | `npm test` | **PASS** 20/20 at that date |
| Lint | `npm run lint` | **PASS** 0 errors, 17 warnings |
| Production build | `npm run build` | **PASS** |
| Browser E2E | `npm run test:e2e` | **CODE** not run at that date; 11 public + 2 credential-gated specs existed |

Warnings are unused imports/vars and `<img>` usage; they do not fail the build.
Unit tests cover slug rules, env parsing, pricing precedence, slot generation
and price snapshots. There is no executed SQL/RLS suite in this environment.

## Authentication

| ID | Test | Expected | Status |
|---|---|---|---|
| A1 | Owner signs up with email/password | Session or confirmation notice; profile on session | **CODE** |
| A2 | Google signup | Provider button, PKCE callback, account linked safely | **CR / NI** |
| A3 | Email confirmation/reset | Link completes callback and password update | **CR / FAIL** |
| A4 | Mandatory mobile verification | Publish blocked until server-verified phone | **CR / NI** |
| A5 | OTP disabled | Honest “SMS unavailable”; no fake code | **CODE** |
| A6 | OTP enabled | Six-digit verify; resend/change number | **CR / NI** |
| A7 | Session refresh | Authenticated route survives reload | **CODE** |
| A8 | Logout | Session cleared; protected route redirects | **CODE** |
| A9 | Open redirect | `next=//evil` or absolute URL rejected | **CODE** |
| A10 | Cross-tenant membership | Venue A member cannot open venue B | **CODE (RLS)** |

## Onboarding

| ID | Test | Expected | Status |
|---|---|---|---|
| O1 | Eight-step flow | Each step saved and resumable | **FAIL** (5 screens, no autosave) |
| O2 | Refresh mid-wizard | Data preserved | **FAIL** |
| O3 | Invalid field | Inline error, no data loss | **FAIL** (single banner) |
| O4 | Slug taken | Suggestions and reselect | **FAIL** |
| O5 | Concurrent slug | Only one insert succeeds | **CODE (unique constraint)** |
| O6 | Reserved slug | Rejected by app and DB trigger | **CODE** |
| O7 | Media upload | Image only, max 5 MB, retry | **CODE** |
| O8 | Photos in wizard | Required branding collected in flow | **NI** |
| O9 | Submit for review | Status persists; incomplete venue blocked | **CODE** |
| O10 | Public after approval only | Draft/rejected/suspended not public | **CODE (predicate)** |
| O11 | Verified phone before publish | Enforced server-side | **CR / NI** |

## Venue website

| ID | Test | Expected | Status |
|---|---|---|---|
| W1 | Unknown slug | Designed 404 | **CODE** |
| W2 | Draft preview | Members only; booking disabled | **CODE** |
| W3 | Published venue | Gallery, hours, prices, reviews render | **CODE** |
| W4 | Theme/logo | Owner branding renders | **FAIL** (saved only) |
| W5 | Saved SEO fields | Title/description/OG use owner values | **FAIL** |
| W6 | Mobile layout | No overflow; sticky CTA works | **CODE** |
| W7 | Draft edits | Public sees only published version | **FAIL** (no versions) |
| W8 | Maps link | Official URL opens; invalid rejected | **CODE** |
| W9 | Booking price | Client cannot set amount | **CODE (RPC)** |
| W10 | Unpublished booking | RPC rejects confirmation | **CODE (RPC)** |
| W11 | Subdomain host | Correct venue on wildcard host | **DNS** |
| W12 | Custom domain | Verified host resolves; TLS valid | **DNS** |

## Admin and calendar

| ID | Test | Expected | Status |
|---|---|---|---|
| D1 | Subdomain `/admin` | Owner workspace on venue host | **NI (404)** |
| D2 | Admin login return | Safe absolute return to venue host | **NI** |
| D3 | Membership guard | Non-member denied | **CODE (server)** |
| D4 | Role restrictions | `bookings_only` cannot edit settings/staff | **FAIL** |
| D5 | Day/week/month | Correct bookings per view | **CODE** |
| D6 | Timezone | Non-IST venue shows local slots | **FAIL** (hardcoded +05:30) |
| D7 | Manual booking conflict | Overlap rejected | **CODE (RPC + exclusion)** |
| D8 | Manual amount/collection | Amount, collected, balance, method stored | **FAIL** |
| D9 | Block slot | Closure blocks new bookings | **CODE (RPC)** |
| D10 | Booking drawer/actions | Detail, check-in, cancel, pay | **FAIL** (list only) |
| D11 | CSV export | Date range export works | **CODE** (reports) |
| D12 | Status transitions | Invalid transitions rejected | **CODE (RPC)** |
| D13 | Mobile admin | Agenda and primary actions usable | **CODE (partial)** |

## Promotions

| ID | Test | Expected | Status |
|---|---|---|---|
| P1 | Coupon applies | Server computes discount and net | **CODE (RPC)** |
| P2 | Coupon cap | Discount never exceeds cap | **CODE** |
| P3 | Coupon floor | Net never below configured floor | **NI (no floor)** |
| P4 | Expired/maxed coupon | Rejected | **CODE** |
| P5 | Manual booking discount | Owner can apply/reconcile | **FAIL** |
| P6 | Slot promotion | Court/date/time offer, badge, strike-through | **NI** |
| P7 | Booked/blocked offer | Cannot promote unavailable slot | **NI** |
| P8 | 100% coupon | Allowed today; decide policy | **FAIL (policy)** |

## Multi-venue

| ID | Test | Expected | Status |
|---|---|---|---|
| M1 | Switch venues | Workspace and data change correctly | **CODE** |
| M2 | Cross-venue dashboard | Aggregates only memberships | **CODE** |
| M3 | Separate subscriptions | Per-venue entitlement | **CODE** |
| M4 | Court limit | Trigger enforces plan/override | **CODE** |
| M5 | Active-venue limit | Publication capped by plan | **FAIL** (not enforced) |
| M6 | Staff invite/accept | Token, expiry, membership created | **CODE** |
| M7 | Staff revoke/disable | Access removed immediately | **NI** |
| M8 | Business entity | Shared business across venues/users | **NI** |

## PWA

| ID | Test | Expected | Status |
|---|---|---|---|
| PW1 | Manifest/install | Valid manifest and installable | **CODE** |
| PW2 | Offline shell | Designed offline page | **CODE** |
| PW3 | Offline calendar | Read-only snapshot + last sync | **NI** |
| PW4 | Offline mutation | Blocked, never queued | **PARTIAL** (POST unhandled, no UI guard) |
| PW5 | Cache safety | No tokens/PII in cache | **CODE** (SW excludes private paths) |
| PW6 | Owner-scoped install | Opens owner workspace, not marketplace | **NI** |

## Release gate

| ID | Check | Status |
|---|---|---|
| R1 | Build, typecheck, lint 0 errors | **PASS** |
| R2 | Unit tests | **PASS** |
| R3 | Unauthenticated E2E | **CODE** (run before release) |
| R4 | Authenticated owner E2E | **CR** |
| R5 | SQL/RLS suite in staging | **CR** |
| R6 | Migrations apply forward-only | **CR** |
| R7 | Wildcard DNS/TLS | **DNS** |
| R8 | Google OAuth approval | **CR / DNS** |
| R9 | SMS OTP provider | **CR** |
| R10 | Razorpay KYC/keys/webhook | **CR** |
| R11 | Email SMTP/Resend | **CR** |
| R12 | No secrets or mock data committed | **CODE** (docs scan clean; run CI secret scan) |

## Release rule

Do not mark the owner experience “complete” while O1/O2/O3/O4, W4/W5/W7,
D1/D2/D4/D6/D8/D10, M5, P3/P6/P8 or PW3/PW6 are claimed as working.
Provider-gated items must remain labelled **CR/DNS** in product copy and demos.

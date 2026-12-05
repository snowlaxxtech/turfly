# Payment integration

Target provider, merchant onboarding, refund and reconciliation design: `docs/architecture/TURFLY_PAYMENT_ARCHITECTURE.md`. Cashfree setup and questions: `docs/integrations/`. This file records the current implementation boundary.

The domain code never depends on a gateway: `web/src/lib/payments/adapter.ts`
defines the boundary (`enabledMethods`, `createOrder`, `verifyWebhook`) and
`paymentProvider()` selects the configured adapter from env.

## Modes

| `PAYMENT_MODE` | Behavior |
|---|---|
| `unconfigured` (default) | Only **Pay at Turf Counter**; online options show as unavailable. Safe default; nothing faked. |
| `mock` | Fake provider; rejected in production builds (`parseEnv` throws). Local dev/tests only. |
| `live` | Real adapter (Razorpay implemented; Cashfree/Stripe would follow the same interface). Requires credentials below. |

## Business model notes

- **Direct-to-owner** (venue collects 100%): for release 1, pay_at_venue + manual collection. If a venue wants online collections direct, each venue must complete its own Razorpay/merchant KYC; record references in `venue_payment_accounts` (ids/status only).
- **Marketplace split** (Turfly collects and settles): requires platform merchant KYC, Razorpay Route/settlement approval, then implement a split/order-note flow on the same adapter boundary. Decide before enabling " both share this code path otherwise.

## Enabling Razorpay (live)

1. Complete merchant/KYC dashboard setup.
2. Env: `PAYMENT_MODE=live`, `PAYMENT_PROVIDER=razorpay`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, optional `PAYMENT_PROVIDER_API_BASE`.
3. Configure webhook at `https://<app>/api/webhooks/payments/razorpay` for `payment.captured`, `payment.failed`, `refund.processed` events.
4. Flow in code: `POST /api/bookings` (hold + `pending_payment` booking + payments row) -> checkout -> webhook (`verifyWebhook` HMAC verifies the **raw** body) -> booking snaps to `confirmed`/`paid` only on capture. Failed -> `payments.status=failed`.

## Idempotency & reconciliation

- `webhook_events(provider, event_id)` UNIQUE " duplicate deliveries are no-ops.
- `payments.idempotency_key` exists for retries; server actions must supply it when creating orders on retry.
- Reconciliation: admin support view lists recent payments via bookings & webhook events; periodic job (future) can compare uncaptured payments older than 1h.

## Subscriptions

Plans are plain data (`subscriptions`: starter Rs.499, pro Rs.999 per venue/month; admin changeable). Automated recurring billing is **not** implemented " do not market it as active.

---

## v2 implementation notes

- Adapter: `web/src/lib/payments/adapter.ts` (`unconfigured | mock | live`).
  `live` Razorpay creates server orders and verifies webhook HMAC against the **raw** body.
- Checkout: booking confirmation for online methods records `pending_payment`, then the server
  creates a provider order + `payments` row (`create_payment_order`, service role) and returns
  provider order id + public checkout config. Provider credentials are absent in this repo, so
  storefront UI keeps online methods disabled; pay-at-venue is the only enabled method by default.
- Webhook endpoint: `POST /api/v1/webhooks/[provider]` (legacy alias `/api/webhooks/[provider]`).
  Uses service-role client and `apply_payment_event`, which:
  - is idempotent on `(provider,event_id)`,
  - checks amount/currency against the payment row,
  - only confirms a booking on `captured`,
  - records refunds/failures without confirming.
- Refunds: `refunds` rows are created on customer/owner cancellations when policy allows; actual
  money movement requires a provider refund API call (not executed here). No settlement is claimed.
- Subscriptions are plan data (Rs.999/Rs.1,299 seeded). Automated recurring billing/invoicing is **not**
  implemented; plan changes create support requests and admin-managed subscription status.
- Required to go live: Razorpay merchant KYC, key id/secret, webhook secret, public key config,
  webhook registration for `payment.captured`, `payment.failed`, `refund.processed`, and a test
  Rs.1 capture/refund in sandbox before enabling `PAYMENT_MODE=live`.
---

## v4 checkout client + coupons

- Checkout UI: when `PAYMENT_MODE=live` with Razorpay keys, the booking widget enables the online
  option, loads Razorpay Checkout with the server-created order, and shows a **pending** state after
  the browser callback. It never marks the booking paid; the webhook (idempotent) does that.
- Coupons are validated/applied in `confirm_booking_from_hold`; the payment order amount is the net
  amount after server-side discount. Discounts and redemptions are recorded on the booking.
- Refund execution still requires gateway credentials; `refunds` rows are initiated, not claimed as
  completed transfers.
- Email delivery for staff invitations is a separate optional provider (Resend) with an outbox; it is
  not a payment feature and is disabled without credentials.
---

## v5 offline collections, cash handovers and daily closing

- Offline collections are recorded by authenticated venue staff through
  `record_offline_collection(p_booking_id, p_amount_paise, p_method, p_note, p_idempotency_key)`.
  The caller needs `mark_collected` or `manage_bookings`. Amounts are integer
  paise, must be positive and cannot exceed the server-computed outstanding
  balance. `booking_payment_summary(booking_id)` is the only balance source the
  UI treats as authoritative. `(venue_id, idempotency_key)` makes retries safe;
  duplicate replays return the original row. No card number, bank password, UPI
  PIN or gateway secret is collected or stored by this flow.
- Daily closing uses `venue_operations_summary(venue_id, date)`, `close_day(venue_id, date, actual_cash_paise, note)`
  and `approve_daily_closing(closing_id)`. Closing requires `view_finance`;
  approval requires an owner/manager role plus `view_finance`. Expected cash is
  the database formula **cash offline collections - cash-paid expenses**.
  Approved cash handovers are reported separately and are **not** netted into
  expected cash. Approved closings are immutable; the RPC refuses overwrite and
  the UI removes close/resubmit controls.
- Cash handovers use `request_cash_handover(venue_id, amount_paise, to_user, note)`
  and `decide_cash_handover(handover_id, approve, note)`. The target must be an
  owner/manager and a different owner/manager must decide. The database revokes
  all client table grants and exposes no handover-list RPC, so the approver UI
  asks for the reference returned to the requester. The RPC rejects self-decisions
  (`cannot_decide_own_handover`) even if a caller enters their own reference.
- Provider settlements remain import-only (`settlements` has no client grants and
  no importer in this repository). The cash/payments UI never displays a
  settlement value and never claims a transfer happened. "Online captured" is a
  captured payment record, not a settlement.
- The webhook URL, secrets and KYC steps above are unchanged. Offline cash
  features add no secrets and do not require gateway credentials.
- Open business decisions:
  - Whether approved handovers should reduce the expected cash figure (currently
    they are reported separately and do not).
  - Settlement importer source/cadence and who reconciles provider settlements.
  - Whether a handover-list RPC should be added; the current UI uses references.
  - Whether closing approval must be separated from the person who submitted the
    closing (currently any owner/manager with `view_finance` may approve).
  - Whether a draft closing should be persistable; `close_day` always writes the
    `submitted` status, so the UI labels a missing row "Not closed" rather than
    inventing a draft.


---

## Razorpay Technology Partner OAuth (Direct-to-Turf Settlement)

BookTurfly operates as a Razorpay Technology Partner (Partner MID: `TZgIPWMjb7tYTF`). Turf owners connect their own Razorpay account in one click via OAuth (`scope=read_write`) so player UPI/card bookings settle **100% directly into the turf owner's bank account** at 0% BookTurfly booking commission.

### 1. Create the OAuth Application in Razorpay Partner Dashboard

1. Log in to Razorpay Partner Dashboard (`TZgIPWMjb7tYTF`) -> **Partners** -> **Applications** -> **Create Application**.
2. Set **Redirect URI**:
   - Production: `https://bookturfly.in/api/razorpay/oauth/callback`
   - Staging: `https://<your-staging-domain>/api/razorpay/oauth/callback`
   - Local dev: `http://localhost:3000/api/razorpay/oauth/callback`
3. Copy **Client ID** and **Client Secret** (keep secret; never commit to git).

### 2. Configure Application Webhooks (All 6 Required Events)

Set the Application Webhook URL to:

- `https://bookturfly.in/api/webhooks/razorpay`

Subscribe to all 6 required Technology Partner events (plus optional QR events):
- `payment.authorized`
- `payment.captured`
- `payment.failed`
- `refund.processed`
- `refund.failed`
- `account.app.authorization_revoked`
- *(Optional for counter QR)*: `qr_code.credited`, `qr_code.closed`

Copy the generated **Webhook Secret** into `RAZORPAY_WEBHOOK_SECRET`.

### 3. Required Environment Variables (Vercel Production / Local `web/.env`)

```env
RAZORPAY_PARTNER_MID="TZgIPWMjb7tYTF"
RAZORPAY_CLIENT_ID="<from Razorpay Partner Application>"
RAZORPAY_CLIENT_SECRET="<from Razorpay Partner Application>"
RAZORPAY_REDIRECT_URI="https://bookturfly.in/api/razorpay/oauth/callback"
RAZORPAY_WEBHOOK_SECRET="<from Razorpay Application Webhooks>"
RAZORPAY_TOKEN_ENCRYPTION_KEY="<64-char hex from: openssl rand -hex 32>"
CRON_SECRET="<32+ char random secret for Vercel Cron>"
```

### 4. Implemented Endpoints & Fallbacks

| Capability | Endpoint | Auth Mechanism |
|---|---|---|
| Start OAuth (`scope=read_write`) | `GET /api/razorpay/oauth/connect?venue_id=<uuid>` | Signed CSRF `state` + Venue Owner session |
| Exchange `code` -> tokens (`access_token`, `refresh_token`, `public_token`) | `GET /api/razorpay/oauth/callback` | Verified `state` + session match + AES-256-GCM encryption |
| Disconnect / Revoke | `POST /api/razorpay/oauth/revoke` | Venue Owner session -> `POST https://auth.razorpay.com/revoke` |
| Create Checkout Order (`payment_capture: 1`) | `POST /api/payments/razorpay-checkout` | Sub-merchant Bearer `access_token` -> returns `order_id` + `public_token` for `checkout.js` |
| Verify Payment (Fetch Payment API fallback) | `POST /api/payments/razorpay-verify` & `GET /api/payments/[paymentId]/status` | Sub-merchant Bearer `access_token` (`GET /v1/payments/{id}` & `GET /v1/orders/{id}/payments`) |
| Create & Fetch Refund (Fetch Refund API fallback) | `POST /api/payments/razorpay-refund` & `GET /api/payments/razorpay-refund/[refundId]` | Sub-merchant Bearer `access_token` (`POST /v1/payments/{id}/refund` & `GET /v1/refunds/{id}`) |
| Application Webhooks (all 6 events, idempotent) | `POST /api/webhooks/razorpay` | Timing-safe HMAC-SHA256 `X-Razorpay-Signature` + `razorpay_webhook_events` PK dedupe |
| 90-Day Proactive Token Refresh Cron | `GET/POST /api/jobs/refresh-razorpay-tokens` (daily `0 2 * * *` via `web/vercel.json`) | `CRON_SECRET` / `WORKER_SECRET` bearer header |

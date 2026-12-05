# Turfly payment architecture

Date: 2026-11-03
Status: target design with current-state notes. Online payments are intentionally disabled in the current application. This document does not claim that Cashfree, merchant UPI, refunds or settlements are active.

## 1. Business model

- Turfly earns subscription fees.
- Venue owners receive their own booking proceeds.
- Turfly does not take a booking commission in this release.
- Turfly does not pool customer funds.
- A pooled or marketplace split model requires legal review, provider approval and a separate design.

No online payment option may activate until the venue has an approved merchant configuration and the platform has a tested refund and reconciliation path.

## 2. Current implementation

| Area | Current state |
|---|---|
| Adapter | `web/src/lib/payments/adapter.ts` with unconfigured, mock, Razorpay, Cashfree and UPI QR classes in the uncommitted tree |
| Production selection | A provider is selected only when its credentials exist; otherwise the unconfigured adapter offers pay-at-venue only |
| Methods | Pay at venue is active. Online methods are disabled |
| Orders | Server order creation exists for Razorpay and Cashfree boundaries |
| Webhook | Raw body HMAC, service-role apply, idempotent event |
| Amount check | Server amount and currency checked in `apply_payment_event` |
| Refunds | Adapter methods exist; policy cancellation rows are created; no approved admin execution path is verified |
| Settlement | Import-only table, no importer |
| Merchant accounts | `venue_payment_accounts` with KYC, account status, UPI VPA and capability snapshot in the uncommitted tree |
| Venue scoping | **Defect:** the uncommitted adapters are built from global environment credentials and do not resolve or persist the venue merchant account. The security audit rates this P0 when live keys exist |
| Manual UPI | Dynamic QR intent and manual verification helper and route in the uncommitted tree; no provider approval |
| Admin actions | Read-only payment and refund lists. No retry or provider query |

This is a safe boundary only while online keys are absent. The Cashfree and UPI code is a candidate until venue merchant resolution is fixed, the provider approves the account, credentials are provisioned, migrations are applied and sandbox tests pass.

### 2.1 Must fix before any live key

1. Resolve `venue_payment_accounts` by `venue_id`, not by environment.
2. Require `kyc_status = verified` and `account_status = active`.
3. Pass the resolved merchant account to the adapter and persist `payments.merchant_account_id`.
4. Recheck the merchant account inside the payment RPC.
5. Reject a venue without an active merchant before creating an order.
6. Test that a venue without an active merchant cannot create an online payment.
7. Keep `PAYMENT_MODE=unconfigured` until the test passes.

## 3. Target provider boundary

Define a capability-based interface. Provider-specific code lives only in adapters.

```ts
type PaymentCapability =
  | 'full_online'
  | 'advance_online'
  | 'pay_at_venue'
  | 'merchant_upi_qr'
  | 'refund'
  | 'partial_refund'
  | 'settlement_report'
  | 'merchant_onboarding'
  | 'dispute_report';

interface PaymentProvider {
  readonly name: string;
  readonly environment: 'sandbox' | 'production';
  capabilities(): Set<PaymentCapability>;
  createPayment(input: CreatePaymentInput): Promise<PaymentIntent>;
  getPaymentStatus(input: ProviderReference): Promise<ProviderPaymentStatus>;
  verifyWebhook(rawBody: string, headers: Headers): Promise<VerifiedProviderEvent>;
  refundPayment(input: RefundInput): Promise<ProviderRefund>;
  getRefundStatus(input: ProviderReference): Promise<ProviderRefundStatus>;
  getSettlementStatus(input: SettlementQuery): Promise<ProviderSettlement[]>;
  createMerchantOnboardingSession(input: MerchantOnboardingInput): Promise<MerchantSession>;
  getMerchantStatus(input: MerchantReference): Promise<MerchantStatus>;
}
```

Rules:

- A missing capability returns a stable `not_supported` error.
- A missing credential returns `not_configured`.
- A sandbox or test adapter is hard-disabled when `NODE_ENV=production`.
- No adapter may mark a booking paid directly. It returns provider evidence. The server applies state.

Adapters:

1. Cashfree, if the account is approved for the required merchant model.
2. Merchant UPI through a bank or approved acquirer API.
3. Manual UPI verification, audited and explicit.
4. Pay at venue.
5. Development sandbox.

Do not add an open-source payment orchestrator to this release. A separate proposal is required if the owner wants one.

## 4. Payment methods

| Method | Customer pays | Merchant | Booking confirmation |
|---|---|---|---|
| `FULL_ONLINE` | Full amount online | Venue merchant account | Verified provider capture |
| `ADVANCE_ONLINE` | Configured advance amount | Venue merchant account | Verified capture plus remaining balance tracked |
| `PAY_AT_VENUE` | Cash or UPI at the venue | Venue | Booking confirms immediately; collection recorded when received |
| `MERCHANT_UPI_QR` | Directly to the venue merchant QR | Venue | Authoritative bank or acquirer event, or audited manual verification |

A venue may use pay at venue without any online provider. A venue may not use online payment until merchant status is active.

## 5. Cashfree

### 5.1 What must be confirmed

Do not assume the existing Cashfree account supports platform merchant onboarding. Confirm:

- Embedded Payments or partner onboarding availability for this account.
- Merchant KYC collected by Cashfree, not stored by Turfly.
- Merchant ID mapping to `venue_id`.
- Payment creation under the venue merchant context.
- Direct settlement to the venue bank account.
- Platform partner fee and merchant gateway fee treatment.
- MDR and any additional charges.
- Webhook events and signature scheme.
- Refund and partial refund APIs.
- Dispute and chargeback APIs.
- Settlement report format and cadence.
- Sandbox availability and test merchant accounts.
- Account approval requirements and expected timeline.

### 5.2 Merchant onboarding states

`NOT_STARTED` to `REQUESTED` to `DOCUMENTS_PENDING` to `UNDER_REVIEW` to `APPROVED` to `ACTIVE`

Also support `REJECTED`, `SUSPENDED` and `FAILED`.

Rules:

- Online payments stay disabled until `ACTIVE`.
- A suspended merchant immediately loses online payment creation.
- The platform stores provider references and status, not KYC documents or bank credentials.
- Every state change is audited.
- The owner sees the current state and the next action.

### 5.3 Payment creation

1. Server computes amount from the booking.
2. Server resolves the venue merchant reference and status.
3. Server creates a payment attempt with an idempotency key.
4. Adapter creates the provider order under the merchant context.
5. Client receives only browser-safe checkout configuration.
6. Browser callback is informational. It never confirms.
7. Webhook verifies, deduplicates and applies.
8. Reconciliation compares provider records with Turfly records.

## 6. Merchant UPI QR

### 6.1 Authoritative path

Use only when the venue bank or approved acquirer provides:

- Dynamic QR creation.
- A unique payment reference.
- Transaction status API.
- Signed webhook or verified pull.
- Refund support.
- Merchant-specific reports.

Flow:

1. Owner links an approved merchant account or QR.
2. Turfly creates a unique reference and amount.
3. Customer pays directly to the merchant.
4. Bank or acquirer confirms the reference, amount, merchant and status.
5. Turfly validates and confirms the booking.
6. Reconciliation runs daily.

### 6.2 Manual verification path

Use only when no authoritative API exists.

- Booking stays `PENDING`.
- Owner or finance staff may verify after checking the bank or merchant app.
- Record who verified, when, the reference, amount and note.
- A screenshot is not proof.
- A player self-report is not proof.
- Verification is audited.
- Refunds still follow the venue policy and are recorded.

Do not invent a free universal UPI API. Do not scrape a bank app. Do not store UPI PIN, card data or bank passwords.

## 7. State machines

### 7.1 Booking

`PENDING`, `HOLD`, `CONFIRMED`, `CANCELLED`, `COMPLETED`, `NO_SHOW`, `EXPIRED`

Current mapping is in `docs/architecture/TURFLY_BOOKING_ARCHITECTURE.md`.

### 7.2 Payment

`NOT_REQUIRED`, `PENDING`, `PROCESSING`, `SUCCESS`, `FAILED`, `PARTIALLY_PAID`, `REFUND_PENDING`, `REFUNDED`, `PARTIALLY_REFUNDED`, `DISPUTED`

Current `payments.status` uses `created`, `authorized`, `captured`, `failed`, `refunded`. Add a mapping layer before changing the stored enum.

### 7.3 Refund

`NOT_REQUESTED`, `PENDING`, `PROCESSING`, `SUCCESS`, `FAILED`

Current `refunds.status` uses `initiated`, `completed`, `failed`. Map `initiated` to `PENDING` or `PROCESSING` in the application until an additive migration is approved.

### 7.4 Settlement

`NOT_APPLICABLE`, `PENDING`, `PROCESSING`, `SETTLED`, `FAILED`, `UNKNOWN`

Current `settlements.status` uses `imported`, `reconciled`, `failed`. Payment success is not settlement.

### 7.5 Merchant

`NOT_STARTED`, `PENDING`, `UNDER_REVIEW`, `ACTIVE`, `REJECTED`, `SUSPENDED`

Add `DOCUMENTS_PENDING`, `APPROVED` and `FAILED` if the provider workflow needs them.

## 8. Webhook processing

1. Read the raw body before JSON parsing.
2. Verify the provider signature with a constant-time comparison.
3. Reject unknown provider or missing signature.
4. Insert the provider event with a unique `(provider, event_id)`.
5. If it already exists, return success without applying it again.
6. Load the payment attempt by provider reference and tenant.
7. Verify amount, currency, merchant and reference.
8. Apply the result in a transaction.
9. Confirm a booking only on verified capture.
10. Write audit and queue a notification job.
11. Return a stable 2xx or 4xx response. Do not expose internal errors.
12. On transient failure, allow provider retry and a safe manual replay.

Generated event IDs must not be trusted as globally unique without the provider name and environment.

## 9. Refunds

- Refund is requested by a customer policy, owner cancellation or platform finance action.
- Refund is idempotent per payment and reason.
- Partial refunds are tracked separately.
- Provider refund ID is stored.
- A refund is not successful until the provider confirms it.
- Cash refunds are recorded in the offline ledger and are not inferred from provider refunds.
- A refund does not automatically cancel a booking. The booking state is separate.

## 10. Settlement and reconciliation

### Settlement

- Import provider settlement files or API records.
- Store provider settlement ID, amount, fee, currency, settled date, status and raw summary.
- Match settlement lines to payments and refunds.
- Do not infer a settlement from a captured payment.
- Do not edit a payment to force a match.

### Reconciliation

Run daily and on demand:

1. Compare provider payments, refunds and settlements with Turfly rows.
2. Flag missing, duplicate, amount mismatch, currency mismatch and status mismatch.
3. Flag payments pending longer than the configured window.
4. Queue an incident for any critical mismatch.
5. Allow safe retry or manual review with an audit reason.
6. Never let an administrator set `payment_status = SUCCESS` without provider or bank evidence.

## 11. Data model additions

Additive only, subject to a separate migration review.

The uncommitted Cashfree/UPI migration already extends `payments` with payment method, merchant account, verification fields and expiry, extends `venue_payment_accounts` with account status, UPI VPA and capabilities, and adds `payment_provider_capabilities`. It does not create separate merchant or attempt tables. That is acceptable for the first slice, but the target still needs:

| Entity | Purpose |
|---|---|
| `merchant_accounts` or a richer `venue_payment_accounts` | Full onboarding state machine, provider reference, capability version |
| `payment_attempts` | Every create attempt, idempotency key, provider reference, state |
| `payment_provider_events` | Raw event archive with signature status and processing result |
| `refunds` extension | Provider refund ID, requested by, approved by, failure reason |
| `settlements` extension | Provider fee, net amount, match status, imported batch |
| `reconciliation_runs` | Run window, counts, differences, operator |
| `payment_disputes` | Provider dispute ID, status, deadline, evidence reference |

Reuse `payments` for the intent and `webhook_events` for compatibility until `payment_provider_events` is live. Do not create two active sources of truth.

## 12. Security

- Server computes amount and currency.
- Resolve the venue merchant account server side. Never use a global platform merchant as a fallback.
- Never trust a client order ID, amount, merchant ID or status.
- Never log secrets, full provider payloads with PII or checkout tokens.
- Verify merchant identity before creating a payment.
- Verify the payment belongs to the resolved venue.
- Rate limit payment creation and webhook routes.
- Use idempotency keys on create and refund.
- Rotate webhook and API secrets with a documented procedure.
- Alert on signature failure, amount mismatch, duplicate event anomaly and stuck pending payments.
- Store KYC at the provider whenever possible.
- Keep card data out of Turfly. Use the provider hosted checkout.

## 13. Admin operations

Safe actions:

- Retry webhook processing.
- Query provider payment or refund status.
- Retry reconciliation.
- Initiate a refund when the role and provider support it.
- Flag a transaction for review.
- Add a resolution note.

Forbidden:

- Editing a payment status directly.
- Editing a booking amount to match a payment.
- Deleting provider events.
- Hiding a mismatch without an audit reason.

Every action records actor, role, reason, request ID and before and after state where safe.

## 14. Rollout gates

1. Cashfree account and partner model confirmed in writing.
2. Merchant onboarding tested with a sandbox merchant.
3. Payment, webhook, duplicate, mismatch, failure, refund and partial refund tested.
4. Settlement import tested with a provider report.
5. Reconciliation tested with a deliberate mismatch.
6. Refund runbook and finance approval path approved.
7. Legal review of merchant identity, terms, refunds and grievance.
8. Feature flag enabled for one venue only.
9. Monitor for one full settlement cycle before broader rollout.

Until all gates pass, online payments remain disabled. Pay at venue remains available.

## 15. Open questions

- Does Cashfree Embedded Payments cover this account, and at what commercials?
- Are direct settlement and merchant-level reporting available per venue?
- Which webhook events and signature scheme apply to the chosen product?
- Which refund and dispute APIs are available?
- What is the settlement cadence and file format?
- Does the venue bank support dynamic UPI QR with transaction status, or only static QR?
- Who owns manual UPI verification, and what evidence is acceptable?
- Is the platform a payment aggregator under the chosen model? Legal must answer before launch.

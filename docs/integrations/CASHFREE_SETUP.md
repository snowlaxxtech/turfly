# Cashfree setup

Date: 2026-11-03
Status: not integrated. No Cashfree credentials or partner approval exist in this repository. Do not enable online payments until this document's gates pass.

## 1. Objective

Let each venue receive its own booking proceeds through an approved merchant account while Turfly collects only subscription fees. No pooled customer funds and no Turfly commission on bookings.

## 2. Decide the account model first

| Model | Description | Status |
|---|---|---|
| Venue-owned merchant account | Each venue completes KYC and receives settlement directly | Preferred |
| Platform account with split settlement | Turfly collects and routes funds | Requires legal and provider approval; not approved |
| Manual onboarding | Turfly operations collects references and status, provider handles KYC | Acceptable fallback |
| Embedded onboarding | Venue completes KYC inside the Turfly flow | Only if Cashfree confirms for this account |

Do not assume the existing Cashfree standard PG account supports platform merchant onboarding. Ask the questions in `docs/integrations/CASHFREE_QUESTIONS.md`.

## 3. Environment

```env
CASHFREE_CLIENT_ID=
CASHFREE_CLIENT_SECRET=
CASHFREE_API_BASE=https://sandbox.cashfree.com/pg
CASHFREE_API_VERSION=2023-08-01
```

The provider may label these as App ID and Secret Key. The current code reads `CASHFREE_CLIENT_ID` and `CASHFREE_CLIENT_SECRET`. Cashfree webhook verification uses the client secret and a timestamped signature in the current adapter. Confirm the exact scheme with Cashfree before production.

Production values are server only. Never use a `NEXT_PUBLIC_*` prefix for the secret.

## 4. Merchant onboarding workflow

Statuses:

`NOT_STARTED` to `REQUESTED` to `DOCUMENTS_PENDING` to `UNDER_REVIEW` to `APPROVED` to `ACTIVE`

Also support `REJECTED`, `SUSPENDED` and `FAILED`.

Rules:

- Online payment capability is disabled unless the venue merchant status is `ACTIVE`.
- A suspended merchant loses online payment creation immediately.
- Turfly stores the provider merchant reference and status, not KYC documents or bank credentials.
- The owner sees the current state and the next action.
- Every state change is audited.
- A manual status change requires evidence and a reason.

## 5. Payment flow

1. Player selects an online method.
2. Server validates venue, merchant status and booking amount.
3. Server creates a payment attempt with an idempotency key.
4. Adapter creates the provider order under the venue merchant context.
5. Client opens the provider checkout.
6. Browser return shows a pending state, never confirmed.
7. Signed webhook verifies, deduplicates and applies the result.
8. Booking confirms only on verified capture.
9. Notification job is queued.
10. Reconciliation matches the payment to settlement.

## 6. Webhook

- Verify the signature on the raw body.
- Store the provider event ID.
- Reject unknown event types safely.
- Check amount, currency, order and merchant reference.
- Return a stable 2xx after successful processing or duplicate detection.
- Retry through the provider on transient failure.
- Allow an audited manual replay.
- Never log the secret or full payload with PII.

## 7. Refunds

- Refund API must be confirmed.
- Partial refunds must be supported or explicitly marked unsupported.
- A refund is not successful until the provider confirms it.
- Store provider refund ID and status.
- Record who requested and who approved.
- Reconcile refunds against settlement.

## 8. Settlement

- Confirm report format and cadence.
- Import gross, fees, taxes, refunds and net.
- Match settlement lines to payments and refunds.
- Flag unmatched lines.
- Do not treat a captured payment as settled.
- Do not edit payment state to make a report reconcile.

## 9. Security

- Server-side amount only.
- Merchant identity checked before every payment.
- Provider signature checked.
- Idempotency on create and refund.
- Rate limit checkout creation.
- Rotate secrets with a documented procedure.
- Store no card data, UPI PIN or bank password.
- Keep KYC at the provider whenever possible.
- Never allow an admin to set a payment to success without provider evidence.

## 10. Rollout gates

- [ ] Cashfree confirms the account model and commercials in writing.
- [ ] Sandbox merchant created.
- [ ] Payment creation works under the merchant context.
- [ ] Webhook signature verified.
- [ ] Duplicate event is safe.
- [ ] Amount mismatch is rejected.
- [ ] Failed payment does not confirm.
- [ ] Refund works, including partial if offered.
- [ ] Settlement report imported and reconciled.
- [ ] Merchant suspension stops payments.
- [ ] Legal review complete.
- [ ] Feature flag enabled for one venue.
- [ ] One full settlement cycle monitored.

## 11. Current repository boundary

- `web/src/lib/payments/adapter.ts` contains a Cashfree class and capability matrix in the uncommitted tree.
- `web/src/app/api/payments/` contains UPI QR and manual verification routes in the uncommitted tree.
- `supabase/migrations/20260317000000_cashfree_upi_payments.sql` is uncommitted and not applied.
- No provider account approval, credential or sandbox result exists.

Do not describe the adapter as a working Cashfree integration until the rollout gates pass.

## 12. Do not claim

- Do not claim embedded onboarding is available.
- Do not claim direct settlement is configured.
- Do not claim refunds work because a row was created.
- Do not claim settlement works because a report was downloaded.
- Do not claim the integration is live without provider and staging evidence.

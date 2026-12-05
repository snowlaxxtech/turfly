# Merchant UPI setup

Date: 2026-11-03
Status: investigation and safe design. No merchant UPI integration exists. Do not claim automatic confirmation until an authoritative bank or acquirer API is approved and tested.

## 1. Two valid paths

### A. Authoritative dynamic QR

Use when the venue bank or approved acquirer provides:

- Dynamic QR creation per payment.
- Unique reference and amount.
- Transaction status API.
- Signed webhook or reliable pull.
- Refund support.
- Merchant-specific reconciliation.

This is the only path that can confirm a booking automatically.

### B. Static QR with manual verification

Use when no authoritative API exists.

- The booking stays pending.
- The customer pays the venue QR.
- Staff or finance verifies the payment in the bank or merchant app.
- The verifier records who, when, amount, reference and note.
- The booking confirms only after that audited verification.
- A screenshot is not proof.
- A player self-report is not proof.

## 2. Reference architecture for the authoritative path

1. Owner links an approved merchant account or QR.
2. Turfly creates a payment attempt with a unique reference and server amount.
3. Provider or bank returns a dynamic QR or intent.
4. Customer pays.
5. Bank or acquirer sends a signed event.
6. Turfly verifies merchant, reference, amount, currency and status.
7. Booking confirms only on a verified successful status.
8. Settlement report is imported separately.
9. Refund goes through the same provider or is recorded as an offline refund.

## 3. Data model

Minimum:

- `merchant_accounts`: venue, provider, merchant reference, capability, status.
- `payment_attempts`: booking, amount, reference, QR or intent reference, status, expiry, idempotency key.
- `payment_provider_events`: raw event ID, signature result, processing result, safe summary.
- `manual_payment_verifications`: booking, amount, reference, verified by, verified at, note, evidence type.
- `settlements`: imported provider line.
- `refunds`: provider or offline.

Never store UPI PIN, card number, bank password or full bank account credentials.

## 4. Manual verification rules

- Requires a finance or owner permission.
- Requires a reference from the bank or merchant app.
- Requires the booking outstanding balance.
- Cannot create a payment above the outstanding balance.
- Records the verifier and time.
- Cannot be performed by the customer.
- Is audited.
- Can be reversed only through an audited correction.
- Must not be used to hide a provider mismatch.

## 5. Daily reconciliation

1. Download the merchant or bank statement.
2. Match each credit to a payment attempt or manual verification.
3. Flag unmatched credits and debits.
4. Record refunds and chargebacks.
5. Do not net provider settlements into cash closing unless the policy says so.
6. Finance owner signs off.

## 6. Questions for the bank or acquirer

1. Does the account support dynamic QR per transaction?
2. Is there a transaction status API?
3. Are webhooks signed and retried?
4. Is the merchant reference visible in the statement?
5. Can we create a QR for an exact amount and expiry?
6. Can the customer pay from any UPI app?
7. What are the per-transaction fees?
8. How are refunds initiated and reported?
9. How are disputes handled?
10. What is the settlement cadence and report format?
11. Can we get a sandbox or UAT environment?
12. What is the legal entity and merchant of record?

## 7. Do not

- Do not invent a universal free UPI API.
- Do not scrape a bank app.
- Do not auto-confirm from a player screenshot.
- Do not auto-confirm from a payment app notification.
- Do not store UPI credentials.
- Do not mark a settlement as a payment or a payment as a settlement.

## 8. Rollout gates

- [ ] Bank or acquirer API approved and documented.
- [ ] Test merchant and QR created.
- [ ] Signed webhook or status pull verified.
- [ ] Duplicate and late payment safe.
- [ ] Refund path agreed.
- [ ] Daily statement reconciliation tested.
- [ ] Owner training completed.
- [ ] Feature flag enabled for one venue.
- [ ] Manual fallback documented and audited.

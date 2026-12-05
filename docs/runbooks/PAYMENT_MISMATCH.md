# Payment mismatch

## Symptoms

- Provider amount differs from the Turfly payment amount.
- Currency differs.
- Provider order belongs to a different merchant or venue.
- Provider reports success while Turfly shows pending or failed.
- Duplicate or missing payment references.
- Reconciliation flags a critical difference.

## Likely causes

- Client-supplied amount was trusted in a new code path.
- Coupon or promotion changed the amount after order creation.
- Currency or minor-unit conversion error.
- Wrong merchant account or environment.
- Duplicate order created under a retry.
- Provider fee or settlement amount confused with payment amount.
- Manual correction outside the audited path.

## Investigate

1. Treat as critical. Do not confirm or refund until verified.
2. Compare provider payment ID, order ID, amount, currency, merchant, status and timestamp.
3. Compare with the booking and payment attempt, including the server-computed amount.
4. Check the idempotency key and retry history.
5. Check coupon and promotion snapshots.
6. Check whether the payment belongs to the correct venue merchant account.
7. Check audit logs for manual changes.
8. Confirm the provider environment.

## Safe recovery

1. If the amount is wrong because Turfly undercharged, do not capture more without customer consent and provider support.
2. If Turfly overcharged, initiate a refund through the provider after approval.
3. If the booking is pending and the provider captured the correct amount, apply the verified event through the audited path.
4. If the merchant is wrong, stop online payments for that venue and escalate to the provider.
5. Never set `payment_status = SUCCESS` manually.
6. Record every action and reason in the incident.

## Verify

- Amount, currency, merchant and reference match.
- Booking state matches the money state.
- Refund is recorded and provider-confirmed if applicable.
- Reconciliation no longer reports the difference.
- The venue merchant status is correct.

## Escalate

- Platform owner and finance owner immediately.
- Payment provider support.
- Legal if customer funds are affected.
- Venue owner with a factual explanation.

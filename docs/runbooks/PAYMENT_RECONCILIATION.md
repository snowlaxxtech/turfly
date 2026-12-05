# Payment reconciliation

## Symptoms

- Daily reconciliation runs late or fails.
- Settlement total differs from captured payments.
- Refunds are missing from the settlement report.
- Provider fees or taxes are unexplained.
- A payment is captured but not settled after the expected window.
- A settlement line cannot be matched to a payment.

## Likely causes

- Missing settlement import.
- Provider settlement delay or hold.
- Refund timing across settlement cycles.
- Currency or fee treatment difference.
- Duplicate payment or duplicate settlement line.
- Payment created under the wrong merchant.
- Manual offline collection recorded in the wrong place.

## Investigate

1. Download the provider settlement report for the period.
2. Compare gross payments, refunds, fees, taxes and net settlement.
3. Match by provider payment ID and settlement ID, not by amount alone.
4. Check refunds and disputes in the same window.
5. Check merchant account and environment.
6. Check for duplicate provider events or duplicate attempts.
7. Check offline collections separately. They are not provider settlements.
8. Record the exact difference and the affected bookings.

## Safe recovery

1. Import the missing settlement through the service-role importer.
2. If a payment is captured but not settled, wait for the provider window and open a provider ticket if it exceeds policy.
3. If a refund is missing, check the provider refund status before reissuing.
4. If a duplicate line exists, do not delete it. Mark it as reviewed with evidence.
5. If a manual collection is wrong, correct it through an audited operation. Do not edit the booking total.
6. Escalate unresolved provider differences.

## Verify

- Every settlement line maps to a payment or refund, or is explicitly flagged.
- The net amount matches provider minus fees and refunds.
- No payment remains unexplained beyond the window.
- The reconciliation run is recorded with counts and differences.
- Finance owner signs off.

## Escalate

- Finance owner.
- Payment provider support.
- Platform owner if the difference is systemic.
- Legal if merchant funds or customer funds are at risk.

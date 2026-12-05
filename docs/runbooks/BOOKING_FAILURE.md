# Booking failure

## Symptoms

- Players cannot create a hold or confirm a booking.
- Availability loads but confirmation returns a server error.
- Owner manual booking fails.
- Booking creation success rate drops below the alert threshold.
- A booking is stuck in pending or held longer than expected.

## Likely causes

- Database unavailable or slow.
- Hold expiry scheduler missed.
- Exclusion conflict because the slot was taken.
- Venue or court not public, suspended or outside entitlement.
- Price rule or operating hours misconfiguration.
- RPC permission or grant regression after a migration.
- Payment provider disabled when an online method was chosen.
- Client sends a stale slot or an invalid duration.

## Investigate

1. Capture the request ID, venue ID, court ID, date and time.
2. Check the API response code and stable error code.
3. Check whether the venue is public and entitled.
4. Check operating hours, special hours and closures for that date.
5. Check for live holds and bookings in the same court and range.
6. Check the latest migration and release SHA.
7. Check database locks and slow queries.
8. Check the hold expiry scheduler and `expire_stale_holds` results.
9. Reproduce with a safe test venue or a hold only. Do not create a real payment.

## Safe recovery

1. If the slot is genuinely taken, return a clear conflict and offer alternatives. Do not force the booking.
2. If the scheduler missed, run hold expiry manually with owner approval.
3. If a migration broke an RPC grant, roll back the release or apply a forward fix. Do not grant broad execute to anon.
4. If the venue is misconfigured, correct the hours or price rule and audit the change.
5. If the provider is disabled, show pay-at-venue only. Never fake online success.
6. If a booking is stuck, inspect its state and use an audited server operation. Do not edit money directly.
7. If the database is the cause, follow `DATABASE_OUTAGE.md`.

## Verify

- A hold succeeds for an available slot.
- A second hold for the same slot is rejected.
- Confirmation from a valid hold succeeds.
- Price matches the server rule.
- Owner manual booking on the same slot is rejected.
- Audit and notification rows are written.

## Escalate

- Platform owner.
- Booking or database owner.
- Payment owner if the failure is during online checkout.
- Venue owner if the venue configuration is the cause.

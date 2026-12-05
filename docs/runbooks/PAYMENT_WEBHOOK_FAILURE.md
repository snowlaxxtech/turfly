# Payment webhook failure

## Symptoms

- Provider retries the webhook or reports delivery failures.
- Paid bookings remain `pending_payment`.
- Webhook route returns 4xx or 5xx.
- Sentry shows signature, parsing or database errors.
- Payment success rate drops while provider reports captures.

## Likely causes

- Wrong or rotated webhook secret.
- Provider sends a new event shape.
- Raw body was parsed before signature verification.
- Provider event ID missing or duplicated.
- Payment row not found because the order was created under another environment.
- Amount or currency mismatch.
- Database unavailable or permission denied.
- Webhook route blocked by SSO, host validation or a proxy.

## Investigate

1. Capture the provider event ID, payment reference, booking ID and request ID.
2. Check the provider dashboard delivery status and response code.
3. Confirm the webhook secret matches the environment. Do not print it.
4. Confirm the raw body signature verification path is used.
5. Check `webhook_events` for the event and its result.
6. Check the payment attempt and booking state.
7. Check whether the provider is sandbox while the app is production, or the reverse.
8. Check the route is reachable without browser auth or SSO.
9. Check database errors and queue state.

## Safe recovery

1. Fix the secret or configuration and redeploy.
2. If the route is blocked by SSO or host rules, correct the deployment protection scope.
3. If the event is malformed, do not force a paid state. Capture the payload safely and contact the provider.
4. If the payment is valid and the booking is pending, replay through the audited apply path. Do not update tables by hand.
5. If the hold expired, follow the late payment policy. Do not silently confirm.
6. If the booking was already confirmed, ensure the replay is idempotent.
7. If the database is down, follow `DATABASE_OUTAGE.md`.

## Verify

- Provider test event receives a 2xx.
- Duplicate event returns success and does not double confirm.
- A captured payment confirms exactly one booking.
- A failed payment does not confirm.
- An amount mismatch is rejected and alerted.
- The booking and payment audit trail is complete.

## Escalate

- Platform owner.
- Payment provider support with event ID and timestamp.
- Finance owner if money was captured without a booking.
- Database owner if state is inconsistent.

# Realtime outage

## Symptoms

- Owner calendar does not show new bookings without a reload.
- Notification bell shows reconnecting or offline.
- Supabase Realtime status is degraded.
- WebSocket connections fail or churn.
- Realtime events arrive late or duplicate.

## Likely causes

- Supabase Realtime incident.
- Channel authorization failure.
- RLS policy error or missing grant.
- Token or session expired.
- Client subscription cleanup bug.
- Network or proxy blocking WebSocket.
- Event volume spike.

## Investigate

1. Confirm the database and API are healthy.
2. Check the Supabase Realtime status and connection counts.
3. Check the browser console and connection state.
4. Check channel authorization and RLS for the user and venue.
5. Check whether polling still refreshes data.
6. Check for duplicate or missing events.
7. Check whether only one venue or all venues are affected.
8. Check recent deploys and policy changes.

## Safe recovery

1. Let polling continue. Never leave the owner with a screen that looks live but is stale.
2. Show a stale indicator and a manual refresh action.
3. If authorization is broken, fix the policy or token and redeploy.
4. If the provider is down, publish a status note and rely on polling.
5. If event volume is the cause, reduce payloads or batch updates.
6. Do not write booking data from the client to recover a missed event.

## Verify

- Realtime connection returns to live.
- A test booking appears without reload.
- Duplicate events do not duplicate rows.
- Polling fallback works when Realtime is blocked.
- The stale indicator clears.

## Escalate

- Platform owner.
- Supabase support if the service is down.
- Realtime owner.
- Venue owner if a specific venue is affected.

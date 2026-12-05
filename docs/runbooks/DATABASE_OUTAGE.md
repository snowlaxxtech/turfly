# Database outage

## Symptoms

- `/api/ready` returns `503` with `timeout`, `network_error`, `unauthorized` or `dependency_error`.
- Public and owner pages fail to load tenant data.
- Booking and payment mutations fail.
- Supabase dashboard shows database unavailable or connection saturation.
- Queue consumers stop processing.

## Likely causes

- Supabase incident or maintenance.
- Connection pool exhaustion.
- Bad migration or long-running lock.
- Network or DNS failure from the deployment region.
- Expired or rotated database credentials.
- Unexpected traffic spike.

## Investigate

1. Open the Supabase status page and project health.
2. Confirm the incident start time and the affected region.
3. Check `/api/health` separately. It may remain 200 while readiness fails.
4. Check Vercel function logs for connection errors. Use request IDs.
5. Check database connections, CPU, memory and long-running queries.
6. Check recent deploys and migrations.
7. Confirm the application has the expected Supabase URL and key names. Do not print values.
8. Check whether only writes fail or reads fail too.

## Safe recovery

1. If the provider reports an incident, stop changing the application. Communicate status.
2. If credentials are wrong, restore the correct server-only values and redeploy.
3. If the pool is exhausted, reduce concurrency or restart the affected serverless functions. Do not increase limits blindly.
4. If a migration caused a lock, identify the query and terminate only the blocking session with owner approval. Do not rewrite an applied migration.
5. If the database is read-only or degraded, disable new online payment attempts and keep pay-at-venue if reads work.
6. Do not write to a local cache as if it were the database.
7. Do not restore a backup until an incident commander approves the data loss window.

## Verify

- `/api/ready` returns 200.
- A public venue page loads real data.
- An owner can read a booking.
- A staging or controlled booking hold succeeds.
- A payment webhook can be verified in sandbox.
- Queue consumers resume and no duplicate jobs run.

## Escalate

- Platform owner.
- Supabase support with project reference, region, incident time and request ID.
- Payment provider support if payments were in flight.
- Legal or privacy owner if data exposure is suspected.

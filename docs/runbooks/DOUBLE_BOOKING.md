# Double booking

## Symptoms

- Two live bookings overlap on the same court and time.
- Two customers arrive for one slot.
- An alert reports an overlap query result greater than zero.
- A manual booking or reschedule bypassed the expected conflict.

## Likely causes

- A direct table write bypassed the RPC and constraint.
- The exclusion constraint or index is missing after a migration.
- A status was changed to a live status without a conflict check.
- Time zone or interval boundary error.
- A restore introduced inconsistent rows.
- A bug in a new mutation path.

## Investigate

1. Treat this as critical. Declare an incident.
2. Identify both booking IDs, venue, court, time range, status, amount and created time.
3. Confirm both are in a live status.
4. Check the exclusion constraint and index on `bookings`.
5. Check whether either row was written outside the RPC.
6. Check recent migrations, deploys and restores.
7. Check the audit log and booking events for the actor and time.
8. Check whether the overlap involves a hold, a closure or a manual booking.

## Safe recovery

1. Do not delete a booking. Preserve both records.
2. Contact the affected venue and customers with facts.
3. Offer a reschedule or refund according to policy.
4. Use an audited server operation to cancel or move one booking. Record the reason and actor.
5. If a constraint is missing, stop all booking writes and apply a forward migration. Do not edit existing rows without a plan.
6. If a code path bypassed the RPC, disable that path and roll back the release.
7. If data is corrupted from a restore, follow `BACKUP_RESTORE.md` with an incident commander.

## Verify

- The overlap query returns zero for live statuses.
- The exclusion constraint exists and is valid.
- A hold and confirmation test cannot create an overlap.
- Manual booking and reschedule still reject conflicts.
- Affected customers have a confirmed resolution.
- Audit rows record the correction.

## Escalate

- Platform owner immediately.
- Database owner.
- Venue owner and affected customers.
- Legal or privacy owner if personal data was exposed during the incident.

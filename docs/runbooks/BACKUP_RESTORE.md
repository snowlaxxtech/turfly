# Backup restore

## Symptoms

- Data loss or corruption.
- A destructive migration or manual action.
- Provider incident requires recovery from a point in time.
- A restore drill is due.
- A table or storage bucket is missing.

## Likely causes

- Accidental delete or update.
- Bad migration.
- Application bug writing incorrect data.
- Provider failure.
- Storage object loss.
- Security incident.

## Investigate

1. Declare an incident and assign an incident commander.
2. Stop deploys, migrations and writes where possible.
3. Record the current release, migration version and incident time.
4. Identify the data set and the target recovery time.
5. Confirm the available backup and PITR window.
6. Estimate the data loss window.
7. Notify the owner and affected venue owners with facts.

## Safe recovery

1. Restore to an isolated non-production project first.
2. Verify schema version and data integrity.
3. Restore storage if needed.
4. Verify auth and MFA.
5. Rotate secrets before pointing production at the restore.
6. Cut over only with written approval.
7. Re-register provider webhooks if the host changes.
8. Watch errors, queue depth and reconciliation for one hour.

## Verify

- Health and readiness pass.
- Public venue and owner login work.
- Booking availability matches the restored data.
- No overlapping live bookings exist.
- Payment and refund counts match expectations.
- Storage images load.
- Audit history is present.
- Queue does not replay old jobs twice.

## Escalate

- Platform owner.
- Supabase support.
- Payment provider if payment state is involved.
- Legal or privacy owner if personal data was lost or exposed.
- Affected venue owners after facts are confirmed.

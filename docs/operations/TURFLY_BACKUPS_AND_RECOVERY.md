# Turfly backups and recovery

Date: 2026-11-03
Status: operating plan and documented procedure. No backup or restore has been verified in this repository. Do not claim a backup is working until a restore drill passes.

## 1. What must survive

| Data | Store | Recovery priority |
|---|---|---|
| Auth users and identities | Supabase Auth | Critical |
| Venues, courts, hours, prices | Postgres | Critical |
| Bookings, holds and events | Postgres | Critical |
| Payments, refunds and settlements | Postgres | Critical |
| Customers and guest records | Postgres | Critical |
| Audit logs | Postgres | High |
| Subscriptions and entitlements | Postgres | High |
| Notifications and job ledger | Postgres | High |
| Venue images and branding assets | Supabase Storage | High |
| Application code and migrations | Git and repository | Critical |
| Provider configuration | Provider dashboards and secret manager | Critical |
| Observability history | Sentry and OTLP vendor | Medium |

Secrets are restored by rotation, not by copying old values from a backup. A restored environment receives fresh credentials.

## 2. Supabase plan requirements

Confirm the plan provides:

- Automated daily database backups.
- Point-in-time recovery (PITR) if the business requires a recovery point objective measured in minutes.
- Storage backup or a documented object export.
- Auth user export or a tested project restore path.
- Sufficient retention for the legal and financial record policy.

If PITR is not available, the recovery point objective is the last daily backup. Record that limitation. Do not imply PITR exists.

## 3. Objectives

These are proposed targets, not verified results.

| Metric | Target | Notes |
|---|---|---|
| RPO for financial and booking data | 15 minutes or better with PITR | Daily backup alone is not 15 minutes |
| RPO for storage | 24 hours | Depends on provider capability |
| RTO for full service | 4 hours | Measure in a drill |
| RTO for read-only venue data | 1 hour | Only if a read replica or export exists |
| Restore drill frequency | Quarterly, and before a major launch | Record evidence |

The owner must approve the final RPO and RTO. They drive cost.

## 4. Backup configuration

1. Enable automated backups in Supabase.
2. Enable PITR if the plan supports it and the RPO requires it.
3. Confirm the retention window.
4. Enable storage backups or schedule a storage inventory and object export.
5. Store a copy of migration files and application release tags outside the primary provider.
6. Store environment variable names and setup steps in a secret manager. Never store values in Git.
7. Record provider account owners and billing owners.
8. Record how to obtain support during a provider outage.

## 5. Restore procedure

Use a non-production project first. Never restore over production without an approved incident commander and a written reason.

### 5.1 Prepare

1. Declare an incident and assign an incident commander.
2. Freeze deploys and migrations.
3. Capture the current state: release SHA, migration version, provider status, incident start time.
4. Choose the target recovery time.
5. Create or select an isolated restore project.
6. Confirm no production secrets are copied into the restore project.
7. Notify the owner and support.

### 5.2 Restore database

1. Use the Supabase dashboard restore or PITR control for the target timestamp.
2. Wait for the database to become available.
3. Confirm the schema migration version matches the release.
4. Run read-only integrity checks:
   - Row counts for venues, bookings, payments, refunds and subscriptions.
   - No orphaned bookings without a venue.
   - No payment without a booking.
   - No confirmed booking overlapping another live booking on the same court.
   - `venue_is_public` returns the expected venues.
5. Run the application readiness check against the restore project.
6. Open a public venue page and an owner login in the restore environment.
7. Verify a safe read of availability.
8. Do not create real payments.

### 5.3 Restore storage

1. Restore the `venue-images` bucket or copy the exported objects.
2. Verify object paths follow `venue-images/{venue_id}/{file}`.
3. Verify public asset reads and private upload restrictions.
4. Check a sample of venue covers, logos and gallery images.

### 5.4 Restore auth

1. Confirm users can authenticate in the restore environment.
2. Confirm MFA enrollment state for platform admins.
3. Confirm no test or preview user gained platform access.
4. Rotate provider secrets before pointing real traffic at the restore.

### 5.5 Cut over

1. Update DNS or the deployment environment only after the restore is verified.
2. Point the application at the restored database and storage.
3. Rotate database, service role, payment, email, SMS and observability secrets.
4. Re-register webhooks with the provider if the host changed.
5. Run a booking and payment sandbox test.
6. Watch error rate, queue depth and payment reconciliation for at least one hour.
7. Record the actual RTO and data loss window.

## 6. Verification checklist

- [ ] Health and readiness return success.
- [ ] Public marketplace loads.
- [ ] A published venue loads on its subdomain or `/t/[slug]`.
- [ ] Owner login and MFA work.
- [ ] Owner can read bookings and payments.
- [ ] Customer can read a booking with a valid lookup token.
- [ ] Availability matches the restored database.
- [ ] No overlapping live bookings for the same court.
- [ ] Storage images load.
- [ ] Queue backend is available and no duplicate jobs are replayed.
- [ ] Webhooks reject unsigned requests and accept a signed test event.
- [ ] Audit logs contain the expected history.
- [ ] No secret was committed or printed.

## 7. Partial recovery scenarios

### Database only

Restore the database, keep the current application release if the schema is compatible. Verify migrations.

### Storage only

Restore objects, keep the database. Verify paths and public reads. Missing media should degrade to a placeholder, not break the page.

### Application only

Redeploy the last known good release. Do not touch the database unless the release requires a migration.

### Provider outage

If Supabase is unavailable, the application cannot serve tenant data. Show an honest unavailable state. Do not write to a local cache as if it were the source of truth.

## 8. Data export and deletion

### Owner export

- Require the `export_data` permission.
- Allow a date range.
- Include bookings, customers, payments and refunds for that venue only.
- Audit the export.
- Deliver through a short-lived download, not a public URL.

### Account closure

- Verify identity and authority.
- Preserve financial and audit records for the approved retention period.
- Delete or anonymize personal data that is not legally required.
- Keep an audit record of the closure.
- Do not delete a venue as a side effect of subscription expiry.

### Retention

Define retention with legal and accounting input:

- Bookings and payments: financial record period.
- Refunds and settlements: financial record period.
- Audit logs: security and compliance period.
- Support tickets: support period.
- Analytics: short, aggregated.
- Backups: provider retention plus one cycle.

DPDP and consumer protection review is required before publishing a retention policy. This document is not legal advice.

## 9. Backup monitoring

- Alert on a failed scheduled backup.
- Alert when the last successful backup is older than the expected interval.
- Alert when PITR is disabled unexpectedly.
- Record backup restore drills in the incident or operations log.
- Review storage growth and cost quarterly.

## 10. What not to claim

- Do not claim PITR works until it is enabled and a restore is tested.
- Do not claim storage is backed up until an object restore is tested.
- Do not claim the RTO until a drill measures it.
- Do not claim a backup exists because a dashboard shows a green icon. Verify a restore.

## 11. Escalation

1. Incident commander.
2. Platform owner.
3. Supabase support with project reference and incident time.
4. Payment provider support if payment state is involved.
5. Legal or privacy owner if personal data exposure is possible.
6. Communicate status to affected venue owners with facts only. Do not speculate about data loss.

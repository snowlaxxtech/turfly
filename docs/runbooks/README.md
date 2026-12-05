# Runbooks

Date: 2026-11-03
Scope: operational response for the Turfly target platform.

Each runbook follows the same structure: symptoms, likely causes, investigation, safe recovery, verification and escalation.

| Runbook | Use when |
|---|---|
| `DATABASE_OUTAGE.md` | Database is unreachable or readiness fails |
| `BOOKING_FAILURE.md` | Booking creation or confirmation fails |
| `DOUBLE_BOOKING.md` | Overlapping live bookings are detected |
| `PAYMENT_WEBHOOK_FAILURE.md` | A signed provider event is failing |
| `PAYMENT_MISMATCH.md` | Amount, currency, merchant or status does not match |
| `PAYMENT_RECONCILIATION.md` | Settlement or daily reconciliation differs |
| `OTP_PROVIDER_FAILURE.md` | SMS OTP delivery fails or spikes |
| `EMAIL_DELIVERY_FAILURE.md` | Transactional email fails or bounces |
| `REALTIME_OUTAGE.md` | Owner realtime updates stop |
| `SUBDOMAIN_FAILURE.md` | A venue host does not resolve |
| `QUEUE_BACKLOG.md` | pgmq jobs are stuck or aging |
| `CACHE_INVALIDATION_FAILURE.md` | Public venue data is stale after an edit |
| `DEPLOYMENT_ROLLBACK.md` | A release is failing in production |
| `BACKUP_RESTORE.md` | Data recovery is required |

Rules common to every runbook:

1. Declare an incident before making risky changes.
2. Preserve evidence: request IDs, trace IDs, timestamps, release SHA and affected venue IDs.
3. Do not put secrets, OTPs, tokens or full customer data in chat or tickets.
4. Prefer a reversible action.
5. Record the action, actor, reason and result in the incident.
6. Verify with a real read or provider check, not a green dashboard alone.

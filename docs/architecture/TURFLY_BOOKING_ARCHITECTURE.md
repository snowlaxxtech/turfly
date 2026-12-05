# Turfly booking architecture

Date: 2026-11-03
Status: the current engine is implemented in Postgres and has recorded SQL, smoke and unit evidence. The gaps in this document are required before the engine is considered complete for the target platform.

## 1. Source of truth

Postgres owns inventory. The browser may display a slot, price or hold countdown, but it never decides availability, amount, status or ownership.

Authoritative objects:

| Object | Table | Authority |
|---|---|---|
| Venue publication | `venues`, `venue_is_public` | Public visibility |
| Resource | `courts` | Bookable inventory |
| Opening hours | `operating_hours`, `special_hours` | Valid time window |
| Price | `price_rules`, `resolve_booking_price` | Amount and rule snapshot |
| Hold | `booking_holds` | Temporary exclusive claim |
| Booking | `bookings` | Confirmed or pending record |
| Closure | `venue_closures`, `availability_blocks` | Blocked inventory |
| Payment | `payments` | Provider state |
| Refund | `refunds` | Refund state |
| Check-in | `check_ins` | Attendance |
| Collection | `offline_collections` | Cash or offline money |
| Closing | `daily_closings` | Daily reconciliation |

## 2. Booking lifecycle

### 2.1 Current database statuses

`booking_status` currently supports:

- `held`
- `pending_payment`
- `confirmed`
- `checked_in`
- `completed`
- `cancelled_by_customer`
- `cancelled_by_venue`
- `expired`
- `no_show`

### 2.2 Target vocabulary mapping

| Target status | Current representation | Notes |
|---|---|---|
| `PENDING` | `pending_payment` | Payment or confirmation not complete |
| `HOLD` | `booking_holds` plus `held` | Temporary inventory claim |
| `CONFIRMED` | `confirmed` | Inventory and payment policy satisfied |
| `CANCELLED` | `cancelled_by_customer` or `cancelled_by_venue` | Actor is preserved |
| `COMPLETED` | `completed` | Service delivered |
| `NO_SHOW` | `no_show` | Attendance failure |
| `EXPIRED` | `expired` | Payment or hold window elapsed |

Do not rename the existing enum in place for cosmetic alignment. Add a mapping layer in shared types and document new values when a migration is justified.

## 3. Hold contract

### 3.1 Creation

`create_booking_hold` must:

1. Resolve the venue by slug and confirm public eligibility.
2. Resolve the court and confirm it belongs to that venue and supports the sport.
3. Confirm the slot is inside opening hours for that weekday, in the future, and within the allowed duration.
4. Reject overlap with live bookings, live holds and closures.
5. Take a transaction-scoped advisory lock on the court.
6. Delete or ignore expired holds for that court.
7. Compute the price on the server and store the rule snapshot.
8. Insert the hold with a 10 minute expiry.
9. Return the hold ID, amount, currency and expiry.

### 3.2 Expiry

- Holds expire after 10 minutes.
- Expired holds release inventory.
- A scheduled job calls `expire_stale_holds()` every minute.
- A late payment must not confirm an expired hold silently.

### 3.3 Confirmation

`confirm_booking_from_hold` must:

1. Lock the hold.
2. Confirm it is unexpired and unused.
3. Recheck the court, venue, hours, closure and overlap.
4. Recompute or verify the price snapshot.
5. Create the booking with the server amount and snapshot.
6. Apply a coupon atomically if present.
7. Mark the hold consumed.
8. Write booking events and notifications in the transaction.
9. Return the booking and lookup token.

Pay-at-venue confirms immediately with `payment_status = pay_at_venue`. Online payment creates a `pending_payment` booking and a payment record. Only a verified capture webhook confirms it.

## 4. Concurrency model

### 4.1 Database mechanisms

- `tstzrange` for start-inclusive, end-exclusive intervals.
- GiST exclusion constraint on `bookings (court_id, time_range)` for live statuses.
- GiST exclusion constraint on `booking_holds` for live holds.
- Transaction-scoped advisory lock on the court during hold creation.
- Row locks with `FOR UPDATE` during confirmation and status changes.
- Unique constraints for public code, QR token hashes and provider event IDs.
- Idempotency keys for payment and job creation.

### 4.2 Why this is safe

The exclusion constraint is the final authority. Even if two requests pass an earlier availability read, only one insert can commit. The advisory lock reduces retry churn but is not the only protection.

### 4.3 Required regression scenarios

| Scenario | Expected behaviour | Current state | Action |
|---|---|---|---|
| Two users book the same slot | One commits, one receives conflict | Constraint recorded | Add automated CI test |
| Two users hold the same slot | One hold commits | Constraint recorded | Add automated CI test |
| Payment arrives after hold expiry | Do not confirm silently; record late event and reconcile | No dedicated path | Add state and runbook |
| Duplicate payment webhook | No double effect | Idempotent event recorded | Keep and test |
| Late payment success | Confirm only if inventory can be safely reacquired, otherwise refund or manual review | Not implemented | Add policy |
| Failed payment | Booking remains pending or expires | Implemented | Keep |
| Customer closes browser | Hold expires and inventory returns | Implemented with scheduler | Schedule |
| Owner manual booking on occupied slot | Rejected | Recorded | Keep |
| Owner blocks a held slot | Policy must be explicit; never silently break a paid booking | Not fully specified | Define |
| Venue closure | Existing bookings need owner action; new bookings blocked | Implemented | Keep |
| Reschedule | Revalidate availability, price and payment | Implemented | Keep |
| Cancellation | Policy refund row and audit | Implemented | Keep |
| Partial payment | Needs explicit state | Enum limitation | Add additive state |
| Refund | Separate state machine | Rows only | Add execution |
| Duplicate retry | Idempotent | Partial | Extend keys |

## 5. Pricing

- Money is integer paise in `BIGINT`.
- `resolve_booking_price` chooses the rule by precedence.
- The hold stores the amount and rule snapshot.
- The booking copies the snapshot.
- Later price edits never change historical bookings.
- Promotions and coupons are resolved on the server.
- A promo must never discount blocked or booked inventory.
- The client preview may differ only for display. The server response is authoritative.

## 6. Availability

`public_venue_day` returns:

- Courts and supported sports.
- Opening and special hours.
- Busy intervals from bookings and holds.
- Blocked intervals.
- Price rules.
- Slot status per interval.

Rules:

- No customer name, phone, email, payment or owner identifier.
- Slot states are `available`, `held`, `booked`, `blocked`, `past`.
- Cached availability is valid for a short display window only.
- The confirmation transaction rechecks inventory.

## 7. Manual bookings, closures and reschedule

### Manual booking

- Requires `manage_bookings`.
- Uses the same conflict rules as online booking.
- Records the actor, source and amount.
- May record an offline collection separately.
- Is audited.

### Closure

- Requires `manage_bookings` and `manage_resources`.
- Can target one court or all courts.
- Does not delete bookings. It blocks new inventory.
- Existing bookings require an explicit owner decision.

### Reschedule

- Requires `manage_bookings`.
- Revalidates court, hours, future time, closures and conflicts.
- Recomputes the price.
- Rejects paid bookings when the new price differs, to avoid silent undercharge or overcharge.
- Writes a booking event and audit row.

## 8. QR and check-in

- Raw QR token is returned once by `issue_booking_qr()`.
- Only a SHA-256 hash is stored in `booking_qr_tokens`.
- Reissue replaces the hash, invalidating the previous credential.
- Check-in opens 60 minutes before start and closes at the later of start plus 60 minutes or booking end.
- Duplicate scans return the existing check-in with `duplicate = true`.
- Check-in requires the `check_in` permission.
- QR tokens are never logged.

## 9. Offline collections and daily closing

- Amounts are paise and cannot exceed the server-computed outstanding balance.
- `(venue_id, idempotency_key)` makes collection retries safe.
- Partial collection leaves `payment_status = pay_at_venue` because the current enum has no partial value.
- Full collection sets `payment_status = paid`.
- `close_day` computes expected cash from cash collections minus cash-paid expenses.
- Approved closings are immutable.
- Cash handovers are request and approval records, not bank transfers.
- Provider settlements are separate import-only records.

## 10. Notifications and events

A booking write should produce, in the same transaction where practical:

1. The booking row.
2. A booking event row.
3. An in-app notification row for the correct recipient.
4. A job request for email, SMS or realtime delivery.
5. An audit row for privileged actions.

The worker publishes realtime and sends notifications after commit. A failed notification never rolls back a confirmed booking. The delivery is retried or dead-lettered.

## 11. Performance

- Slot reads are date bounded and court indexed.
- Booking writes are short.
- Public availability uses one aggregate read per court and date.
- Owner calendar uses range reads, not per-slot queries.
- Reports use date bounds and indexes.
- Large lists use cursor pagination.
- No unbounded `count(*)` on a growing table without an index or summary.

Required indexes already include court and time, venue and start time, booking status and venue, hold expiry, payment booking and provider reference. Add indexes only from observed query plans.

## 12. Failure handling

| Failure | User behaviour | System behaviour |
|---|---|---|
| Slot taken during checkout | Clear conflict message and alternative slots | No booking created |
| Hold expired | Clear expiry message and restart | Inventory released |
| Payment pending | Show pending pass, never confirmed | Webhook decides |
| Webhook failed | Booking remains pending | Retry, dead letter, incident |
| Amount mismatch | Do not confirm | Alert and manual review |
| Provider timeout | Do not claim success | Retry or pending state |
| Database unavailable | Clear service error | Readiness fails, incident opens |
| Scheduler missed | Holds may linger | On-demand cleanup and alert |
| Duplicate submit | One booking | Idempotency and lookup |

## 13. Test plan

Add these to the existing Vitest, Playwright and pgTAP setup:

1. Two concurrent hold requests for one slot.
2. Two concurrent confirmations from one hold.
3. Payment after hold expiry.
4. Duplicate webhook after confirmation.
5. Late capture after booking expiry.
6. Manual booking against a held slot.
7. Closure overlapping a held slot.
8. Reschedule into a conflict.
9. Paid booking reschedule with a price change.
10. Cancellation with each refund policy.
11. QR scan before, during and after the window.
12. Offline collection over the outstanding balance.
13. Daily closing with cash refunds and expenses.
14. Tenant A cannot confirm venue B hold.
15. Scheduler expiry releases inventory.

## 14. Open decisions

- Whether an owner may block a slot that a customer has already paid for. The safe default is no, with explicit customer resolution.
- Whether a late capture may reacquire inventory automatically. The safe default is no, with refund or manual review.
- Whether partial payments become a first-class enum value. The current operational workaround should be replaced only through an additive migration.
- Whether group or multi-slot bookings share one booking record or create child bookings. Do not implement until the pricing and cancellation policy is defined.

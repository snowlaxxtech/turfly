# Booking calendar UX

> Historical design and audit note: this file predates later owner operations, permission, theming and onboarding work. Status tables and gap lists may be out of date. Current status is in `docs/PROGRESS.md` and `docs/STATUS_AND_HANDOFF.md`.

The calendar is the owner’s operational home. It is implemented in
`components/owner/OwnerCalendar.tsx` and backed by legacy
`GET /api/owner/slots`, which verifies membership server-side.

Legend: **IT** implemented · **CR** credentials required · **DNS** manual
DNS/provider approval · **NI** not implemented.

## Views

**IT (basic).** Day, Week and Month buttons, previous/next navigation, date
input and Today. Day is the default.

| View | Desktop | Mobile |
|---|---|---|
| Day | One card per court with a horizontal slot strip | Same, stacked |
| Week | Resource rows by seven date columns | Seven stacked day cards |
| Month | 7-column grid with booked/held/blocked count pills | Vertical date list |

Week and month fetch each day with a separate request and then aggregate counts.
There is no cache, virtualization, or range API. A month load can issue 28-31
requests; failures are swallowed as empty days, which can look like no bookings.

Not present: resource columns with time rows, a current-time indicator, filter
by resource/source/payment, or a quick-book action from a slot.

## Status system

| Status | Visual | Text/icon |
|---|---|---|
| Available | Neutral border/background | No label |
| Held | Amber tint | “held” |
| Booked | Green tint | “booked” |
| Blocked | Destructive tint | “blocked” |
| Past | Muted | “past” |

Status is conveyed with colour plus a text label, so it is not colour-only.
The legend is visible on `sm+` and hidden on the smallest screens. Payment
state, booking source and manual-vs-online origin are not represented. There is
no separate “partially paid”, “promotional”, “cancelled”, “completed”,
“checked-in” or “no-show” slot treatment; those appear only in the bookings
list.

A slot chip is a `<span>`, not a button. It shows time and status but cannot be
opened, selected, blocked, or booked directly.

## Booking detail drawer

**NI.** There is no drawer. The bookings page lists up to 100 rows with code,
customer, court, time, source, amount, status, payment status, a status dropdown
and reschedule link. It has search by code/name/phone and a status filter, but
no date range, source filter, cursor pagination, CSV export on this page, or
payment timeline. The reports page exports 30-day CSV.

## Manual booking

**IT.** The calendar form calls `create_manual_booking` with venue, court,
sport, selected date, start time, duration, customer name/phone, notes and a
source (`manual_phone`, `manual_walk_in`, `whatsapp`). The RPC:

- verifies membership and court/sport;
- checks operating hours and future time;
- rejects overlap with bookings, active holds and closures;
- resolves price from `resolve_booking_price`;
- inserts a `confirmed` booking with `payment_status='pay_at_venue'`;
- writes an audit log and returns a public code.

The form cannot set amount, discount, amount collected, balance, payment method,
email, or “other” source. It cannot record a later cash/UPI collection; there is
no owner payment-recording RPC. Do not claim offline collections are tracked.

## Blocking slots

**IT.** `create_closure` creates a `venue_closures` row for one court or all
courts, with a start/end and reason. It verifies membership and audits the actor.
The form accepts a date, start/end and reason. It does not prevent a closure
from overlapping an existing booking; existing bookings are not cancelled and
the closure only blocks new availability.

## Conflict guarantees

Database, not UI, is authoritative: `bookings` and `booking_holds` have GiST
exclusion constraints on court and `tstzrange`; hold creation uses a
transaction-scoped advisory lock; closures participate in RPC conflict checks.
Manual bookings share the same checks. These guarantees are **IT**.

## Timezone

**NI (owner side).** The owner calendar hardcodes `+05:30` for day windows and
labels, while public availability reads `venues.timezone`. A non-IST venue would
show wrong slots to staff. Fix by passing the venue timezone to the owner API
and all date math.

## Offline limits

**NI / PARTIAL.** A service worker and a global online/offline widget now exist,
but there is no cached calendar snapshot, per-venue last-sync, owner-header
connection state, or write queue. With no connection the calendar fetches
return empty and the UI can imply “no slots”; the widget’s timestamp is the
browser’s online time, not a calendar sync. There is no authoritative offline
booking, payment confirmation, price edit or inventory mutation. See
`MOBILE_PWA_SPECIFICATION.md`.

## Required next steps

1. Add a real booking drawer with actions and a payment timeline.
2. Add filters, pagination and CSV export.
3. Add manual amount/collected/balance/method and audit.
4. Add resource/time grid on desktop and agenda on mobile.
5. Surface paid, partial, manual, promotional, cancelled and completed states.
6. Use the venue timezone and one range endpoint.
7. Add offline read-only snapshot with explicit stale/online state.

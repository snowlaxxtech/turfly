# Promotional slot engine

> Historical design and audit note: this file predates later owner operations, permission, theming and onboarding work. Status tables and gap lists may be out of date. Current status is in `docs/PROGRESS.md` and `docs/STATUS_AND_HANDOFF.md`.

There is no slot-level promotion engine. The live capability is a venue coupon
applied at booking confirmation. The owner UI calls it “Coupons”; do not market
it as “fill empty slots” or “happy hour” until slot targeting exists.

Legend: **IT** implemented · **CR** credentials required · **DNS** manual
DNS/provider approval · **NI** not implemented.

## Implemented coupon fields

Table: `public.coupons`, owner page `/owner/venues/[id]/coupons`.

| Field | Rule |
|---|---|
| `code` | 3-24 chars, uppercase letters/digits/underscore/dash |
| `label` | Optional display text |
| `discount_percent` | Integer 1-100 |
| `max_discount_paise` | Optional cap; null means no cap |
| `starts_at` | Timestamp; DB-supported, not exposed in owner form |
| `ends_at` | Optional end timestamp |
| `max_redemptions` | Optional total redemption limit |
| `redemption_count` | Incremented on confirmation |
| `is_active` | Pause/activate |

The server action adds a code, label, percent, cap, maximum redemptions and end
date. It does not collect a start date, court, day, time window, or offer badge.

## Pricing precedence

1. `resolve_booking_price` chooses the price rule at hold creation using:
   court-specific over venue-wide, then special_date > peak_hours >
   weekend/weekday, then explicit priority.
2. The hold stores the gross amount and rule identity.
3. `confirm_booking_from_hold` copies the gross from the hold; the client cannot
   set it.
4. If a coupon code is supplied, the RPC looks it up with `FOR UPDATE`, checks
   active/start/end/redemption count, and computes
   `discount = min(gross * percent / 100, max_discount)`.
5. `total_amount_paise = gross - discount`, never below zero.
6. The booking stores `amount_paise = gross`, `discount_paise`, net total,
   coupon id/code and a pricing snapshot. Redemption is recorded and counted.

This is server-authoritative for online and pay-at-venue checkout. The client
receives prices for display but cannot submit an amount.

## Caps and floors

**IT (cap) / NI (floor).** `max_discount_paise` caps absolute discount. There is
no minimum net price or floor; a 100% coupon is valid and produces a zero-rupee
booking. No per-slot floor, no venue-level floor, and no “maximum discount per
day” rule exist.

Before enabling aggressive campaigns, add a floor in paise on the coupon or
venue, enforce it inside the RPC, and reject a configuration whose floor exceeds
the slot price. Audit every coupon creation and pause.

## Booked and blocked slots

**NI.** Because coupons apply to a confirmed booking, they cannot be attached to
an unavailable slot in the first place; the hold/confirmation path rejects
conflicts. But there is no slot promotion that renders on availability, so there
is also no rule preventing an owner from creating an offer on a booked/blocked
time. The requested “do not allow discounts on booked/blocked slots” is
therefore not applicable yet and not enforced as a promotion rule.

## Manual bookings

**NI.** `create_manual_booking` does not accept a coupon, amount override,
discount, collected amount, or payment method. Manual bookings are always
`pay_at_venue` at the resolved gross. Owners cannot apply a coupon or record a
discount at the counter.

## Missing slot-promotion model

A future `promotions` table should include: venue, optional court, sport, date
or date range, weekday set, start/end time or explicit slots, discount percent
or fixed amount, cap, floor, label, visibility, start/end publication, status,
created_by and timestamps. A promotion slot must be unique per court/time to
avoid stacking.

Required server rules:

- Reject booked, held, blocked, past, closed and out-of-hours slots.
- Resolve one best promotion, never stack two percentage offers silently.
- Apply after the base price, before tax/fees; store the promotion id/version
  in the booking snapshot.
- Enforce cap and floor in SQL.
- Do not auto-change prices. Suggestions require explicit owner approval.
- Invalidate a promotion when a conflicting booking is created, or recompute
  only for future unbooked slots.
- Show original price struck through, offer price, badge and validity on the
  public site.

## UX requirements for the owner

The requested flow is not present: pick court, date(s), time range/slots,
discount type/value, limit, start/end, label, visibility, preview, publish.
Today the owner can only create a code. A slot promotion editor should show
affected slots, expected net price, conflicts and a publish summary.

## Honest language

- “Coupons” are booking-level codes, not time-slot offers.
- There is no automatic discount suggestion, occupancy analysis, or happy-hour
  automation.
- There is no floor; 100% off is possible.
- No discount can be applied to a manual booking.
- All discounts are computed in Postgres, not in the browser.

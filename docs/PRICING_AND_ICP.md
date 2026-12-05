# Pricing and ICP  -  India launch

**Status:** living launch document · last updated 2026-11-01
**Owner:** growth/product (Turfly) · **Companion:** [GROWTH_LAUNCH.md](./GROWTH_LAUNCH.md)
**This is not legal, tax or accounting advice.** Legal/tax items are marked `[LEGAL]` and must be reviewed before launch.

## 0. How to use this document

This file decides **who we sell to, how we position Turfly, what we charge, what is actually enforced, and how to talk about limits without lying**. The growth playbook uses these decisions.

**Legend**

| Tag | Meaning |
|---|---|
| `[FACT]` | Verified in the repository or database migrations at the time of writing. |
| `[ASSUMPTION]` | A planning guess. Replace with real data. Never present it as a customer proof point. |
| `[TARGET]` | A goal, not a forecast or promise. |
| `[NOT SHIPPED]` | Not implemented in the product today. Do not sell it as available. |
| `[EXTERNAL]` | Needs a credential, provider approval, DNS access, or third-party action. |
| `[LEGAL]` | Needs qualified legal/tax review before reliance. |
| `[VERIFY]` | Check the current environment/provider before relying on it. |

**Sources of truth**

- Plans and prices: `public.subscription_plans` (seeded in `supabase/migrations/20260201000000_platform_entitlements.sql`), editable at `/platform-admin/plans`. Prices must never be hardcoded in UI or copy.
- Public visibility: `public.venue_is_public(uuid)` and `public.public_venues`.
- Entitlements: `/owner/subscription` and `public.owner_entitlements(uuid)`.
- Product scope: `docs/PRODUCT_BRIEF.md`.
- Legal checklist: `docs/LEGAL_CHECKLIST.md`.
- Launch status: `docs/LAUNCH_CHECKLIST.md`, `docs/PROGRESS.md`, `docs/STATUS_AND_HANDOFF.md`.
- Strategy framing: `Turfly_Growth_and_Analytics_Master_Plan.md` §§1-8 and 11-13. Used for planning; it is not product truth.

> **Status-doc caution:** `docs/PROGRESS.md` and `docs/STATUS_AND_HANDOFF.md` do not fully agree on which migrations are applied. Verify migrations, review-request tables, SMS/email providers and DNS/TLS in the **target** Supabase/Vercel project before promising a feature. Do not treat any status doc as runtime truth.

> **Working-tree caution:** the “Powered by Turfly” footer, owner tools (`/tools/*`) and an analytics scaffold exist as uncommitted working-tree changes at the time of writing. Verify commit/deploy/tests before using them as proof. The powered-by `ref` parameter is not a referral programme.

---

## 1. One-page decision summary

| Decision | Launch position |
|---|---|
| **Primary customer** | Independent turf/box-cricket/football/badminton venue owner with **1-5 courts/resources**, currently using WhatsApp + notebook/Excel/phone, within roughly 1-2 hours of the founder. `[ASSUMPTION]` start with one cluster; adjust to the founder’s actual base. |
| **Core promise** | “Your turf’s own booking page and one collision-free calendar  -  flat monthly fee, **zero Turfly commission** on bookings.” |
| **Plans** | **Starter ₹999/month per venue** (up to **3 active courts**) and **Growth ₹1,299/month per venue** (up to **10 active courts**). Both include **1 active venue** and a **14-day trial**. `[FACT]` seed values; verify live DB before quoting. |
| **Trial** | Starts when the **first venue draft** is created, not at signup. Trial plan is **Starter**. `[FACT]` `start_venue_trial` uses the `starter` plan. |
| **Billing** | **Manual during beta.** No automated recurring charge, no invoices/GST documents, no card storage. Plan changes create a support request; an admin records the subscription after payment. `[FACT]` current implementation. |
| **Publication gate** | Approved **and** subscription-entitled **and** active courts within plan. Lapsed subscriptions hide public pages but do not delete bookings. `[FACT]` |
| **Hard-enforced limits today** | `max_courts` (DB trigger + publication predicate) and subscription entitlement/status. `[FACT]` |
| **Not hard-enforced today** | `max_active_venues` is stored and returned but is **not** part of `venue_is_public` in the current migrations. Feature flags (`advanced_pricing`, `expenses`, `partners`, `marketing`) are plan metadata/UI, not server-side entitlements. `[FACT]` Do not sell these as exclusive gates until enforcement ships. |
| **Offer** | Founding-10: free white-glove setup + 14-day trial + founding price lock for 12 months + direct founder support. No fake scarcity, no free-forever promise, no testimonial requirement. |
| **Not available** | Automated WhatsApp, automatic Google reviews, online payments without provider KYC, annual plans, multi-venue plan, referral programme, paid-plan removal of the Powered-by footer, guaranteed bookings/rankings. `[NOT SHIPPED]` |

> The “Powered by Turfly” footer itself exists in the working tree and is always visible; only a server-side entitlement to remove it is not shipped. Do not sell removal as a Growth feature.

---

## 2. Ideal Customer Profile (ICP)

### 2.1 Primary ICP  -  start here

| Dimension | Target | Why it matters | Disqualify / pause if |
|---|---|---|---|
| **Geography** | One cluster within ~60-90 minutes of the founder. Example for a Mumbai-belt founder: Bhiwandi-Thane-Kalyan-Navi Mumbai. `[ASSUMPTION]` Replace with the founder’s real base. | In-person setup and same-day support are the unfair advantage. | Too far for a visit; only willing to do a phone demo. |
| **Venue type** | Independent turf, box cricket, football 5v5/7v7, badminton hall, cricket nets. | Core booking calendar + court inventory fit. | Large chain with a mandated enterprise system; pure event business with no recurring slots. |
| **Size** | **1-5 courts/resources**, owner-operated or owner-manager present. | White-glove setup is feasible; price is affordable. | More than 10 active courts (no plan today); 4-10 requires a Growth conversation before publishing. |
| **Current operations** | WhatsApp + notebook/Excel/phone calls; no live availability system. | Pain is real and observable; no migration from a competitor needed. | Already happy on a system that solves conflicts and payments; wants only a marketplace listing. |
| **Pain** | Double-bookings, advance/balance confusion, no-shows, staff cash leakage, empty off-peak slots, no repeat-customer data, weak Google presence. | Each maps to a shipped feature or an honest workaround. | Wants Turfly to “bring all the bookings” with no distribution effort. |
| **Buyer** | Owner is the decision-maker and can pay; manager/champion can influence; receptionist uses it daily. | B2B local sale is relationship-led. | Only a receptionist is reachable and the owner is absent. |
| **Digital baseline** | Smartphone, WhatsApp, UPI, a Google Maps listing (claimed or not), some real photos. | Faster setup and a place to put the booking link. | No Google listing and unwilling to create/claim one; no photos and unwilling to take them. |
| **Willingness** | Accepts a 14-day trial, will share photos/rate card/hours, will put the link on Google/Instagram/WhatsApp. | Activation depends on distribution, not just software. | Wants a custom enterprise build, payment custody, or a revenue guarantee. |

### 2.2 Secondary ICP  -  later, not first

- **4-10 court operators**  -  a natural Growth fit, but only after the first 10 smaller venues prove onboarding and retention.
- **Academies and coaching centres**  -  recurring slots, parent/guardian data, different consent needs.
- **Cricket nets, pickleball/padel, indoor badminton halls**  -  same calendar mechanics; different pricing and seasonality.
- **School/college grounds and corporate sports clubs**  -  procurement is slower; not founder-led launch material.
- **Tournament organisers**  -  high-intent, but event workflows are not a shipped module.

`[ASSUMPTION]` Do not chase secondary ICP until the first 10 primary venues are live and at least 3 are paying.

### 2.3 Anti-ICP  -  say no early

- Large chains or franchises with an existing enterprise booking system.
- Venues that want Turfly to **guarantee demand**, a fixed number of bookings, or a revenue share.
- Venues that want Turfly to hold customer money, run an unapproved payment aggregation, or bypass KYC.
- Venues that want fake reviews, review gating, or “only ask happy customers”.
- Venues that want automated WhatsApp blasts without opt-in/templates.
- Venues with no reachable owner, no Google presence, and no willingness to distribute their own link.
- Anyone asking for a commission on bookings. Turfly’s model is subscription-only; do not invent a commission deal.

### 2.4 ICP scorecard  -  use it before visiting

Score each lead 0-2 per row. This is a prioritisation heuristic, **not** a credit score.

| Criterion | 0 | 1 | 2 |
|---|---|---|---|
| Owner reachable / decision-maker | No | Manager only | Owner reachable |
| Active courts | >10 or unknown | 4-10 | 1-3 |
| Google Maps listing with real photos | None | Listing, weak photos | Listing + photos |
| Current booking method | Enterprise system | Spreadsheet only | WhatsApp + notebook/phone |
| Pain acknowledged | “Everything is fine” | Mild | Specific, current pain |
| Can share photos/rate card/hours | No | Maybe | Yes |
| Can pay ₹999+/month | No | Unclear | Yes |
| Within cluster | >2 hours | 1-2 hours | <1 hour |
| No enterprise/contract lock-in | Locked | Unclear | None |
| Accepts 14-day trial + feedback | No | Maybe | Yes |

- **14-20:** visit first.
- **10-13:** nurture with WhatsApp/demo.
- **<10:** do not spend a visit unless the owner is a warm introduction.

### 2.5 Buyer map

| Role | What they care about | What to give them |
|---|---|---|
| **Owner (economic buyer)** | Money, control, fewer arguments, Google visibility | Clear price, no commission, what happens if it fails, owner dashboard |
| **Manager (champion)** | Daily operations, staff accountability | Calendar demo, manual booking, reports |
| **Receptionist/staff (user)** | Speed, less confusion | 15-minute training, one-page cheat sheet, QR at counter |
| **Accountant** | Tax/invoice treatment, records | Do not invent GST; involve the accountant early `[LEGAL]` |
| **Installer/contractor (influencer)** | Happy client, differentiation | Free client setup, co-branded one-pager, no cash commission promise |

### 2.6 Where to find them (India-first, no scraping)

- Google Maps searches by area and sport: “box cricket near <area>”, “turf near <area>”, “badminton court near <area>”.
- Instagram venue pages and local sports communities.
- Turf/grass installers, floodlight contractors, netting/fencing suppliers, scoreboard/CCTV installers, sports flooring suppliers.
- Local tournaments, academies, college sports committees, corporate leagues, RWAs/societies.
- Owner WhatsApp groups (participate helpfully; never add people without consent).

Use publicly listed **business** numbers. Do not scrape personal numbers, private groups or Google Maps at scale. See the WhatsApp/legal constraints in [GROWTH_LAUNCH.md](./GROWTH_LAUNCH.md#9-legal-whatsapp-and-google-review-constraints).

---

## 3. Positioning

### 3.1 The promise

**Primary line:**
> “Your turf’s own booking page and one collision-free calendar. Flat monthly fee. Zero Turfly commission on bookings.”

**Short line:**
> “Stop double-bookings. Own your booking link.”

**Pain-led variants:**
- “Two teams at the same slot? The database rejects the overlap  -  online, phone and walk-in bookings share one calendar.”
- “Know who booked, what they owe, and what was collected  -  without chasing a notebook.”
- “Put your booking link on Google Maps, Instagram and WhatsApp. Your customers stay yours.”

### 3.2 Proof points we can actually make

| Claim | What is true today | Where | Caveat |
|---|---|---|---|
| Own branded booking page | Public venue page on `/t/[slug]`, plus venue subdomain/custom domain when DNS/TLS is configured. | `/t/[slug]`, `/venues/[slug]` alias, `/owner/venues/[venueId]/website` | Subdomains require wildcard DNS/TLS `[EXTERNAL]`; custom domains require verification. |
| One calendar for online, phone and walk-in | Manual and online bookings use the same Postgres availability rules and exclusion constraints. | `create_manual_booking`, `create_booking_hold`, `confirm_booking_from_hold` | Walk-ins still need to be entered by staff. The product prevents conflicts; it cannot force staff to use it. |
| Server-side pricing | Price rules resolved in SQL; booking stores a price snapshot. | `resolve_booking_price`, `price_rules`, `bookings` | The price a player sees is the price at checkout; later rule edits do not change historic bookings. |
| Pay at venue | Always available. | Booking widget / `/api/bookings` | Online payment is disabled until a provider and venue KYC are active. |
| QR + WhatsApp share link | Booking link and QR generated for the venue. | `/owner/venues/[venueId]/website` | The QR targets the canonical `/t/[slug]` URL; it is not a tracked source link today. |
| Review requests | Owner-mediated `wa.me` message to a Google review link after an eligible completed booking. | `/owner/venues/[venueId]/review-requests`, `review_eligible_players` | Turfly records “link opened”, not WhatsApp delivery or a review. Migration must be applied. |
| Reports | 30-day bookings, booked value, collected, estimated occupancy, booking sources, CSV export. | `/owner/venues/[venueId]/reports` | “Collected” depends on `payment_status`; pay-at-venue is not proof of cash collection. Source data is limited (see §4.3). |
| Staff access | Invite manager/staff/bookings-only roles. | `/owner/venues/[venueId]/staff` | Full permission matrix is still pending; do not promise granular controls. |
| Public discovery | Approved, entitled venues appear on `/explore` and sport pages with metadata, JSON-LD and sitemaps. | `/explore`, `/sports/[sport]`, `/sitemaps/**` | Listing is not a demand guarantee; rankings are not guaranteed. |

### 3.3 What we must not claim

| Do not say | Say instead |
|---|---|
| “Guaranteed more bookings” | “A booking link and calendar you can put on Google, Instagram and WhatsApp. We do not manufacture demand.” |
| “Automatic WhatsApp messages” | “One tap opens a pre-filled WhatsApp message from your phone. Turfly does not send or confirm delivery.” |
| “We’ll get you Google reviews” | “After a completed booking, you can open a pre-filled Google review request. Players choose whether to review.” |
| “Zero fees” | “Zero Turfly commission on bookings. Subscription plus any payment-gateway fees and taxes apply.” |
| “Free forever” | “14-day trial. Then ₹999 or ₹1,299 per venue per month, cancel at the end of a billing period.” |
| “Multi-venue included” | “Both launch plans cover one active venue. Multi-venue is not shipped.” |
| “AI pricing / AI bookings” | “Rules-based pricing resolved on the server.” |
| “India’s #1 / first / only” | “Built for Indian turf operations.” Only use a superlative you can prove. |
| “Works with every payment method” | “Pay at venue works today. Online UPI/card unlocks only after the venue’s provider KYC is active.” |
| “Your data is exportable anytime” | “Bookings can be exported to CSV from the reports page. Full account export is not shipped.” |

### 3.4 Competitive framing (fair, no disparagement)

| Alternative | Honest frame |
|---|---|
| **WhatsApp + notebook/Excel** | “Keep WhatsApp for chat. Turfly makes the calendar the single source of truth so two teams cannot hold the same slot.” |
| **Marketplace-only listing** | “Keep the marketplace if it brings you players. Turfly gives you your own booking page and customer relationship, with no Turfly commission. The marketplace listing is additional discovery, not guaranteed demand.” |
| **Generic booking software** | “Built around courts, Indian peak-hour pricing, pay-at-venue and a public venue page  -  not a generic salon/appointment tool.” |
| **Pen and paper** | “Fewer arguments, a shareable link, and a record of who booked what.” |

Do not quote competitor commission rates or prices unless you have their current written terms. Use the owner’s actual contract for any comparison.

### 3.5 Objection handling (truthful)

| Objection | Response |
|---|---|
| “WhatsApp already works.” | “It works until two teams show up for the same slot. Turfly keeps WhatsApp for chat but makes one calendar authoritative for online, phone and walk-in bookings.” |
| “What’s the commission?” | “Zero Turfly commission. You pay a flat subscription. Payment-gateway fees and taxes, if applicable, are separate.” |
| “My customers won’t use a website.” | “They already click WhatsApp links. This opens live slots in the browser; no app or account. Walk-ins and phone bookings still go into the same calendar.” |
| “Too expensive.” | “Use your own numbers. If one avoided double-booking or unpaid slot a month is worth more than ₹999, it may pay for itself. If it doesn’t, don’t continue after the trial. I’d rather you not pay than pay and resent it.” |
| “I’m not tech-savvy.” | “I set it up. You send photos, prices and hours on WhatsApp; I do the rest. Staff training is 15 minutes. If something breaks, message me directly.” |
| “Playo/another app already gives me bookings.” | “Keep it if it brings players. Turfly is your own link and calendar; send your Google/Instagram traffic there. You can run both. I’m not asking you to delist.” |
| “Is my data safe?” | “Public pages do not expose customer phone/email. Guest lookup uses a private token. Your data is isolated from other venues and not sold. Bookings can be exported to CSV.” |
| “What if I don’t get bookings?” | “Turfly doesn’t create demand. It gives you a link, QR, review loop and calendar. I’ll help you put the link on Google, Instagram and WhatsApp. If there are no bookings in the trial, the honest answer is don’t pay yet  -  we diagnose traffic, setup or price.” |

### 3.6 Language and proof

- Mirror the owner’s language: English, Hindi, Marathi or Hinglish. Do not perform an accent or use slang you would not naturally use.
- **Proof hierarchy:** live demo on your phone → their own draft page → real screen recording → a real pilot owner reference (with written consent) → nothing.
- At launch, if you have no testimonials, say so: “I’m onboarding the first 10 venues. You’d be a founding venue. I’ll show you the product, not someone else’s numbers.”
- Never invent testimonials, logos, user counts, ratings, “as seen on” claims, or case-study results.

---

## 4. Pricing

### 4.1 Principles

1. **Flat monthly fee per venue.** No Turfly commission on booking value.
2. **Charge early.** A 14-day trial is enough to prove setup and first value; “free forever” attracts polite feedback, not truth.
3. **Two plans at launch.** Do not create an add-on maze before the first 20 venues.
4. **Prices are database data.** Edit at `/platform-admin/plans`; never hardcode a price in a page, email or script.
5. **Grandfather explicitly.** Changing a plan price does not rewrite existing `subscriptions.monthly_price_paise` snapshots. Decide who gets the old price and for how long.
6. **No hidden fees.** If a payment-gateway fee or tax applies, say so before payment.

### 4.2 Seeded plans at launch `[FACT]`

| | **Starter** | **Growth** |
|---|---|---|
| Code | `starter` | `growth` |
| Price | **₹999 / venue / month** | **₹1,299 / venue / month** |
| Active venues | 1 | 1 |
| Active courts | **3** | **10** |
| Trial | 14 days | 14 days |
| Feature metadata | basic reports; staff; QR/share; no advanced pricing/expenses/partners | advanced pricing; advanced reports; expenses; partners; QR/share/campaigns metadata |
| Intended for | 1-3 court owner-operated venue | 4-10 court venue that needs more bookable courts |
| Hard-enforced difference today | **3 vs 10 active courts** | **3 vs 10 active courts** |

**Notes**

- The `for-owners` page loads plans from `subscription_plans` at request time. If the table is empty, the page shows no plans. Verify the seed before launch.
- The “Most popular” badge on the second plan is a display choice, not measured popularity. Do not repeat it as social proof.
- Both plans are **one active venue**. There is no multi-venue plan in the seed. `[NOT SHIPPED]`
- There is no annual price field, no setup-fee field, and no add-on catalogue. `[NOT SHIPPED]`

### 4.3 What is actually enforced (read before selling)

| Rule | Where it lives | Truth today | Sales implication |
|---|---|---|---|
| Public visibility | `venue_is_public` | `status = approved` **and** subscription entitled (`trialing/active`, or `past_due/grace` within period) **and** active courts `<= max_courts`. | A venue can be approved but not public. Always check `/owner/subscription` before saying “you’re live”. |
| Court limit | `courts_enforce_plan_limit` trigger + predicate | Increasing active courts beyond plan raises `plan_court_limit_reached`; a venue above the limit is not public. | Starter 3, Growth 10. If the owner has 4+ courts, discuss Growth **before** setup. |
| Active-venue allowance | `subscription_plans.max_active_venues` | Returned by `owner_entitlements`, but **not used in `venue_is_public`** in the current migrations. | Do not sell a multi-venue allowance. Both plans are 1 active venue. Coordinate with `supabase-architect` before claiming enforcement. |
| Feature flags | `subscription_plans.features` JSON | Displayed in UI; **not** enforced by RLS/RPC for advanced pricing, expenses, partners or marketing. | Do not tell a Starter customer they “cannot” use a feature the UI allows. Either enforce it or stop selling it as exclusive. |
| Trial | `start_venue_trial` | Creates a `trialing` subscription on the **Starter** plan for `trial_days` (14). | A 4+ court venue will not be public on the trial until the plan/override changes. |
| Plan change | `owner_request_upgrade` + support | Owner requests; admin applies after payment. No self-serve checkout. | Do not promise instant upgrade. Set an expectation: “I’ll apply it after payment is confirmed.” |
| Billing | Manual beta | No recurring charge, invoice or GST document. | Do not say “auto-renews”. Say “monthly, and I’ll send a payment reminder before the next period.” |
| Lapse | `venue_is_public` / lifecycle | Public pages hide; bookings and customer access are retained. | Say “your data and bookings stay; the public page hides until the subscription is active again.” |

### 4.4 Trial mechanics

- **Starts at the first venue draft**, not at owner signup. `[FACT]` The draft-creation path calls `start_venue_trial`.
- **Trial plan is Starter** (3 courts). `[FACT]`
- **14 days** by default. `[FACT]` `trial_days = 14` in the seed. Do not promise 30 days unless an admin manually changes the period and you document it.
- **No card is collected.** Billing is manual. `[FACT]`
- **Public only after admin approval and entitlement.** A trial does not bypass review.
- **If the venue has 4-10 active courts:** the trial venue will not be public on Starter. Options:
  1. Start with 3 active courts, then upgrade to Growth before expecting public visibility.
  2. Ask an admin to set a Growth trial/active subscription after the commercial conversation.
  3. Deactivate courts until the owner is ready to pay for Growth.
  Do not silently publish a 4-court venue and let it stay hidden.
- **Trial-end sequence:** day 10 message, day 13 call, day 14 status check. No surprise hiding. Explain what happens and how to continue.

### 4.5 Price assumptions and validation

| Item | Status | What to do |
|---|---|---|
| ₹999 / ₹1,299 are the launch seed prices | `[FACT]` in the migration; `[ASSUMPTION]` that they match willingness to pay | Test with the first 10 conversations. Do not treat the number as validated. |
| Relationship to the master-plan range (₹499-₹799 Starter; ₹999-₹1,499 Growth) | `[ASSUMPTION]` | The seeded Starter price (₹999) is **above** the master-plan Starter range and at the low end of the Growth range; the seeded Growth price (₹1,299) is inside the Growth range. Treat this as a deliberate higher-Starter test, not a validated price. If the first 10 owners consistently reject ₹999, test a lower founding price **in the DB/admin UI**, not in hardcoded copy. |
| Prices exclude GST/taxes | `[VERIFY]` | Ask the accountant how to display and invoice. Until confirmed, say “taxes as applicable” rather than “inclusive” or “exclusive”. |
| Payment-gateway fees are separate | `[FACT]` model | The venue’s provider fees/chargebacks are between the venue and its provider. Do not imply Turfly absorbs them. |
| No annual plan | `[NOT SHIPPED]` | Do not offer annual prepay until invoicing, refund terms and accounting exist. |
| No setup fee at launch | `[ASSUMPTION]` business choice | Free setup is part of the founding-10 offer. Revisit after 10 venues if setup consumes too much founder time. |
| No multi-venue plan | `[NOT SHIPPED]` | Both plans are 1 active venue. Do not invent a bundle. |

**When to revisit price**

- After 10 demos: count how many cite price as the **primary** objection.
- After 5 close attempts: compare close rate at Starter vs Growth.
- After 10 paying venues: compute actual support time per venue and gross margin.
- Do not change price based on one loud objection. Do not discount without a reason and an end date.

### 4.6 Value arithmetic (illustrative, not a forecast)

Use the owner’s own rates. The table is arithmetic only.

| Plan | ₹600/hr venue | ₹1,000/hr venue | ₹1,500/hr venue |
|---|---:|---:|---:|
| Starter ₹999 | 1.67 booked hours | 1.00 booked hour | 0.67 booked hours |
| Growth ₹1,299 | 2.17 booked hours | 1.30 booked hours | 0.87 booked hours |

Read it as: “At your own hourly rate, this many booked hours equal the monthly subscription.” It does **not** say those hours will arrive.

**Marketplace comparison formula (use the owner’s actual contract):**

```
monthly commission = commission % × average booking value × bookings per month
```

Do not assert a competitor’s commission rate. Ask: “What does your current platform charge per booking? Multiply that by your monthly bookings and compare it to a flat ₹999/₹1,299.” If the owner does not know, do not invent a number.

### 4.7 The founding-10 offer

**What the owner gets**

- Free white-glove setup: venue page, rate card, hours, courts, photos, policies, QR poster and a 15-minute staff training.
- 14-day product trial (Starter limits).
- Founding price lock for 12 months at the plan they choose (₹999 or ₹1,299). This is a protection against a future price increase, not a discount promise.
- Direct founder support for the first 30 days.
- Help claiming/optimising the owner’s Google Business Profile and adding the booking link. The owner remains the profile owner.
- Honest feedback arrangement: a 15-minute weekly check-in for 4 weeks; permission to use **anonymised aggregate operational data** in internal learning. No obligation to give a positive testimonial or a Google review.

**How the price lock is honoured:** it is an operational commitment recorded in the manual ledger, not an annual contract, automated billing feature or legal price guarantee. If the plan price changes in the admin console, keep the founding venue’s existing subscription price for the agreed period and do not reprice them retroactively.

**What it is not**

- Not free forever.
- Not a guaranteed number of bookings.
- Not automatic WhatsApp or automatic Google reviews.
- Not a promise of Google ranking.
- Not a testimonial-for-discount trade. If the owner later gives a testimonial, it is voluntary, honest and approved in writing.

**Real scarcity (only if true)**: the founder can personally onboard roughly 2 venues per week `[ASSUMPTION]`. Cap the founding cohort at 10. Say “I can personally onboard two venues a week, so I’m taking ten for this launch.” Do not use a fake countdown or a “3 spots left” claim unless the CRM actually proves it.

**After the founding 10:** keep the same plans, but reduce the white-glove scope or introduce a manual setup fee (not a product feature; requires accounting/legal review) only after measuring founder time. Do not pretend the founding price/offer is still available once the cap is reached.

**Offer copy (WhatsApp / one-pager)**

> I’m onboarding the first 10 turf venues personally. I’ll set up your booking page, rate card, hours, photos, QR and staff training  -  free. You get 14 days to use it. After that it’s ₹999/month for up to 3 active courts, or ₹1,299 for up to 10. Turfly takes zero commission on bookings. No lock-in; cancel at the end of a month  -  message me and I’ll confirm in writing. I’m not promising bookings  -  I’m giving you your own link and showing you where to put it. If it doesn’t earn its keep, don’t continue.

### 4.8 Upgrade and limit messaging

**Rules**

1. Explain the entitlement in plain language: what the plan includes, what the venue currently has, and what happens next.
2. Show the consequence before it happens. Never let a venue discover a hidden public page by accident.
3. Never delete bookings or customer access because of a plan limit.
4. Do not use fake urgency, fake “last chance” messages, or a countdown that is not real.
5. Do not sell an unenforced feature as an exclusive.

**Copy examples**

- **Trial ending (day 10):**
  > “Your 14-day trial ends on {date}. After that, your public page hides until the subscription is active. Your bookings and customer data stay. Starter is ₹999/month for up to 3 active courts; Growth is ₹1,299 for up to 10. Do you want me to send the payment details?”
- **Court limit:**
  > “Starter supports 3 active courts. You have 4. The venue can be approved, but it won’t be public until you move to Growth (10 courts) or deactivate one court. I don’t want you to pay for something that stays hidden  -  which option do you want?”
- **Approved but not public:**
  > “Your venue is approved. It is not public yet because {the subscription is not active / 4 active courts exceed Starter’s 3}. Existing bookings are safe. Here is exactly what needs to change.”
- **Online payment unavailable:**
  > “Online payment isn’t enabled for your venue yet. Players can pay at the venue. We won’t mark a payment as paid until the provider confirms it.”
- **WhatsApp review request:**
  > “This opens a pre-filled WhatsApp message from your phone. Turfly records that the link was opened. It cannot confirm delivery or that a review was posted.”
- **Multi-venue enquiry:**
  > “Both launch plans cover one active venue. Multi-venue is not available yet. I don’t want to sell you something that isn’t enforced.”

**What to say vs not say**

| Say | Do not say |
|---|---|
| “Your venue is approved but not public because your active courts exceed the plan.” | “You’re live!” before checking `venue_is_public`. |
| “Starter includes 3 active courts; Growth includes 10.” | “Unlimited courts.” |
| “The trial is 14 days on Starter.” | “One month free.” |
| “Billing is manual during beta; I’ll send a payment reminder.” | “It auto-renews.” |
| “Both plans cover one active venue.” | “Add unlimited venues.” |
| “Advanced reports/expenses/partners are listed in Growth, but only the court limit is hard-enforced today.” (internal guidance) | Telling a Starter customer they “cannot” use a feature the UI allows. |

**Current owner-facing copy to clarify**

- `/for-owners` says “Free to start · Public only after review · No lock-in.” In sales, “free to start” means the **14-day trial**, not free forever. “No lock-in” means monthly, support-mediated cancellation  -  not an automated billing portal.
- `/for-owners` says approved venues can be discovered by local players. The marketplace listing is real; a specific number of bookings or a ranking is not guaranteed.
- The “Most popular” badge on the second plan is a display choice, not measured popularity. Do not repeat it as social proof.
- `/owner/subscription` says billing is manual during beta. Use that language; do not imply auto-renewal or GST invoices.
- The powered-by footer is always visible in the working tree; do not promise removal on Growth until a server-side entitlement exists.

### 4.9 Billing and collection (manual beta)

**Process**

1. Quote the plan and confirm the venue’s active court count.
2. Send a payment link/UPI request through the founder’s business account. `[EXTERNAL]` provider choice.
3. Verify the bank/UPI reference. Do not mark paid from a screenshot alone.
4. Record the subscription in the admin console (`/platform-admin/subscriptions` / `admin_set_subscription`) after payment.
5. Send a written receipt (manual; no GST invoice until configured). `[LEGAL]`
6. Log the payment in the manual ledger with venue, plan, period, amount, reference, tax treatment and notes.
7. Set the next reminder at 7/3/0 days before the period ends. Respect the grace rules in platform settings.

**Do not**

- Store card/UPI credentials.
- Act as an unapproved payment aggregator.
- Claim a payment is captured because a redirect succeeded.
- Promise auto-renewal, GST invoices, or credit notes until those exist.
- Delete data on non-payment. Public pages hide; bookings stay.

**Cancellation is support-mediated during beta.** There is no self-serve billing portal. If an owner cancels, confirm in writing, stop the next period, keep the data, and explain that the public page hides when the subscription lapses.

**Refunds/cancellation** `[LEGAL]`

- There is no automated subscription refund flow. Do not promise one.
- Proposed operating default (needs legal/accountant review): cancel at the end of the current paid period; no partial refund for a period already used; statutory rights preserved.
- If the venue paid but cannot be published because of a court-limit mismatch, fix the plan or refund the unused period. Do not keep money for a venue you knew could not go live.

### 4.10 Revenue arithmetic (not a forecast)

| Paying venues | @ ₹999 | @ ₹1,299 | Blended @ ₹1,100 |
|---:|---:|---:|---:|
| 10 | ₹9,990 | ₹12,990 | ₹11,000 |
| 25 | ₹24,975 | ₹32,475 | ₹27,500 |
| 50 | ₹49,950 | ₹64,950 | ₹55,000 |
| 100 | ₹99,900 | ₹129,900 | ₹110,000 |

**Gross MRR, before** taxes, gateway fees, refunds, infrastructure, SMS/email, support time, travel, legal/accounting and bad debt. The “Blended @ ₹1,100” column is an illustrative mix `[ASSUMPTION]`, not a measured ARPA. Do not present this table as a forecast.

**Costs to fill from actuals**

- Hosting/DB/storage.
- SMS OTP and email.
- Payment-gateway fees (if online payments).
- Founder support time per venue per month.
- Travel for visits.
- Legal/accounting.
- Tools/CRM.

**Formulas**

```
gross margin = (subscription revenue − direct variable costs) / subscription revenue
time payback (months) = (founder hours to acquire + onboard a venue × founder hourly cost) ÷ monthly gross profit per venue
```

Do not invent a founder hourly cost or a gross-margin percentage in customer-facing material. Use real books.

### 4.11 Packaging experiments for the first 90 days

| Experiment | Hypothesis | How to test | Decision rule |
|---|---|---|---|
| Starter at ₹999 vs a lower founding price | Price is the primary blocker for 1-2 court venues | Offer the same package to 10 similar leads; track primary objection | If >50% cite price as primary and close rate is low, test a lower price in the DB for a limited cohort. Do not change list price mid-cohort without grandfathering. |
| Growth for 4+ courts | Owners with 4 courts will pay ₹300 more rather than deactivate a court | Count 4+ court leads and their choice | If most choose to deactivate instead of Growth, revisit the court bands. |
| Free setup vs setup fee | Free setup buys trust but consumes founder time | Track setup hours per venue | After 10 venues, if setup >4 hours/venue, consider a setup fee for non-founding venues. |
| Annual prepay | Cash flow improves | Only if invoicing/refund terms exist | Do not test until operations can support it. `[NOT SHIPPED]` |
| Referral credit | Owners can introduce peers | Only after a tracked programme exists | Do not promise credits manually without written terms and a ledger. |

Small samples: do not overfit. Record the number of conversations and the exact objection, not just “price.”

### 4.12 Price-change governance

- Edit plans at `/platform-admin/plans`. Changes are audited.
- Existing subscriptions keep their `monthly_price_paise` snapshot; a plan edit does not automatically reprice them.
- Decide grandfathering before the change. Write it down: cohort, old price, end date.
- Communicate at least 30 days before a price increase for existing owners. No retroactive charges.
- Do not edit migrations to change a live price. Use the admin UI; coordinate schema changes with `supabase-architect`.

### 4.13 Approvals and open questions

| Item | Why it matters | Owner/status |
|---|---|---|
| GST/tax treatment, invoice format, refund terms | Cannot promise invoices or tax-inclusive pricing without advice | `[LEGAL]` accountant + counsel |
| Platform terms, privacy notice, refund/cancellation policy, grievance officer | Required before taking real payments/bookings | `[LEGAL]` + `[NOT SHIPPED]` platform pages |
| Payment provider / merchant KYC | Online payments stay disabled until active | `[EXTERNAL]` Razorpay/KYC |
| SMS OTP provider | Owner cannot submit without verified mobile | `[EXTERNAL]` Supabase Auth SMS |
| SMTP/email provider | Verification/reset/staff invites | `[EXTERNAL]` SMTP/Resend |
| Wildcard DNS/TLS | Venue subdomains | `[EXTERNAL]` DNS/Vercel |
| WhatsApp Business provider/templates | Only if automation is pursued; not needed for `wa.me` review links | `[EXTERNAL]` Meta/provider |
| Google Business Profile verification | Owner-owned; needed for booking link/reviews | `[EXTERNAL]` owner |
| Trademark search for “Turfly” | Brand risk | `[LEGAL]` |
| Data-processing agreements (Supabase, Vercel, email/SMS/payment) | DPDP readiness | `[LEGAL]` |

### 4.14 Do-not-do list

- No commission on bookings, no revenue share from player payments, no payment custody.
- No fake testimonials, logos, ratings, user counts or case-study numbers.
- No fake scarcity or “limited time” countdown.
- No “guaranteed bookings”, “guaranteed Google reviews”, or “guaranteed ranking”.
- No hidden fees, surprise auto-renewal, or data deletion on non-payment.
- No selling unenforced features as exclusive.
- No annual lock-in without written terms and refund/cancellation review.
- No promising 30-day trials, multi-venue, or automated WhatsApp.
- No discount in exchange for a positive Google review.
- No competitor price/commission claims without their current written terms.

---

## 5. Assumptions register (validate these)

| ID | Assumption | How to validate | Revisit |
|---|---|---|---|
| A1 | The founder’s base cluster is within 1-2 hours of 100+ relevant venues. | Build the lead list; count ICP score ≥14 within the radius. | Before week 1 visits |
| A2 | 1-3 court owners will pay ₹999/month after a 14-day trial. | First 10 close attempts; record objections. | After 10 demos |
| A3 | 4+ court owners will choose Growth rather than deactivate courts. | Track the 4-10 court cohort. | After 5 such conversations |
| A4 | Free white-glove setup is sustainable at ~2 venues/week. | Time each onboarding; track hours. | After 10 venues |
| A5 | Owners will distribute their own link (Google/Instagram/WhatsApp). | Check share-link placement at day 7. | Weekly |
| A6 | The first 10 venues can produce at least one real booking within 7 days of going public. | Activation board. | Weekly |
| A7 | Manual billing is acceptable for the first 25 venues. | Owner feedback; failed renewals. | At 25 paying |
| A8 | No annual/multi-venue demand is strong enough to justify building it before 50 venues. | Log requests; count. | At 50 venues |
| A9 | The local competition is WhatsApp/notebook, not a dominant incumbent. | Ask every lead what they use; do not assume. | First 20 leads |
| A10 | Owners will accept a public venue page on a Turfly subdomain/canonical URL. | Ask during demo; track objections. | First 10 |

---

## 6. Related documents

- [GROWTH_LAUNCH.md](./GROWTH_LAUNCH.md)  -  90-day calendar, sales script, onboarding, activation, retention, SEO, analytics, legal constraints, founder dashboard.
- [PRODUCT_BRIEF.md](./PRODUCT_BRIEF.md)  -  product scope and principles.
- [LEGAL_CHECKLIST.md](./LEGAL_CHECKLIST.md)  -  India legal checklist.
- [LAUNCH_CHECKLIST.md](./LAUNCH_CHECKLIST.md)  -  credentials and go-live gates.
- [ARCHITECTURE_CONTRACTS.md](./ARCHITECTURE_CONTRACTS.md)  -  publication/entitlement and route contracts.
- [PROGRESS.md](./PROGRESS.md) / [STATUS_AND_HANDOFF.md](./STATUS_AND_HANDOFF.md)  -  verify current implementation status before promising a feature.

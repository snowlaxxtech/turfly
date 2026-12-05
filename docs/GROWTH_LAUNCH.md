# Growth launch playbook  -  first 90 days (India)

**Status:** living launch document · last updated 2026-11-01
**Owner:** growth/product (Turfly) · **Companion:** [PRICING_AND_ICP.md](./PRICING_AND_ICP.md)
**Scope:** how to get the first 10-20 Indian turf venues live, activated and paying  -  without fabricated proof, fake metrics, or promises the product cannot keep.

**This is not legal advice.** Legal, tax and platform-policy items are marked `[LEGAL]` and need qualified review.

---

## 0. Operating truth

### 0.1 Principles

1. **Sell what is shipped.** If a feature is not wired to Postgres and verified, say “not yet” or leave it out.
2. **Distribution beats features.** A working calendar in 10 venues beats another module in 3.
3. **Founder-led sales first.** Owners buy from a person they can meet, call and trust. The first 10 are set up by hand.
4. **Charge early, honestly.** The trial is 14 days; billing is manual during beta. Do not hide either fact.
5. **Prove value in rupees, not adjectives.** “No double-booking”, “know what was collected”, “one link for Google/Instagram/WhatsApp”  -  not “AI”, “SaaS” or “growth hacking”.
6. **Build loops only when they exist.** Review requests via `wa.me` exist in code. A “Powered by Turfly” footer is present in the working tree and rendered on the venue page; referral credits, automated WhatsApp and verified analytics events do not exist.
7. **Measure what Postgres can prove.** An analytics scaffold exists in the working tree, but it is not fully wired or verified and defaults to a no-op provider. Use DB counts and a CRM; label everything else “not measured”.
8. **Never fake it.** No invented testimonials, logos, user counts, ratings, case studies or “India’s #1” claims. Owners talk to each other.
9. **One cluster, three channels.** Do not spread across five cities or six channels before the first 10 venues work.
10. **Kill channels on evidence.** A channel with 20 hours invested and zero qualified conversations in 4 weeks gets paused.

### 0.1.1 The one-page version

1. **Clear the launch gates** in §0.3 before promising a go-live date.
2. **Build a 100-venue lead list** in one cluster; visit 5-10 per week.
3. **Onboard the first 10 personally**; check active courts against the plan before publishing.
4. **Make the owner distribute the link**: Google Business Profile, Instagram bio, WhatsApp Status, QR at the counter.
5. **Measure the DB and CRM every Monday**: drafts, public venues, first bookings, paying venues. Do not fake the missing numbers.

### 0.2 Product truth map  -  what is actually live

| Surface | Route / location | What it does | Status |
|---|---|---|---|
| Marketplace home | `/` | Featured public venues, sports, FAQ, owner CTA | Live |
| Explore | `/explore` | List/map search, filters, verified public venues | Live |
| Turfs alias | `/turfs` | Alias of explore | Live |
| Sports guide | `/sports`, `/sports/[sport]` | Sport pages with public venues | Live |
| Owner landing / plans | `/for-owners` | Owner pitch; plans loaded from `subscription_plans` | Live |
| How it works | `/how-it-works` | Player booking journey | Live |
| Owner signup/login | `/owner/register` (`/owner/signup`), `/owner/login` | Supabase auth; email verification | Live; SMTP required `[EXTERNAL]` |
| Owner onboarding | `/owner/onboarding` | Eight-step wizard; draft autosave; trial starts at venue draft | Live; phone OTP required `[EXTERNAL]` |
| Owner console | `/owner/dashboard`, `/owner/venues/**`, `/owner/subscription` | Calendar, bookings, customers, pricing, promotions, reports, expenses, staff, website, photos, reviews, review requests, payments, settings | Live; some modules need migrations/providers |
| Venue site | `/t/[slug]`, `/venues/[slug]` alias, `<slug>.<ROOT_DOMAIN>`, verified custom domain | Public venue page, live availability, booking, policies | Live; wildcard DNS/TLS required `[EXTERNAL]` |
| Venue policies | `/t/[slug]/policies` | Cancellation/refund/rain/payment policies | Live |
| Booking widget | Venue page `#book` | 10-minute holds, server-side price, pay-at-venue, online gated | Live |
| Manual booking | `/owner/venues/[id]/calendar` | Walk-in/phone booking with conflict prevention | Live |
| Reports | `/owner/venues/[id]/reports` | 30-day bookings, booked/collected value, occupancy, sources, CSV | Live; source caveat below |
| Review requests | `/owner/venues/[id]/review-requests` | Eligible completed bookings, `wa.me` Google review link, QR | Code exists; migration must be applied `[VERIFY]` |
| Booking link / QR | `/owner/venues/[id]/website` | `/t/slug` link, WhatsApp share text, QR PNG | Live |
| Powered-by footer | Venue page `/t/[slug]` | “Powered by Turfly” attribution link with `ref`/UTM parameters | Working tree; rendered on the venue page (public and member preview); always visible; removal entitlement not shipped; verify commit/deploy |
| Owner tools | `/tools/turf-pricing-calculator`, `/tools/review-qr` | Owner-entered pricing arithmetic; browser-only Google review QR generator | Working tree; indexable metadata; not in the main sitemap or main navigation yet; no scan/tracking |
| Booking share helpers | `web/src/components/growth/share.ts` | Assembles a `wa.me` share message with venue link + opaque booking code | Working tree; intentionally **not wired** into `BookingWidget` |
| Staff invites | `/owner/venues/[id]/staff` | Manager/staff/bookings-only invites; copy-link fallback | Live; full permission matrix pending |
| Platform admin | `/platform-admin/**` | Approvals, venues, owners, plans, subscriptions, payments, refunds, reviews, support, audit | Live |
| SEO endpoints | `/sitemap.xml`, `/sitemaps/main.xml`, `/sitemaps/venues/[page].xml`, `/robots.txt`, `/llms.txt`, `/llms-full.txt` | Host-aware sitemaps/robots, per-venue sitemap, LLM index | Live |
| Public API v1 | `/api/v1/**` | Venues, availability, holds, bookings, owner bookings, webhooks | Live |
| Customer account | `/account/**`, `/booking/lookup` | Bookings, reviews, saved venues, notifications, support, guest pass lookup | Live |
| WhatsApp automation |  -  | Automated sends/templates/delivery | `[NOT SHIPPED]` |
| Referral programme |  -  | Links, attribution, credits | `[NOT SHIPPED]` |
| Analytics/event pipeline | `web/src/lib/analytics`, `/api/events` | Event allowlist, no-op/PostHog provider adapter, UTM/referrer helper, web-vitals helper | Working tree; default no-op; not imported into the root layout; no verified event data |
| Automated subscription billing |  -  | Recurring charge, invoice, GST document | `[NOT SHIPPED]` |
| Annual / multi-venue plans |  -  | Annual price, multi-venue bundle | `[NOT SHIPPED]` |
| City/guide/comparison pages |  -  | `/pricing`, `/features/*`, `/guides/*`, city pages | `[NOT SHIPPED]` |

> **Working-tree caution:** the powered-by footer, owner tools and analytics scaffold exist as uncommitted working-tree changes at the time of writing. Verify `git status`, commit/deploy, and run the relevant tests before using them as proof in a sales conversation. Do not call the powered-by `ref` parameter a referral programme; no referral credit/attribution flow exists.

> **Status-doc caution:** `docs/PROGRESS.md` and `docs/STATUS_AND_HANDOFF.md` disagree about which migrations are applied. Verify in the target project. `docs/PROGRESS.md` says the review-request/notification/security migrations are pending; `docs/STATUS_AND_HANDOFF.md` says migrations 1-8 were applied. Do not demo review requests or email notifications until you have checked the actual environment.

**Strategy framing:** `Turfly_Growth_and_Analytics_Master_Plan.md` §§1-8 and 11-13. Used for planning; product claims below are grounded in the repo, not in the plan’s aspirational features.

### 0.3 Launch gates  -  clear these before promising go-live

| Gate | Why | How to verify | If missing |
|---|---|---|---|
| **SMS OTP provider** | Owner cannot submit a venue without a verified mobile. | Create a test owner; use `/owner/verify-mobile`; confirm a real code arrives. | Stop onboarding. Do not ask the owner to retry endlessly. `[EXTERNAL]` |
| **SMTP/email** | Signup verification, password reset, staff invites. | Test signup verification and reset email. | Use copy-link fallback for staff; do not promise email delivery. `[EXTERNAL]` |
| **Migrations applied** | Review requests, notifications, security/trial fixes. | Check `/owner/venues/[id]/review-requests` for the “module not applied” warning; check notifications. | Hide the feature from the demo; do not fake data. |
| **Wildcard DNS/TLS** | Venue subdomains. | Open `https://<test-slug>.<ROOT_DOMAIN>`; certificate valid. | Use `/t/<slug>` only; do not promise a subdomain. `[EXTERNAL]` |
| **Storage bucket** | Venue photos. | Upload a cover image in onboarding. | Fix `venue-images` bucket/policy before visits. |
| **Platform admin access** | Venue approval is manual. | Can approve a test venue in `/platform-admin/approvals`. | Do not promise a go-live date. |
| **Legal pages** | Terms/privacy/refund/grievance before real payments/bookings; owner signup already requires accepting terms/privacy. | Platform pages published and linked. | Do not take paid bookings; get counsel review. `[LEGAL]` `[NOT SHIPPED]` |
| **Payment mode** | Online payments must stay off until KYC. | `PAYMENT_MODE=unconfigured`; only pay-at-venue offered. | Keep online disabled; say so. `[EXTERNAL]` |
| **Scheduled jobs** | Holds expire; subscription lifecycle runs. | `expire_stale_holds()` every minute; `run_subscription_lifecycle()` daily. | Holds can block slots; subscription states go stale. |
| **Plans seeded** | `/for-owners` shows plans from DB. | Check Starter ₹999 / Growth ₹1,299 in `/platform-admin/plans`. | Seed/verify before sending a quote. |
| **Backups/PITR** | Data loss is existential. | Backup enabled; restore drill documented. | Do not onboard real bookings until done. |
| **GSC Domain property** | Search visibility and per-venue sitemaps. | DNS TXT verified. | Start it now; it compounds slowly. `[EXTERNAL]` |
| **CRM sheet** | Leads/pipeline/payments. | Fields defined; owner assigned. | Do not rely on memory/WhatsApp. |
| **Demo asset** | Show the product without inventing a customer. | A clearly labelled sample venue (not public) or a real pilot with written permission. | Do not use a real venue’s name/photos without permission. |

### 0.4 Measurement truth

A **working-tree analytics scaffold exists**: an event allowlist (`web/src/lib/analytics/events.ts`), a no-op/PostHog provider adapter, a UTM/referrer cookie helper, a web-vitals helper, and `/api/events`. But it is **not fully wired or verified**:

- The attribution-capture and web-vitals reporter components exist but are not imported into the root layout.
- The analytics provider defaults to a **no-op** unless `ANALYTICS_PROVIDER=posthog` and server credentials exist.
- No event emission from owner onboarding, venue publication, bookings or review requests was found in the reviewed code.
- The owner tools (`/tools/*`) exist in the working tree but are not in the main sitemap and do not track scans.
- `booking_source` exists, but public online bookings are currently written as `marketplace` in `/api/bookings`; manual bookings use `manual_phone`, `manual_walk_in` or `whatsapp`; API v1 uses `api_v1`. There is no per-venue-site/QR/Google Maps/Instagram source value yet. `[FACT]`
- Therefore: use **DB counts + CRM** as the launch source of truth. Report **online (non-manual) vs manual** if useful, but **do not claim page-view, QR-scan, WhatsApp-delivery or channel attribution** until the pipeline is wired and verified.

This is not a reason to avoid measurement. It is a reason to use a clean CRM + SQL for the launch, and to finish the minimum event set before making channel ROI claims.

---

## 1. Activation funnel and definitions

### 1.1 The funnel

| Stage | Definition | Source today | Notes |
|---|---|---|---|
| **Lead** | A venue in the CRM with source, area, contact and next step. | CRM sheet | No source = no channel learning. |
| **Contacted** | One personalised WhatsApp/call/visit. | CRM | Not a bulk blast. |
| **Replied** | Any human response. | CRM | “Seen” is not a reply. |
| **Demo** | Live or screen-share demo of the owner console + venue page. | CRM | Demo the product, not a slideshow. |
| **Pilot** | Owner account created **and first venue draft created**. Trial starts here. | `venues.created_at` / `subscriptions` | This is the first real product signal. |
| **Submitted** | Venue submitted for review. | `audit_logs` action `submit_venue_for_review` | Requires verified mobile. |
| **Approved** | Admin approves the venue. | `audit_logs` action `admin_set_venue_status` with `approved`; `venues.published_at` | `published_at` is set on first approval. |
| **Public** | Venue passes `venue_is_public` and appears in `public_venues`. | `public_venues` view | Approved + entitled + active courts within plan. |
| **First booking** | First non-cancelled booking (any source). | `bookings.created_at` | Could be manual or online. |
| **Activated (strict)** | First **online/non-manual** booking within 7 days of first going public. | `bookings` + `public_venues` | Master-plan definition. |
| **Activated (operational)** | First booking of **any source** within 7 days of first going public. | `bookings` + `public_venues` | Useful at launch when staff enter walk-ins. |
| **Paying** | Subscription `active` **and** a subscription payment recorded in the manual ledger for the current period. | Manual ledger + `subscriptions` | A `subscriptions` row alone cannot prove cash; comps exist. |
| **Retained** | Public venue with at least 1 booking in the last 7 days. | `bookings` + `public_venues` | “Live but idle” is a churn signal. |

### 1.2 Rates to watch

| Rate | Formula | Why it matters |
|---|---|---|
| Visit → pilot | Pilots ÷ visits | Is the pitch/setup offer working? |
| Pilot → submitted | Submitted ÷ pilots | Is onboarding blocked (OTP, photos, prices, time)? |
| Submitted → approved | Approved ÷ submitted | Is review quality/completeness the bottleneck? |
| Approved → public | Public ÷ approved | Is entitlement/court limit hiding venues? |
| Public → activated | Activated ÷ public | Is distribution working? |
| Activated → paying | Paying ÷ activated | Is value/price working? |
| Trial → paid | Paid ÷ trials | Commercial conversion. |
| Weekly active | Active venues ÷ public venues | Retention quality. |

### 1.3 Planning funnel (assumption, not a promise)

`100 venues contacted → 40 replies → 20 demos → 10 pilots → 4-5 paying` `[ASSUMPTION]`

This is a planning guess from the master plan, not a benchmark. Replace it with your real numbers after 20 contacts. Small samples are noisy; do not present a 5-lead conversion rate as a law.

### 1.4 90-day planning targets

| By week | Live/public venues `[TARGET]` | Active (≥1 booking/7d) `[TARGET]` | Paying `[TARGET]` |
|---|---:|---:|---:|
| Week 4 | 3 | 1-2 | 0 |
| Week 8 | 10 | 5 | 3 |
| Week 12 | 20 | 10 | 10 |

These are targets, not forecasts. If they are missed, diagnose the funnel stage; do not inflate numbers or count trials as paid.

### 1.5 What we will not measure until it is instrumented

- Page views, unique visitors, CTA clicks, scroll depth.
- QR scans.
- WhatsApp delivery/read/reply.
- Google reviews actually posted.
- Booking attribution by Google Maps / Instagram / WhatsApp / QR.
- “Time saved” or “revenue increased” without a controlled before/after and owner verification.

Do not put invented numbers in a deck, case study or sales message to fill these gaps.

---

## 2. 90-day channel calendar

### 2.1 Channel scorecard

| Channel | Cash cost | Time cost | Speed | Scale | Launch priority |
|---|---|---|---|---|---|
| On-ground visits to turfs | Travel only | High | Days | Medium | **P0** |
| Turf installers/contractors/suppliers | ₹0 | Medium | Fast | High | **P0** |
| WhatsApp 1:1 outreach | ₹0 | Medium | Fast | Medium | **P0** |
| Owner introductions (manual, not a programme) | ₹0 | Low | Medium | Medium | P1 |
| Local SEO / Google ecosystem | ₹0 | Medium | Slow (months) | Very high | P1 |
| Short video (Reels/Shorts) | ₹0 | Medium-high | Slow | High | P1 |
| Sports communities/tournaments | ₹0 | Medium | Medium | High | P1 |
| Free tools/calculators | Build time | High | Slow | High | P2  -  tools exist in the working tree; do not prioritise them before 10 venues, and they are not in the main sitemap yet |
| Paid ambassadors/commission | Pay-on-success | Medium | Medium | High | **Defer**  -  legal/tax complexity; no commission promises at launch |

**Rule:** run at most **3 channels** at once. Start with visits + contractor partners + WhatsApp 1:1. Build SEO in the background; do not let it displace visits.

**Kill rule:** ≥20 hours invested in a channel and zero qualified conversations in 4 weeks → pause and document why.

### 2.2 Week-by-week calendar

| Weeks | Goal | Channels | Actions | Output / metric | Gate |
|---|---|---|---|---|---|
| **0-2** | Sales-ready and launch-gated | Setup | Build 100-lead list; cluster by route; ICP score; create demo asset (clearly labelled sample or real pilot with permission); one-page offer; 60-sec phone demo; WhatsApp Business profile; CRM; GSC Domain property; baseline SEO; check launch gates in §0.3. | 100 leads; 20 priority visits; demo ready; gates checked | Do not start visits until SMS OTP + onboarding can complete. If a gate is missing, fix it first. |
| **3-4** | First pilots | Visits + WhatsApp + partners | 8-10 visits/week; 5 contractor/supplier conversations; 3 pilots; set up personally; daily WhatsApp Status; record every objection. | 3 pilots; 2-3 submitted; first approval | If OTP/approval is blocked, pause visits and fix; don’t collect drafts you cannot publish. |
| **5-6** | Make them succeed | Visits + activation | 6-8 live; help owners put link on Google/Instagram/WhatsApp; print QR; first booking; fix top 5 onboarding issues; ask 2-3 pilots to pay. | 6-8 live; 3-5 active; 1-3 paying; first real reference (with consent) | Do not write a case study until a real booking and written permission exist. |
| **7-8** | Loops and proof | Visits + review loop + SEO | Review requests (if module live); QR posters; owner intros (manual); improve `/for-owners` FAQ; submit sitemaps; 2 short videos/week; 3 community contributions. | 10 live; 5 active; 3 paying; review-link opens logged | If review module is not applied, skip it; do not claim it works. |
| **9-10** | Second cluster / partners | Visits + partners | Pick a second area; 2-day visit blitz; 1-2 contractor partners; pitch founder story to 5 local outlets/creators; continue follow-ups. | 10-15 new qualified conversations; 2 partners; 5 new pilots | Do not add a third channel until the first three produce a paying venue. |
| **11-12** | Systemise | All P0 | Weekly dashboard; churn interviews; price feedback; annual/multi-venue demand log; plan next 90 days; refresh lead list; document what worked. | 20 live; 10 active; 10 paying `[TARGET]`; channel ROI notes | If <15 paying after consistent effort, diagnose before building more features. |

### 2.3 Weekly founder rhythm

| Day | Block | Work |
|---|---|---|
| Monday | 1 hour | Update dashboard; inspect funnel; pick 3 priorities; kill/continue channels; update decision log. |
| Tuesday | 4-5 hours | Field visits (clustered by area). |
| Wednesday | 3 hours | Content batch + contractor/partner outreach + follow-ups. |
| Thursday | 4-5 hours | Field visits or second cluster. |
| Friday | 3 hours | Customer calls, fixes, onboarding, review requests, first-booking pushes. |
| Daily | 45 minutes | WhatsApp follow-ups, Status, CRM updates, support. |
| Weekend | Build/rest | Only high-leverage fixes; protect against burnout. |

### 2.4 India-first operating notes

- Visit **10 am-1 pm** or **3-5 pm**; avoid **6-10 pm** peak slots. `[ASSUMPTION]` adjust to local patterns.
- Mirror the owner’s language (English/Hindi/Marathi/Hinglish). Do not use a script that sounds like a call centre.
- In monsoon, lead with rain policy, cancellation clarity and no-show pain. `[ASSUMPTION]` test; do not state as a universal fact.
- Avoid major festival weeks for cold visits; use them for content/follow-ups. Check the local calendar.
- Google Maps is the discovery surface owners already understand. Show the booking-link field on their profile.
- UPI is the default payment mental model; subscription collection is manual. Do not imply auto-debit.
- Cluster visits by route; a 20-minute demo is not worth a 90-minute drive for one venue.
- Do not buy contact lists, scrape personal numbers, or bulk-send WhatsApp. See §9.

---

## 3. First-10-venue sales system

### 3.1 Lead list

One row per venue. Minimum fields:

`venue_name · area · city · sport(s) · courts (estimated) · public phone · owner name (if known) · Google Maps URL · rating/review count · Instagram · current booking method · pain noted · source · ICP score · next step + date · objection · outcome · consent notes`

**Sources:** Google Maps manual search, Instagram, local tournaments, contractor/installer introductions, owner referrals (manual), sports communities. Public business numbers only.

### 3.2 Pre-visit checklist (2 minutes per lead)

- [ ] Look up Google Maps: rating, review count, photos, hours, phone.
- [ ] Note one specific, true observation ("You have 4.6 stars with 312 reviews" only if true).
- [ ] Estimate court count from photos; flag 4+ courts for a Growth conversation.
- [ ] Check Instagram/WhatsApp link; note if they already promote a booking link.
- [ ] Confirm the owner/manager is likely present at the visit time.
- [ ] Charge phone; have the demo loaded offline; carry the one-page offer and QR.
- [ ] Check the launch gates: can you actually onboard them today?

### 3.3 The 15-minute visit script

Adapt names/area. Keep it conversational. Do not read it robotically.

**0-2 min  -  permission and context**

> “Hi, I’m {name}. I’m local  -  I work on Turfly, a booking tool for turf owners. I’m not here to sell you a listing. I’m trying to understand how you take bookings today. Do you have five minutes, or should I come back when the owner is free?”

If they are busy: “No problem. When is a better time  -  tomorrow morning or Thursday afternoon?” Leave the one-pager only if they ask.

**2-5 min  -  discovery (listen, do not pitch)**

1. “How do bookings come in today  -  WhatsApp, phone, walk-ins, a notebook?”
2. “What goes wrong most often  -  double-bookings, advance/balance confusion, no-shows, staff cash, empty slots?”
3. “Where do players find you  -  Google Maps, Instagram, word of mouth?”
4. “If you could fix one thing this month, what would it be?”

Write the answer down. Repeat it back: “So the main pain is {pain}, not {assumption}.”

**5-11 min  -  demo on your phone**

Show only what is relevant to the pain they named.

1. **Calendar:** “This is your calendar. I’ll add a walk-in for 7 pm. Now try to book the same court at 7 pm from the player side  -  the database rejects the overlap. It’s not a warning; it’s a constraint.”
2. **Manual booking:** “Phone and walk-in bookings go into the same calendar. Staff cannot accidentally double-sell a slot.”
3. **Their venue page:** “This is what players see: photos, courts, hours, prices, policies. Prices are computed by your rules, not by the browser.”
4. **Share link/QR:** “This is your link and QR. Put it on Google Maps, Instagram bio, WhatsApp Status and the counter.”
5. **Review request (only if the module is live):** “After a completed booking, you can open a pre-filled WhatsApp message with your Google review link. Turfly records that the link was opened; it cannot confirm delivery or that a review was posted.”
6. **Reports:** “After real bookings, this shows bookings, booked value, collected, occupancy and sources. Source tracking is limited today  -  I’ll tell you what it can and cannot tell you.”

If a feature is not live, say “not yet” and move on. Do not show a broken page.

**11-13 min  -  the offer**

> “I’m onboarding the first 10 venues personally. I’ll set up your page, rate card, hours, photos, QR and staff training  -  free. You get 14 days to use it. After that it’s ₹999/month for up to 3 active courts, or ₹1,299 for up to 10. Turfly takes zero commission on bookings. No lock-in; cancel at the end of a month  -  message me and I’ll confirm in writing. I’m not promising you bookings  -  I’m giving you your own link and showing you where to put it. If it doesn’t earn its keep, don’t continue.”

**13-15 min  -  close and next step**

> “To go live, I need four things from you on WhatsApp: photos, your rate card, your opening hours, and your Google Maps link. If you have a Google review link, send that too. I can have the page ready for review within 24 hours. Can I set that up today?”

If yes: send the WhatsApp recap before you leave the venue. If no: set a specific follow-up date and ask what would need to be true.

### 3.4 Objection handling

| Objection | Honest response |
|---|---|
| “WhatsApp already works.” | “It works until two teams show up for the same slot. Keep WhatsApp for chat; Turfly makes one calendar authoritative for online, phone and walk-in bookings.” |
| “What’s the commission?” | “Zero Turfly commission. Flat subscription. Payment-gateway fees and taxes, if applicable, are separate.” |
| “My customers won’t use a website.” | “They already click WhatsApp links. This opens live slots in the browser; no app or account. Phone/walk-in bookings still go into the same calendar.” |
| “Too expensive.” | “Use your numbers. What’s your peak-hour rate? If one avoided double-booking or unpaid slot a month is worth more than ₹999, it may pay for itself. If not, don’t continue after the trial.” |
| “I’m not tech-savvy.” | “I set it up. You send photos, prices and hours; I do the rest. Staff training is 15 minutes. If something breaks, message me.” |
| “Playo/another app gives me bookings.” | “Keep it if it brings players. Turfly is your own link and calendar; send your Google/Instagram traffic there. You can run both.” |
| “Is my data safe?” | “Public pages don’t expose customer phone/email. Guest lookup uses a private token. Data is isolated per venue and not sold. Bookings can be exported to CSV.” |
| “What if I don’t get bookings?” | “Turfly doesn’t create demand. It gives you a link, QR and review loop. I’ll help you put the link on Google, Instagram and WhatsApp. If there are no bookings in the trial, don’t pay yet  -  we diagnose traffic, setup or price.” |
| “I have 4 courts.” | “Starter covers 3 active courts. If you want all 4 bookable, Growth is ₹1,299 for up to 10. I won’t put you on Starter and let the site stay hidden.” |
| “Can I get it free for 3 months?” | “The product trial is 14 days. I can’t promise a longer free period I can’t operate. If that doesn’t work for you, let’s talk after the trial or keep the door open.” |
| “Will you bring me customers?” | “No. Turfly is not a demand guarantee. The marketplace lists approved venues, but your own link/QR/Google profile is what drives bookings.” |

### 3.5 Follow-up cadence

| When | Message | Purpose |
|---|---|---|
| +1 day | Thank-you + recap + pricing + demo link | Make it easy to say yes. |
| +3 days | One useful observation/tip (not “just following up”) | Stay helpful, not nagging. |
| +7 days | Offer to set up a draft with their photos/prices | Reduce effort for the owner. |
| +14 days | “Is this still a priority?” | Qualify out politely. |
| +30 days | One relevant update (new feature/fix) | Keep the door open. |

Stop after a clear “no” or opt-out. Record it.

### 3.6 WhatsApp templates

Use one message per lead, personalised. Do not bulk-send. Do not add people to groups without consent.

**First message**

> Hi {Name}, I’m {founder}, local to {area}. I saw {Venue} on Google  -  {specific, true observation}. I work on Turfly, a booking page + one calendar for turf owners (flat monthly fee, zero commission). Can I send a 60-second demo? If it’s not useful, tell me and I won’t follow up.

**Follow-up (+3 days)**

> Hi {Name}, quick follow-up. If you send me your photos, rate card and hours, I can set up a private draft for {Venue}  -  no obligation. You can see exactly what players would see before deciding.

**After a visit**

> Great meeting you at {Venue}. As promised, here’s the pricing and the 60-second demo: {link}. Send photos, rate card, hours and your Google Maps link; I’ll have the draft ready within 24 hours.

**Go-live**

> Your page is live: {link}. QR attached. Please put the link on your Google profile and Instagram bio, and print the QR for the counter. I’ll walk your staff through it in 15 minutes.

**First booking**

> You got your first online booking: {code}, {date/time}, {court}. Please mark it completed after the game; then you can open a Google review request for that player.

**No booking by day 7**

> Checking in. We don’t have page-view analytics yet, so let’s check the basics: is the link on Google/Instagram? Is the QR at the counter? Are the prices/hours correct? Can I call you for 5 minutes?

**Referral ask (manual only)**

> If another owner asks, I’m happy to help. I’m not running a paid referral programme yet; if that changes, I’ll send written terms first.

**Opt-out**

> Understood  -  I won’t message again. If you ever want the link, it’s here: {link}.

### 3.7 What not to say

- “We’ll get you 50 bookings in 30 days.”
- “Automatic WhatsApp reminders.”
- “We’ll get you Google reviews.”
- “India’s #1 turf platform.”
- “Free forever.”
- “Zero fees” (there is a subscription).
- “Unlimited courts/venues.”
- “We’ll rank you on Google.”
- “Your competitors are already using it” (unless true and verifiable, and even then, no pressure tactics).
- “I’ll set it up from your Google photos” (without permission).

### 3.8 First-10 selection and disqualifiers

**Prioritise**

- 1-3 active courts, owner-operated, clear pain, Google Maps presence, responsive on WhatsApp, willing to share photos/prices, can pay ₹999.
- 4-10 courts only if the owner accepts a Growth conversation.
- Owners who will put the link on Google/Instagram/WhatsApp and print the QR.

**Disqualify / defer**

- No reachable owner.
- Wants a demand guarantee or commission deal.
- Wants Turfly to hold customer money / bypass KYC.
- Wants fake reviews or review gating.
- Has an enterprise contract and no pain.
- Has >10 courts (no plan today) unless an admin approves an override.
- Refuses to share photos/prices/hours and expects a finished site.

### 3.9 Consent for photos, quotes and references

Ask explicitly:

> “Can I use these venue photos on your Turfly page? For any public case study or quote, I’ll send you the exact text and get your written approval first. You can say no to the case study and still use the product.”

Rules:

- Do not use a venue’s name/logo/photo in marketing without written permission.
- Do not publish a quote the owner has not approved.
- Do not edit a quote to change its meaning.
- Do not require a positive quote as a condition of the founding price.
- Do not offer a discount or free month in exchange for a Google review.

---

## 4. White-glove onboarding checklist

### 4.1 Pre-flight dependencies

- [ ] SMS OTP provider configured and tested.
- [ ] SMTP/email configured and tested (or copy-link fallback ready).
- [ ] Review-request migration applied, or the feature hidden.
- [ ] Notification migration applied, or in-app notifications verified.
- [ ] Wildcard DNS/TLS working (if promising a subdomain).
- [ ] `venue-images` bucket + upload policy working.
- [ ] Platform admin can approve venues.
- [ ] Platform terms/privacy/refund/grievance pages published `[LEGAL]`.
- [ ] Payment mode unconfigured; pay-at-venue only.
- [ ] `expire_stale_holds()` scheduled.
- [ ] `run_subscription_lifecycle()` scheduled.
- [ ] Plans seeded (Starter ₹999 / Growth ₹1,299) and visible on `/for-owners`.
- [ ] CRM ledger ready for manual subscription payments.

If a gate fails, **do not promise a go-live date**. Fix it or tell the owner the truth.

### 4.2 Intake checklist (collect on WhatsApp, one message)

**Business**

- [ ] Owner name, business/display name, legal name (if different), business type.
- [ ] Contact phone, billing email, preferred language.
- [ ] Consent to operational messages; separate consent for marketing/case study.

**Venue**

- [ ] Venue name, category, description/tagline.
- [ ] Full address, locality, city, state, pincode, landmark.
- [ ] Google Maps URL; Google Business status (verified/unverified/none/not sure).
- [ ] Public phone/email, Instagram/Facebook/website.
- [ ] Sports, court names, indoor/outdoor, surface, capacity, default duration.
- [ ] Opening hours by weekday; closures/special hours.
- [ ] Weekday/weekend/peak rates; confirm whether rates are tax-inclusive. Do not invent tax treatment. `[LEGAL]`
- [ ] Cancellation hours, refund %, reschedule hours, rain policy, payment policy (pay-at-venue at launch).
- [ ] Cover photo, gallery, logo; permission to use them.
- [ ] Google review link or Place ID (optional).
- [ ] WhatsApp greeting text.
- [ ] Staff names/emails/roles for invites.
- [ ] Consent for photos/case study (separate from product use).

### 4.3 Setup order (Day 0)

1. Create owner account; verify email.
2. Verify mobile via OTP (gate).
3. Complete business step.
4. Create venue draft. **Trial starts here.**
5. Reserve slug; check it on a phone.
6. Add courts, hours, weekday/weekend/peak prices.
7. Upload cover/gallery/logo; check mobile crop.
8. Set policies and payment policy.
9. Preview the public page; fix typos/prices.
10. Submit for review.
11. Admin approves (owner phone must be verified).
12. Verify `venue_is_public`; open `/t/slug` and the subdomain.
13. Generate QR; send share link/greeting.
14. Train staff (15 minutes).
15. Send day-0 go-live message with placement checklist.

### 4.4 Court/plan branch (do this before promising publication)

| Active courts | Plan | Action |
|---|---|---|
| 1-3 | Starter | Start trial; publish after approval. |
| 4-10 | Growth | Trial is Starter. Either start with 3 active courts and upgrade before expecting public visibility, or ask an admin to set a Growth trial/active subscription after the commercial agreement. Explain the limit before setup. |
| >10 | No plan today | Do not onboard until an admin-approved plan/override exists. Say “not yet”; do not improvise. |

> **Trap:** the onboarding wizard accepts up to 20 courts, but a Starter venue with more than 3 active courts will not be public even after approval. Check the count before submission. Do not let an owner pay for a venue that cannot appear.

### 4.5 Go-live verification

- [ ] `/t/<slug>` loads on mobile; no PII on public page.
- [ ] `<slug>.<ROOT_DOMAIN>` loads with a valid certificate (if promised).
- [ ] Canonical, OG/Twitter image, title/description look right.
- [ ] JSON-LD uses real name/address/hours/sports/prices; no fake `AggregateRating`.
- [ ] `venue_is_public` is true; venue appears in `/explore`.
- [ ] `/sitemap.xml` on the venue host lists the home/policies/marketplace listing; main sitemap includes the venue.
- [ ] Test a pay-at-venue booking end-to-end: hold → confirm → pass lookup → cancel.
- [ ] Add a manual booking for the same slot; confirm the conflict is rejected.
- [ ] In-app notification appears; do not promise email/WhatsApp delivery.
- [ ] Review request: if module live, complete a test booking and open the `wa.me` link; confirm only “link opened” is recorded.
- [ ] Booking QR scans to the right page; print one copy.
- [ ] Staff can add a walk-in in under 30 seconds.
- [ ] Owner knows how to contact support and what to do if a slot is wrong.
- [ ] Owner has the one-page cheat sheet and placement checklist.

### 4.6 Staff training (15 minutes)

1. Open the calendar on a phone.
2. Add a walk-in booking; show the conflict error.
3. Show today’s bookings and how to mark checked-in/completed/no-show.
4. Show how to block a slot for maintenance.
5. Show the booking link/QR and where it is printed.
6. Show the review request flow (if live) and the “link opened only” caveat.
7. Show what to do if the internet is down: record the booking on paper, enter it when back; do not double-book.
8. Leave the cheat sheet; ask the staff member to do one booking while you watch.

### 4.7 First-week activation push

| Day | Action | Success signal |
|---|---|---|
| Day 0 | Send live link + QR + placement checklist. Ask owner to put link on Google Business Profile, Instagram bio and WhatsApp Status. Train staff. | Owner confirms placement or sends screenshot. |
| Day 1 | Check for first booking/manual entry; call if the calendar is empty. | Staff can add a walk-in; owner knows how to share. |
| Day 3 | Ask: “What’s confusing? What did a player ask that you couldn’t answer?” | One concrete fix. |
| Day 7 | Activation review. If no booking: diagnose traffic vs setup vs price. | First booking or a written diagnosis. |
| Day 14 | Trial-end conversation. Ask for payment or ask why not. | Paid conversion or a clean, respectful close. |

**Day-7 diagnosis**

- **No link placement** → help put it on Google/Instagram/WhatsApp; print QR.
- **Link placed, no visits** → the audience may be too small; ask about WhatsApp groups/regulars; consider a promotion for a dead slot.
- **Visits but no bookings** → check prices, hours, sport/court names, mobile page, available slots.
- **Bookings but no payment** → explain pay-at-venue and the difference between booked/collected.
- **Owner not using the calendar** → retrain; simplify; check staff access.

### 4.8 Handoff assets

- One-page cheat sheet (calendar, manual booking, conflict, review request, support).
- Printed booking QR poster.
- WhatsApp share text with the venue link.
- Google Business Profile checklist (owner-owned).
- Pricing/entitlement summary (from the DB, not memory).
- Support contact and response expectation.
- Written note of what is live and what is not (online payments, WhatsApp automation, email notifications).

### 4.9 Common failure modes and fixes

| Failure | Cause | Fix |
|---|---|---|
| Owner cannot submit | SMS OTP not configured / code not delivered | Stop; fix provider; do not ask the owner to retry repeatedly. `[EXTERNAL]` |
| Approved but not public | No entitlement, expired trial, or active courts > plan | Check `/owner/subscription`; upgrade/right-size; explain. |
| 4 courts on Starter | Plan mismatch | Growth or deactivate a court; never let it stay silently hidden. |
| Missing cover photo | Owner didn’t send / upload failed | Use a real photo with permission; do not use a stock photo as the venue. |
| Slug rejected | Reserved/duplicate | Use suggestions; explain the subdomain is part of the brand. |
| Review-request page warning | Migration not applied | Hide the feature; do not fake review data. |
| No Google review link | Owner hasn’t claimed/optimised GBP | Help them find it; do not guess a Place ID. |
| Price wrong | Weekday/weekend/peak rules not set | Fix rules; test the public page; re-check a booking. |
| Staff still use notebook | Training too short / no QR | Retrain; print QR; make the calendar the first screen. |
| Owner expects automatic demand | Sales promise too strong | Reset expectation: “We give you the link; you distribute it.” |

### 4.10 Operating commitments (not product guarantees)

- Page draft within **24 hours** of receiving complete photos/prices/hours, during the founding cohort.
- Same-day response to support messages on working days.
- A 15-minute staff training call.
- A day-7 activation check.
- If the founder cannot meet a commitment, say so before the owner asks.

---

## 5. Activation, retention and churn loops

### 5.1 Activation board

Review weekly:

| Question | Source | Action |
|---|---|---|
| Which venues are public but have zero bookings in 7 days? | `public_venues` + `bookings` | Call; diagnose distribution/setup. |
| Which pilots have not submitted? | `venues` / `audit_logs` | Check OTP, photos, prices, time. |
| Which approved venues are not public? | `public_venues` vs `venues` | Check entitlement/court limit. |
| Which trials end in 7 days with no booking? | `subscriptions` + `bookings` | Founder call; reset expectation or close honestly. |
| Which owners have never opened a review request? | `review_requests` | Show the flow; check eligibility. |
| Which venues have staff invites but no accepted member? | `venue_members` | Help accept; retrain. |

### 5.2 Weekly retention loops (manual, honest)

| Loop | When | What to do | What not to do |
|---|---|---|---|
| **First booking push** | Day 0-7 | Help place link/QR; ask owner to share; test a booking. | Do not claim “bookings will come”. |
| **Review loop** | After completed bookings | Open the `wa.me` request for eligible players; record link opened. | Do not gate by sentiment; do not ask only happy customers; do not claim a review was posted. |
| **Repeat-player loop** | Weekly | Ask owner to share the link with regulars; use a promotion/coupon for dead hours if appropriate. | Do not send automated WhatsApp; do not spam players. |
| **Value review** | Monthly | 10-minute call: bookings, collected, review links opened, top issue. | Do not invent a “time saved” number. |
| **Owner community** | Later | Small WhatsApp group for tips; opt-in only. | Do not add owners without consent; do not pitch in the group. |

### 5.3 At-risk signals

- No login for 7 days.
- Public but 0 bookings for 14 days.
- Trial ends in ≤5 days with 0 bookings.
- No share link/QR placement after 7 days.
- No staff invited/accepted after 14 days.
- Review-request module unused after 10 completed bookings.
- Support ticket unresolved >48 hours.
- Owner says “I’ll try it later” twice.

**Save play:** call, diagnose (distribution vs setup vs price vs staff), fix one thing, set a next check-in. Do not offer a discount as the first move.

### 5.4 Churn interview (10 minutes)

1. “What nearly made you cancel this month?”
2. “What would make you miss Turfly if it disappeared tomorrow?”
3. “Was it price, bookings, staff usage, a missing feature, or something else?”
4. “What did you expect that didn’t happen?”
5. “Would you recommend it to another owner? Why/why not?”
6. “Can I keep your data for 90 days in case you come back?”

Record the reason code. Do not argue. Do not promise a fix you cannot ship.

### 5.5 Win-back

- 30 days after churn: one message with a relevant fix or a genuine check-in.
- 60 days: ask if anything changed.
- Stop after “no” or opt-out.
- Do not re-activate a subscription or charge without explicit consent.

### 5.6 Do not

- Delete bookings/customer access on non-payment.
- Hide the cancellation path.
- Send a fake “you had a great week” message.
- Count a trial as paid.
- Inflate active venue counts.
- Use a customer’s name/photo in marketing without consent.

---

## 6. Referral programme guardrails

**Status: `[NOT SHIPPED]`.** There is no referral table, attribution, credit ledger or dashboard widget in the current code. Do not advertise a referral programme, promise free months, or run a “refer and earn” offer until the mechanics and terms exist.

### 6.1 If you run a manual pilot (only after 10 paying venues)

- Written terms, one page, shared before the referral.
- Reward = **service credit** (e.g., one month), not cash and not a commission on bookings.
- Reward is applied **only after the referred venue’s first paid subscription is recorded**  -  not after a trial, signup or draft.
- One reward per referred business; one per verified phone/business identity; cap per owner per year.
- No self-referral, no same-owner/same-phone/same-bank-account referrals, no fake venues.
- No multi-level/pyramid structure.
- No reward tied to a Google review, positive testimonial or review sentiment.
- No sharing of customer PII between owners.
- Tax/GST treatment of credits reviewed by an accountant. `[LEGAL]`
- Credits are non-transferable, no cash value, may be revoked for abuse.
- Log every referral in a ledger; audit before applying credit.
- If the programme is discontinued, honour credits already earned per the written terms.

### 6.2 Recommended mechanics when it is built

- Unique referral link/code per paying owner.
- Attribution captured server-side at owner signup; 90-day window; last valid touch.
- Referral states: `created → signed_up → venue_published → trial_started → paid → credited → reversed`.
- Credit applied by an audited admin/RPC, not a client write.
- RLS: owners see only their own referrals; admins see all.
- Anti-abuse checks: phone, business identity, venue address, payment instrument, duplicate venue, self-referral, velocity.
- Terms + privacy notice updated.
- Coordinate schema/migration with `supabase-architect`; do not add tables ad hoc.

### 6.3 Metrics

- Referral rate (referring owners ÷ paying owners).
- Referred signup rate.
- Referred paid conversion.
- Credit cost per paid venue.
- Abuse/reversal rate.
- Retention of referred vs non-referred cohorts (small n; do not overclaim).

### 6.4 Before launching, answer these

- [ ] Is the reward a credit or cash? (Prefer credit.)
- [ ] Is it paid after the first **paid** month, not trial?
- [ ] Who applies it, and is it audited?
- [ ] What are the anti-abuse rules?
- [ ] What are the written terms?
- [ ] How is tax/GST handled? `[LEGAL]`
- [ ] How is consent/privacy handled?
- [ ] Can support reverse a fraudulent credit?
- [ ] Does the referral reward ever touch booking money? (It must not.)

---

## 7. SEO and Google Search Console

### 7.1 What is live

- `/sitemap.xml` is host-aware:
  - On the main host: a sitemap **index** pointing to `/sitemaps/main.xml` and paginated `/sitemaps/venues/<n>.xml`.
  - On a venue host: a URL set for that venue’s home, `/policies` and the main-domain `/t/<slug>` listing.
- `/sitemaps/main.xml` lists static indexable pages: `/`, `/explore`, `/turfs`, `/sports`, `/for-owners`, `/how-it-works`, and each `/sports/<sport>`.
- `/sitemaps/venues/<n>.xml` lists up to 1,000 public venues per chunk, including the venue subdomain URL, the `/t/<slug>` URL, and verified custom-domain home/policies URLs.
- `/robots.txt` is host-aware: main host blocks owner/account/admin/api/auth; venue host blocks admin/owner/account/api/staff/tenant-admin; a non-public venue host disallows all.
- Per-venue metadata: title, description, canonical, OG/Twitter, JSON-LD (`SportsActivityLocation` + `LocalBusiness`), dynamic OG image.
- Previews/drafts are `noindex`; public venue pages are indexable.
- `/llms.txt` and `/llms-full.txt` exist on the main host and venue hosts.
- `/tools/turf-pricing-calculator` and `/tools/review-qr` exist in the working tree with indexable metadata, but they are **not** in `STATIC_INDEXABLE_PATHS`, the main sitemap, or the main navigation yet. The review-QR tool does not track scans.
- Canonicals are self-referential per ADR-003: `/t/<slug>` canonicals itself on the main domain; a venue subdomain/custom domain canonicals its own home. Both remain indexable. Do not “fix” this by pointing one at the other without revisiting the ADR.
- Bing Webmaster Tools/IndexNow are optional; no IndexNow hook is implemented in the working tree. Do not claim instant indexing.

### 7.2 Google Search Console  -  Domain property setup

Do this once, before launch, with DNS access.

1. Open Google Search Console → **Add property** → **Domain** (not URL prefix).
2. Enter the root domain, e.g. `turfly.in` (whatever `ROOT_DOMAIN` is).
3. Copy the DNS TXT verification record.
4. Add it at the DNS provider (Cloudflare/registrar). Wait for propagation.
5. Verify. A Domain property covers all subdomains and protocols, so `venue.turfly.in` is included.
6. Add team users (founder + whoever owns SEO) with least privilege.
7. Submit the sitemap index: `https://<app-host>/sitemap.xml`.
8. Confirm the child sitemaps (`/sitemaps/main.xml`, `/sitemaps/venues/1.xml`) are discovered.
9. Use **URL Inspection** on:
   - `https://<app-host>/`
   - `https://<app-host>/explore`
   - `https://<app-host>/for-owners`
   - `https://<app-host>/tools/turf-pricing-calculator`
   - `https://<app-host>/tools/review-qr`
   - `https://<slug>.<root>/`
   - `https://<app-host>/t/<slug>`
   - `https://<slug>.<root>/policies`
10. Check **Page indexing**, **Sitemaps**, **Core Web Vitals**, **Enhancements**, **Manual actions**, **Security issues**.
11. Record a baseline: date, impressions, clicks, CTR, average position, indexed pages. This is a baseline, not a target.

**Cross-host sitemap caveat `[VERIFY]`:** a Domain property covers ownership of subdomains, but sitemap submission/reporting across hosts can behave differently. After submitting the index, verify that venue-host sitemaps/URLs are discovered. If they are not, add a URL-prefix property for **one** sample venue host to diagnose; do not manually create hundreds of properties. Do not promise per-venue Search Console reporting until you have verified it.

**Custom domains:** a venue’s custom domain is a separate property owned by the venue. The Turfly Domain property does **not** cover it. The venue owner must verify their own domain or grant access. The main sitemap index can include verified custom-domain URLs, but Turfly cannot claim ownership of the owner’s Search Console property.

### 7.3 Per-venue sitemaps and indexing

- Each public venue host serves `/sitemap.xml`; submit/verify through the Domain property or URL-prefix property as above.
- The main index includes each venue subdomain and `/t/<slug>`; custom domains appear when `venue_domains.status = verified`.
- Only venues in `public_venues` appear. A suspended/lapsed/unapproved venue drops out of the public view and sitemap; do not submit non-public URLs.
- Draft/preview pages are `noindex`; verify with URL Inspection.
- Account, owner, admin and API routes are blocked in `robots.txt`; the tokenised booking lookup is `noindex` via page metadata rather than a robots block. Verify sensitive pages are `noindex` before launch.
- Do not add fake review schema. `AggregateRating` is emitted only when real `review_count`/`rating` values exist.

### 7.4 Per-venue SEO checklist (white-glove)

- [ ] Unique title: venue name + locality + city (not a generic template).
- [ ] Unique description with real sports, amenities, hours and location.
- [ ] Real cover/gallery photos, correctly oriented, with permission.
- [ ] Accurate NAP (name, address, phone) and Google Maps URL.
- [ ] Real opening hours and policies.
- [ ] Sports and price range accurate.
- [ ] Canonical loads; no redirect loop.
- [ ] JSON-LD validates in Rich Results Test; no fake rating.
- [ ] Venue appears in `/explore` and the relevant `/sports/<sport>` page.
- [ ] Booking link added to the owner’s Google Business Profile.
- [ ] Sitemap includes the venue; robots allows the public page.
- [ ] Mobile page loads on a 390px viewport; booking works.
- [ ] No customer PII on the public page.

### 7.5 Google Business Profile checklist (owner-owned)

- [ ] Owner has claimed/verified the profile. Turfly cannot verify it for them.
- [ ] Categories, address, hours, phone, website correct.
- [ ] Real photos (exterior, courts, facilities), not stock images.
- [ ] Booking link points to the Turfly venue page.
- [ ] Owner responds to reviews professionally, including negative ones.
- [ ] No fake reviews, no review gating, no incentives.
- [ ] Review link/QR is available at the counter for all players.
- [ ] NAP matches the venue page and the Google profile.

### 7.6 Content priorities

**Live now**

- `/for-owners`  -  improve FAQ, “who it’s for / not for”, “what’s included / not included”, entitlement explanation, real product screenshots (no fake data).
- `/how-it-works`  -  currently player-focused; add an owner path or link to `/for-owners`.
- `/sports` and `/sports/[sport]`  -  add genuinely useful format/venue content; do not stuff keywords.
- `/explore`  -  already indexable; ensure public venues are complete.
- `/tools/turf-pricing-calculator`, `/tools/review-qr`  -  working-tree tools; verify, then add to the sitemap. They are useful owner lead magnets but not a priority before 10 venues.

**Backlog  -  do not claim these exist**

- Owner guides: “reduce no-shows”, “price your turf”, “prevent double-bookings”, “get Google reviews ethically”.
- Comparison pages: “turf booking software in India”  -  only with fair, substantiated comparisons.
- City pages: only with unique local content/real data/consent. Thin duplicate city pages are a liability, not an SEO win.
- `/pricing` page: there is no such route today; `/for-owners` carries plans. Do not link to a nonexistent page.
- More free tools (revenue-leak calculator, WhatsApp template pack): not built. The pricing calculator and review-QR tool exist in the working tree; do not spend launch time adding more before 10 venues.

### 7.7 Measurement and weekly review

Weekly 30 minutes:

- GSC: impressions, clicks, CTR, average position; compare 28-day windows.
- Indexing: new public venues discovered; unexpected drops; manual actions/security issues.
- Enhancements: JSON-LD errors; mobile usability.
- Core Web Vitals: mobile p75; fix regressions.
- Top queries/pages: are venue pages appearing for “<sport> in <area>”? Are owner pages appearing for software queries?
- Backlinks: real owner/partner links only; no paid link schemes.

Don’t overreact to small numbers. Record the baseline and the n.

### 7.8 Do not

- Promise rankings, traffic or “first page” placement.
- Create fake reviews or review schema.
- Index drafts, previews, payment/OTP/account pages.
- Duplicate the same boilerplate across city/venue pages and expect it to rank.
- Buy links or spam directories.
- Submit non-public venue URLs.
- Add `FAQPage` schema unless the FAQ is real and on the page.

---

## 8. Analytics: KPIs and event funnel

### 8.1 Current reality

A **working-tree analytics scaffold exists**, but it is not yet a reliable measurement system:

- `web/src/lib/analytics/events.ts` defines an allowlist and validation rules; `/api/events` accepts validated events.
- The provider adapter is **no-op by default**; PostHog is optional and requires server credentials.
- The UTM/referrer cookie helper exists, but the capture component is not imported into the root layout.
- The web-vitals helper exists, but the reporter is not imported into the root layout.
- No event emission from onboarding, publication, booking confirmation, review requests or payments was found in the reviewed code.
- `/tools/*` pages exist but do not track scans.
- `booking_source` is still hardcoded for public online bookings.

The only reliable launch data is **Postgres + the CRM**. This section therefore has two layers:

1. **Now:** DB/CRM KPIs and simple SQL.
2. **Next:** wire the minimum event set against the existing allowlist, then verify before using it.

Do not install a third-party analytics tool on public pages without a privacy review and consent decision. `[LEGAL]`

### 8.2 KPI definitions

| KPI | Definition | Source now | Reliable? | Cadence |
|---|---|---|---|---|
| Leads added | New venue rows in CRM | CRM | Yes, if updated | Weekly |
| Contacted | One personalised outreach | CRM | Yes | Weekly |
| Replies | Human responses | CRM | Yes | Weekly |
| Demos | Live/screen-share demos | CRM | Yes | Weekly |
| Owner signups | New owner accounts (the business row may be created later than auth signup) | `owner_accounts` / `profiles` | Yes-ish; signup and business rows are different events | Weekly |
| Venue drafts | New `venues` rows | `venues.created_at` | Yes | Weekly |
| Submitted | `submit_venue_for_review` audit events | `audit_logs` | Yes | Weekly |
| Approved | Approval audit events / `published_at` | `audit_logs`, `venues.published_at` | Yes-ish; status is current, audit is historical | Weekly |
| Public venues | Rows in `public_venues` | `public_venues` | Yes | Daily |
| First booking | `min(bookings.created_at)` per venue, non-cancelled | `bookings` | Yes | Weekly |
| Activated (strict) | First non-manual booking within 7 days of first public | `bookings` + `public_venues` | Yes-ish; needs public-date logic | Weekly |
| Activated (operational) | First any-source booking within 7 days of first public | `bookings` + `public_venues` | Yes-ish | Weekly |
| Trial starts | `subscription.trial_started` audit events | `audit_logs` | Yes | Weekly |
| Paying venues | Active subscription **and** manual payment recorded | Manual ledger + `subscriptions` | Manual; do not use DB alone | Weekly |
| MRR (recorded) | Sum of paid subscription amounts for current period | Manual ledger | Yes, if ledger is clean | Monthly |
| Weekly active venues | Public venues with ≥1 booking in last 7 days | `bookings` + `public_venues` | Yes | Weekly |
| Bookings / venue / week | Confirmed/completed bookings ÷ public venues | `bookings` | Yes | Weekly |
| Online share | Non-manual bookings ÷ all bookings | `booking_source` | Unreliable for channel; use only as online vs manual | Weekly, with caveat |
| Review link opens | `review_requests.status = 'link_opened'` | `review_requests` | Yes, if migration applied | Weekly |
| Support load | Tickets + founder hours per venue | Support + time log | Manual | Weekly |
| SEO | GSC impressions/clicks/CTR/indexed pages | GSC | Yes | Weekly |
| Channel ROI | Founder hours ÷ qualified conversations ÷ paid venues | CRM + time log | Manual | Monthly |

### 8.3 DB-first queries (illustrative)

Run read-only against the target database. Review against the current schema before use; these are not executed as part of this document. No PII is selected.

**Weekly drafts and first approval**

```sql
select date_trunc('week', v.created_at at time zone 'Asia/Kolkata') as week,
       count(*) as drafts_created,
       count(*) filter (where v.published_at is not null) as ever_approved
from public.venues v
where v.created_at >= now() - interval '90 days'
group by 1
order by 1;
```

**First booking per venue**

```sql
select b.venue_id, min(b.created_at) as first_booking_at
from public.bookings b
where b.status in ('confirmed', 'checked_in', 'completed')
group by b.venue_id;
```

**Weekly active venues and bookings**

```sql
select date_trunc('week', b.starts_at at time zone 'Asia/Kolkata') as week,
       count(distinct b.venue_id) as active_venues,
       count(*) as bookings
from public.bookings b
join public.public_venues pv on pv.id = b.venue_id
where b.status in ('confirmed', 'checked_in', 'completed')
  and b.starts_at >= now() - interval '90 days'
group by 1
order by 1;
```

**Trial starts**

```sql
select date_trunc('week', a.created_at at time zone 'Asia/Kolkata') as week,
       count(*) as trials_started
from public.audit_logs a
where a.action = 'subscription.trial_started'
  and a.created_at >= now() - interval '90 days'
group by 1
order by 1;
```

**Review link opens**

```sql
select date_trunc('week', rr.opened_at at time zone 'Asia/Kolkata') as week,
       count(*) as link_opens
from public.review_requests rr
where rr.status = 'link_opened'
  and rr.opened_at >= now() - interval '90 days'
group by 1
order by 1;
```

### 8.4 Minimum event funnel to wire (against the existing allowlist)

Naming: `object_action` in snake_case. Server-side for money/inventory facts; client-side only for UX. No raw PII. **Allowlisted** means the name exists in `web/src/lib/analytics/events.ts`; it does not mean the event is emitted.

| Event | Trigger | Required properties | PII rule | Status |
|---|---|---|---|---|
| `signup_completed` | Auth user + profile created | `owner_id` (opaque), `method`, `locale` | No email/phone | Allowlisted; not emitted |
| `onboarding_step_completed` (`step=venue`) | First venue draft / venue step | `venue_id`, `step`, `sports_count`, `courts_count` | No address | Allowlisted; not emitted |
| `onboarding_step_completed` (`step=review`) | Submit for review | `venue_id`, `step` | No notes | Allowlisted; not emitted; use audit log now |
| `venue_published` | Approval/publication | `venue_id`, `plan_code`, `active_courts`, `max_courts` | None | Allowlisted; not emitted; define approval vs public |
| `first_manual_booking_created` | First manual booking | `venue_id`, `booking_id` | No customer PII | Allowlisted; not emitted |
| `first_online_booking_received` | First online booking | `venue_id`, `booking_id`, `source` | No customer PII | Allowlisted; not emitted |
| `booking_confirmed` | Confirm RPC/webhook | `booking_id`, `venue_id`, `source`, `payment_method`, `amount_paise`, `is_first_booking` | No customer PII | Allowlisted; not emitted |
| `review_wa_link_opened` | `record_review_link_opened` | `venue_id`, `booking_id`, `channel`, `language` | No phone | Allowlisted; DB row exists; no event |
| `activation_achieved` | First booking within 7 days of public | `venue_id`, `days_since_publish`, `source` | No PII | Allowlisted; not emitted |
| `powered_by_clicked` | Footer link click | `venue_slug`, `page` | No PII | Allowlisted; not emitted |
| `free_tool_used` | Tool calculation/download | `tool`, `outcome` | No PII | Allowlisted; not emitted |
| `weekly_active_venue` | Weekly job | `venue_id`, `bookings_count` | No PII | Allowlisted; not emitted |
| `web_vital_reported` | RUM | `metric`, `value`, `route` | No PII | Allowlisted; helper exists; not wired |
| `referral_created` / `referral_converted` | Referral flow | `referral_code`, `venue_id` | No PII | Allowlisted; no referral flow |
| `subscription_payment_recorded` | Manual ledger/admin | `venue_id`, `plan_code`, `period_start`, `amount_paise` | No card/UPI secrets | **Not in allowlist**; add deliberately or keep manual |

**Trial start** has no event in the allowlist today. Use the `subscription.trial_started` audit row. If you add a `trial_started` event, review the allowlist and privacy rules first.

Rules:

- Booking/payment events must be server-side and idempotent; never trust a client event for money.
- No phone, email, name, free-text notes, OTPs, tokens or payment credentials in event properties.
- Tenant isolation: an owner can only see their own venue’s analytics.
- Consent: privacy notice; cookieless analytics where possible; no session replay on payment/admin/OTP screens.
- Do not emit an event name outside the allowlist; add it in a reviewed change with tests.

### 8.5 Attribution plan (requires schema/API work)

The working tree has a cookie-light attribution helper (`web/src/lib/analytics/attribution.ts`) that stores allow-listed UTM values and the external referrer host  -  no raw IP, path, query, name, email or phone. But it is **not wired into booking creation**, and the booking route still hardcodes `marketplace`. To measure channels honestly, the product still needs:

1. A server-validated allowlist of booking sources, e.g. `marketplace`, `venue_website`, `venue_qr`, `google_maps`, `instagram`, `whatsapp`, `walk_in`, `phone`, `api_v1`.
2. The booking creation route to accept a source from an allowlist and derive it from the page context/query, never trust arbitrary text.
3. First-party capture of `utm_*`/referrer at the venue page, stored with the booking (no PII).
4. A tracked QR/link variant (e.g. `?src=qr`) so scans can be counted.
5. Migration/API changes coordinated with `supabase-architect` and the booking-engine owner.

**Until that ships:** report “online (non-manual) vs manual”, not “Google Maps brought X bookings”. Do not put channel ROI in a pitch deck.

### 8.6 Honest reporting rules

- Always show the **n** and the date range.
- Separate **trial**, **comped**, **paying** and **churned**.
- Exclude cancelled/expired bookings from revenue unless you label them.
- Do not extrapolate from 5 leads to a market.
- Use “unknown” when the source is unknown. Do not guess.
- Do not round a 3-venue sample into a percentage claim like “75% of owners”.
- If a number is a target, label it `[TARGET]`; if an assumption, label `[ASSUMPTION]`.
- Never use a customer’s name/photo/booking data in a public metric without written consent.

---

## 9. Legal, WhatsApp and Google review constraints

**This is an engineering/operating checklist, not legal advice.** Obtain counsel before launch. `docs/LEGAL_CHECKLIST.md` is the source checklist.

| Area | Constraint | Operating rule | Approval |
|---|---|---|---|
| **DPDP Act 2023 / DPDP Rules 2025** | Purpose limitation, notice, consent, retention, grievance, breach response, data-principal rights. | Publish privacy notice; collect only required data; honour access/correction/erasure; keep a vendor/processor register; no PII in analytics; no customer data in screenshots. | `[LEGAL]` |
| **Consumer Protection (E-Commerce) Rules 2020** | Display seller/venue identity, contact, grievance officer, price, fees, taxes, cancellation/refund/payment terms before booking; send confirmation with reference. | Venue page policies must be complete; platform terms/privacy/refund/grievance pages must be published before real bookings; no misleading urgency/fake reviews. | `[LEGAL]` `[NOT SHIPPED]` platform pages |
| **Payments** | Do not act as an unauthorised payment aggregator; use an authorised provider; complete KYC; do not store card/UPI credentials. | Pay-at-venue only until provider active; venue-owned merchant account; webhook-confirmed payments only; no “paid” from a redirect. | `[EXTERNAL]` Razorpay/KYC `[LEGAL]` |
| **WhatsApp** | Business messaging policy; consent; templates; opt-out; no spam/bought lists; TRAI/DND for calls `[VERIFY]`. | Use WhatsApp Business app; one personalised message per lead; public business numbers only; honour opt-out immediately; no bulk senders; no groups without consent. Review requests are owner-mediated `wa.me`; no delivery claim. Automated sending requires provider + approved templates + opt-in. | `[LEGAL]` `[EXTERNAL]` provider |
| **Google reviews** | No fake reviews, no gating, no incentives, no review swapping; follow Google’s policies. | Ask all eligible players equally after a completed booking; delay/cooldown/suppression for opt-out only, not sentiment; never offer a discount/free slot for a review; never scrape/reinterpret Google reviews as Turfly reviews. | Google policy `[LEGAL]` |
| **Email/SMS** | Consent, opt-out, DLT registration for SMS `[VERIFY]`, no delivery claims without provider. | Use SMTP/provider; only transactional messages until marketing consent exists; include opt-out where required. | `[EXTERNAL]` `[LEGAL]` |
| **Testimonials/case studies** | Accurate, consensual, not misleading. | Written approval for name/photo/quote; use real DB numbers with a date range; disclose founding discount/free setup if relevant; no positive-only condition. | `[LEGAL]` |
| **Claims** | Substantiation; no false/misleading claims; fair competition. | No “#1/first/only/guaranteed” unless proven; no earnings claims; no fake scarcity; no disparagement. | `[LEGAL]` |
| **GST/invoicing** | Tax treatment, invoices, records. | Do not invent GST rates; do not promise GST invoices until configured; involve an accountant. | `[LEGAL]` accountant |
| **Trademark** | Brand availability. | Search “Turfly” before heavy spend; do not claim registered status. | `[LEGAL]` `[EXTERNAL]` |
| **Records/retention** | Bookings, payments, support, audit logs. | Define retention; back up/PITR; DPAs with vendors; breach response owner. | `[LEGAL]` |
| **Minors** | Guardian consent/data handling if academies/minors use the venue. | Define policy before targeting academies; do not collect child data without a lawful basis. | `[LEGAL]` |
| **Partner/influencer disclosure** | Disclose free accounts/sponsorship. | If a creator/partner gets a free account or payment, disclose it; no undisclosed promos. | `[LEGAL]` |

### 9.1 External approvals and credentials

| Approval / credential | Needed for | Owner | Status |
|---|---|---|---|
| SMS OTP provider in Supabase Auth | Owner mobile verification before submission | Supabase Auth + provider | `[EXTERNAL]` |
| SMTP / Resend / SES | Email verification, password reset, staff invites | Email provider + DNS (SPF/DKIM/DMARC) | `[EXTERNAL]` |
| Wildcard DNS + TLS | `<slug>.ROOT_DOMAIN` venue hosts | DNS provider + Vercel | `[EXTERNAL]` |
| Razorpay merchant KYC + webhook secret | Online payments | Razorpay / venue merchant | `[EXTERNAL]` `[LEGAL]` |
| WhatsApp Business provider + approved templates + opt-in | Automated WhatsApp sending only | Meta / provider | `[EXTERNAL]` |
| Google Business Profile verification | Owner-owned booking link/reviews | Venue owner | `[EXTERNAL]` |
| Google Search Console DNS TXT access | Domain property + sitemap verification | DNS access | `[EXTERNAL]` |
| Legal counsel | Terms/privacy/refund, DPDP, payment/aggregator review, claims | Counsel | `[LEGAL]` |
| Accountant | GST, invoice, credit/refund treatment | Accountant | `[LEGAL]` |
| Trademark search | “Turfly” brand | Counsel | `[LEGAL]` `[EXTERNAL]` |
| Data-processing agreements | Supabase, Vercel, email/SMS/payment vendors | Legal/ops | `[LEGAL]` |

**WhatsApp example  -  what is allowed today**

- Owner opens a pre-filled `wa.me` message to a player who has a completed booking. Turfly records “link opened”. The owner sends the message from their own WhatsApp.
- Founder sends a personalised 1:1 message to a publicly listed business number, with opt-out.
- Founder posts in an owner community with permission/according to group rules, value-first, no spam.

**WhatsApp example  -  what is not allowed today**

- Turfly claiming a message was delivered/read.
- Bulk blasting a list of scraped numbers.
- Adding owners to a group without consent.
- Automated review requests without opt-in/templates/provider.
- Offering a discount for a 5-star review.
- Scraping Google Maps, private groups or personal numbers at scale.

**Testimonial/case-study template**

> Venue · location · what they used before · what changed (real bookings/review-link opens/time saved with a date range) · owner quote approved in writing · photo permission · disclosure of founding discount/free setup.

If there are no results yet, write: “Pilot venue; results pending. No performance claims.” Do not fill the gap with invented numbers.

---

## 10. Weekly founder dashboard

### 10.1 Monday dashboard (30-45 minutes)

| Section | Metric | Definition | Source | Green / amber / red | Action |
|---|---|---|---|---|---|
| Acquisition | Qualified conversations | Human replies/demos with an ICP-fit venue | CRM | ≥8 / 4-7 / <4 per week | If red, revisit lead list/script, not the product. |
| Acquisition | Demos | Live/screen-share demos | CRM | ≥4 / 2-3 / <2 | If red, simplify the ask; offer a 3-minute call. |
| Activation | New drafts | First venue drafts | `venues` | ≥2 / 1 / 0 per week | If red, check OTP/onboarding friction. |
| Activation | Submitted | Submitted for review | `audit_logs` | ≥2 / 1 / 0 | If red, help with photos/prices/phone verification. |
| Activation | Approved → public | Approved venues that pass `venue_is_public` | `public_venues` | All / one stuck / multiple stuck | If stuck, check entitlement/court limit. |
| Activation | First booking ≤7 days | New public venues with a booking | `bookings` | ≥50% / 30-49% / <30% | If red, distribution problem; call owner. |
| Revenue | New paying venues | Active + payment recorded | Manual ledger | ≥1 / 1 per 2 weeks / 0 for 3 weeks | If red, revisit value/price; do not fake. |
| Revenue | Trial → paid | Paid ÷ trials | Ledger + `audit_logs` | ≥30% / 15-29% / <15% after 10 trials | If red, interview 5 non-converters. |
| Retention | Weekly active venues | Public with ≥1 booking in 7 days | `bookings` | ≥50% / 30-49% / <30% | If red, activation/save play. |
| Retention | Logo churn | Cancelled/lapsed beyond grace ÷ start-of-month paying | Ledger + `subscriptions` | 0 / 1 / ≥2 | If ≥2, churn interviews this week. |
| Support | Tickets per venue | Support tickets ÷ active venues | Support + time log | <2 / 2-4 / >4 | If red, fix onboarding/docs, not just the ticket. |
| SEO | GSC trend | Impressions/clicks/CTR/indexed pages | GSC | Up over 4 weeks / flat / drop or manual action | If red, inspect coverage/manual actions. |
| Channel ROI | Paid venues by channel | Paying venues ÷ founder hours | CRM + time log | Any paid / qualified conversations / none after 20h/4 weeks | If none, pause the channel. |
| Data quality | Leads with source + next step | CRM completeness | CRM | 100% / 80-99% / <80% | If red, clean the CRM before adding leads. |

These thresholds are **operating heuristics**, not benchmarks. Adjust after 20 venues. Do not present them as industry data.

### 10.2 Monday agenda

1. Update the numbers from the CRM, DB and ledger.
2. Look at the biggest funnel drop; pick one cause.
3. Review the top 3 owner complaints/quotes from the week.
4. Choose 3 priorities for the week (one acquisition, one activation/retention, one product fix).
5. Decide kill/continue for each active channel.
6. Update the decision log.
7. Send any promised follow-ups.

### 10.3 Red flags and first response

| Red flag | Likely cause | First response |
|---|---|---|
| Signups but no drafts | Onboarding friction, OTP, unclear value | Watch a new owner onboard; fix the first blocker. |
| Drafts but no submissions | Phone OTP, missing photos/prices, slug confusion | Call; complete it with them; check provider. |
| Approved but not public | No entitlement/expired trial/court limit | Check `/owner/subscription`; explain and fix. |
| Public but no bookings | No distribution, bad prices, no slots, staff not using it | Help place link/QR; check page; call owner. |
| Trials ending with no payment | No first value, price, trust | Interview; do not auto-charge or fake urgency. |
| Churn after 30 days | Onboarding quality, no bookings, staff turnover | Churn interview; fix top cause; consider a better ICP. |
| Support load >4 tickets/venue/week | Unclear onboarding/docs or bug | Fix docs/product; do not hire support before the flow is stable. |
| SEO indexed pages drop | Robots/canonical/entitlement issue | Check GSC coverage, robots, sitemap, `venue_is_public`. |

### 10.4 Monthly review

- Cohort retention by acquisition source (small n; state it).
- Logo churn and revenue churn (lost MRR ÷ start-of-month MRR).
- Trial-to-paid by plan/court count.
- Price objections and feature requests.
- Churn reasons coded.
- SEO content progress (live pages only).
- Referral readiness (not live until built).
- Founder time by channel; kill the worst.
- One product fix that removes a recurring support cause.

### 10.5 Simple sheet schema

**Leads:** venue, area, city, sports, courts, phone, owner, Maps URL, Instagram, current method, pain, source, ICP score, stage, next step, next date, objection, outcome, consent.

**Venues:** venue, owner, slug, plan, trial start, trial end, submitted date, approved date, public date, first booking date, first booking source, weekly bookings, review links opened, status, health notes.

**Payments:** venue, plan, period start, period end, amount, payment reference, tax treatment, received date, next reminder, notes.

**Weekly metrics:** week, leads, contacted, replies, demos, drafts, submitted, approved, public, first bookings, paying, MRR recorded, active venues, churn, support tickets, GSC impressions/clicks, top issue.

**Decisions:** date, decision, evidence, owner, revisit date.

Do not build a BI stack before this sheet is used every week.

---

## 11. Launch risks and decisions

### 11.1 Risks

| Risk | Early signal | Response |
|---|---|---|
| Launch gates not cleared | OTP/SMTP/DNS/legal not ready | Pause outbound; fix gates; do not promise dates. |
| Uncommitted/untested growth work | Powered-by, tools or analytics exist only in the working tree | Verify `git status`, tests, build and deployment before using them as proof. Do not sell them as live until they are. |
| Owners expect automatic demand | “Where are my bookings?” after 3 days | Reset expectation in the sales script; help with distribution; do not promise demand. |
| 4+ court venues hidden on Starter | Approved but not public | Court/plan check before setup; Growth or deactivate. |
| Manual billing breaks | Missed renewals, disputes | Ledger + 7/3/0 reminders; written terms; no auto-charge. |
| Review-request migration missing | Warning on the page | Hide the feature; apply migration; don’t fake data. |
| Analytics scaffold not wired | Cannot prove page/CTA/channel ROI | Use CRM + SQL; label unknowns; finish the event wiring and verify before claiming. |
| Referral programme promised too early | Owners ask for free months | Say “not live”; do not promise credits. |
| Support load | >4 tickets/venue/week | Fix onboarding/docs; narrow ICP; consider setup fee. |
| Churn after trial | No first booking | Activation push; interview; right-size plan. |
| Legal/claims issue | Unapproved testimonial/claim | Pull it; get written approval; counsel review. |
| Founder burnout | Missed visits/content | Cut to 3 channels; batch work; protect rest. |

### 11.2 Decision log template

| Date | Decision | Evidence | Owner | Revisit |
|---|---|---|---|---|
| | | | | |

Examples to log: launch cluster, price test, offer cap, channel kill, plan/court policy, referral deferral, analytics provider choice.

### 11.3 Open questions

- Which single cluster first? (Founder base + 100 ICP-fit venues.)
- Is the founder willing to do 2 onboardings/week for 6 weeks?
- Is SMS OTP available before the first visit? If not, when?
- Who is the platform admin approving venues, and what is the SLA?
- Are platform legal pages ready before the first paid booking? `[LEGAL]`
- Is the review-request migration applied in the target project?
- Is the first paying venue willing to be a reference after 30 days (with written consent)?
- What is the actual cost per venue (support time + infra + SMS/email)?
- Do 4+ court owners choose Growth or deactivate? This decides whether Growth is priced right.
- Is there real demand for annual/multi-venue, or is it a polite request?

### 11.4 If the 90-day targets are missed

Do not inflate the numbers. Diagnose the stage:

- **No leads:** lead list/ICP/geography problem.
- **No replies:** message/offer/trust problem.
- **No demos:** ask too big or wrong person.
- **No drafts:** onboarding friction or OTP/provider problem.
- **No public venues:** approval/entitlement/court-limit problem.
- **No bookings:** distribution/setup/price problem.
- **No payments:** value/price/trust problem.
- **Churn:** onboarding/outcome/staff-adoption problem.

Fix the earliest broken stage before adding channels or features. If <15 paying venues after 6 months of consistent effort, revisit the ICP/offer before building more product. `[ASSUMPTION]` This is a judgment call, not a guarantee.

---

## 12. Related documents

- [PRICING_AND_ICP.md](./PRICING_AND_ICP.md)  -  ICP, positioning, plans, offer, limits, billing.
- [PRODUCT_BRIEF.md](./PRODUCT_BRIEF.md)  -  product scope and principles.
- [LEGAL_CHECKLIST.md](./LEGAL_CHECKLIST.md)  -  India legal checklist.
- [LAUNCH_CHECKLIST.md](./LAUNCH_CHECKLIST.md)  -  credentials and go-live gates.
- [ARCHITECTURE_CONTRACTS.md](./ARCHITECTURE_CONTRACTS.md)  -  publication/entitlement, route and API contracts.
- [PROGRESS.md](./PROGRESS.md) / [STATUS_AND_HANDOFF.md](./STATUS_AND_HANDOFF.md)  -  verify current implementation status before promising a feature.

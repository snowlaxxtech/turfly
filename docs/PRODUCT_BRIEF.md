# Turfly Product Brief

Turfly is a **venue operating system and booking marketplace for Indian sports venues**. It combines:

- a public marketplace for players to discover and book verified turfs;
- a venue-owned booking website on a subdomain or verified custom domain;
- an owner console for onboarding, calendar, bookings, pricing, offers, staff, payments, reports and websites;
- a platform-admin console for approval, entitlements, domains, payments and support.

## Product principles

1. **Postgres is the source of truth** for availability, holds, prices and booking state.
2. **No booking commission by default.** Turfly earns subscription revenue; customer booking money belongs to the venue’s merchant account when online payments are enabled.
3. **Tenant isolation is non-negotiable.** Every server action and API revalidates session, venue scope and permission. RLS is defence in depth.
4. **Honest states only.** No fake reviews, no simulated payments, no claiming WhatsApp delivery, and no empty dashboard theatre.
5. **Mobile-first owner operations.** Reception-desk use at 360 px, 44 px tap targets, calendar/agenda first.
6. **Discoverability is part of the product.** Every public venue has unique metadata, JSON-LD, a sitemap and an LLM-readable index on its own hostname.
7. **Credentials are boundaries, not excuses.** Provider-backed flows are gated and documented; they never fake success.

## Primary journeys

- Player: discover → check live availability → choose slot → guest/customer details → pay-at-venue or enabled online payment → confirmation/pass.
- Owner: sign up → verify mobile → business/venue onboarding → reserve slug → configure courts/hours/pricing/branding → submit/publish → operate calendar, bookings, staff, payments and review requests.
- Platform admin: approve venues, manage plans/subscriptions/domains, investigate payments and support owners.

## Current implementation status

The authoritative feature and test status lives in `docs/PROGRESS.md`. External setup steps and credential blockers live in `docs/EXTERNAL_SETUP.md`.

## Non-goals in this release

- Acting as an unapproved payment aggregator.
- Fabricating Google reviews or gating reviews by sentiment.
- Automatic WhatsApp Business sending without approved templates and opt-in.
- Selling owner bank credentials or payment-provider API keys.

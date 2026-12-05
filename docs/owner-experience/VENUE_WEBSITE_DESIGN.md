# Venue website design

> Historical design and audit note: this file predates later owner operations, permission, theming and onboarding work. Status tables and gap lists may be out of date. Current status is in `docs/PROGRESS.md` and `docs/STATUS_AND_HANDOFF.md`.

Every venue uses one Next.js template at `/t/[slug]`. The documented
`/venues/[slug]` alias directory exists but contains no route, so only
`/t/[slug]` renders. Subdomains and verified custom domains rewrite to that
route. There is no per-venue deployment or generated HTML file.

Legend: **IT** implemented · **CR** credentials required · **DNS** manual
DNS/provider approval · **NI** not implemented.

## Rendered sections

| Section | Content | State |
|---|---|---|
| Header | Turfly logo, “All turfs”, Book a slot | **IT** |
| Venue heading | City, verified badge, sports, name, locality, rating, price | **IT** |
| Gallery | Cover plus up to 12 gallery URLs; lightbox, prev/next | **IT** |
| Availability | Court selector strip and date-aware calendar | **IT** |
| Tabs | Overview, Courts & hours, Reviews, Policies | **IT** |
| About | Description and amenity grid | **IT** |
| Courts | Name, sports, session length | **IT** |
| Hours | Weekly opening hours | **IT** |
| Reviews | Verified reviews and owner replies; honest empty state | **IT** |
| Policies | Cancellation and rain policy | **IT** |
| Booking | Slot picker, details, coupon, pay-at-venue/online | **IT** |
| Contact | Phone, Maps link, WhatsApp share, address | **IT** |
| Footer | Turfly marketplace footer | **IT** |
| Mobile CTA | Sticky price and “Pick a slot” | **IT** |

Ratings come from `reviews`; a new venue shows “New” until real reviews exist.
No fabricated testimonials or AI imagery are used.

## Responsive behaviour

The page is mobile-first at the component level: stacked heading, full-width
gallery, horizontally scrollable tabs and slot strips, sticky bottom CTA below
`lg`. Desktop uses a two-column content/aside layout with a sticky booking card.
Images are lazy-loaded except the cover, via plain `<img>`; Next image
optimisation is not used.

Known issues: the sticky mobile bar and booking widget can duplicate primary
CTAs; long venue names truncate; the gallery has no swipe gesture; the
availability strip is horizontally scrollable without visible affordance.

## Draft and published rendering

**IT (visibility) / NI (versioning).** `getPublicVenueBySlug` reads the
`public_venues` view, which filters through `venue_is_public`. If that returns
nothing, it tries the base `venues` table; RLS only reveals the row to a member,
admin, or entitled owner. That path sets `preview=true`.

Preview behaviour:

- A “Staff preview” banner explains that the venue is not public.
- The availability calendar and booking widget are hidden.
- Reviews, gallery and public fields still render.
- No public booking RPC is reachable for an unpublic venue; the confirmation
  RPC re-checks `venue_is_public`.

There is no separate draft/published website configuration. Owner edits write
directly to the live `venues` row. A published venue therefore shows edits the
moment they are saved, before any review or publish action. A true draft-vs-
published version table is **NI**.

## Branding inputs and what renders

Owners can save `logo_url`, `theme_color`, `seo_title`, `seo_description`,
`social_links`, cover, gallery, amenities and WhatsApp greeting. Current rendering:

- Cover and gallery: rendered.
- Amenities, sports, hours, policies: rendered.
- Logo: **not rendered**; the header always shows Turfly.
- Theme colour: **not applied**; the page uses global forest/lime tokens.
- Social links: **not rendered**.
- SEO title/description: **not used** by `generateMetadata`.
- WhatsApp greeting: used for share text.

An unwired scaffold, `lib/venue-theme.ts` plus `VenueThemeScope`, defines three
presets, contrast checking, section visibility and layout variants, but the
public page and website editor do not import them. Treat it as preparation, not
a live feature. Do not tell owners their logo/theme is live.

## SEO and Open Graph

Current `generateMetadata`:

- title: `“<venue name>  -  <locality>, <city>”`;
- description: tagline or first 150 characters of about;
- canonical: `/t/<slug>`;
- robots: `noindex,nofollow` for member previews, indexable otherwise.

Missing (**NI**): per-venue Open Graph title/description/image, Twitter image,
JSON-LD `SportsActivityLocation`, sitemap, robots policy for tenant hosts,
venue-specific favicon, and canonical host matching the subdomain. The global
root layout supplies a generic OG title and no image.

## Performance and safety

Public availability comes from the `public_venue_day` SECURITY DEFINER RPC and
contains no customer PII. Booking confirmations re-check publication and price
server-side. Images are owner-supplied URLs or Supabase Storage URLs; the
Storage bucket is public, so draft uploads are accessible by URL before
publication. That conflicts with the “draft media stays private” requirement
(**NI**).

## Required before calling the site “custom”

1. Render logo, social links and saved SEO fields.
2. Apply a curated theme and validated accent.
3. Generate per-venue OG metadata and JSON-LD.
4. Add versioned draft/published configuration.
5. Restrict draft media or use signed URLs.
6. Add sitemap/robots and canonical host handling.

# Branding and theme system

> Historical design and audit note: this file predates later owner operations, permission, theming and onboarding work. Status tables and gap lists may be out of date. Current status is in `docs/PROGRESS.md` and `docs/STATUS_AND_HANDOFF.md`.

The master specification asks for three curated themes, a controlled accent,
logo/hero/gallery management, accessible contrast and section visibility. A
theme scaffold now exists in `web/src/lib/venue-theme.ts` and
`VenueThemeScope.tsx`, but no public page or owner editor imports it. The live
product still renders only cover, gallery and global Turfly tokens.

Legend: **IT** implemented · **CR** credentials required · **DNS** manual
DNS/provider approval · **NI** not implemented.

## Current implementation

| Field | Storage | Owner UI | Public render |
|---|---|---|---|
| Cover image | `venues.cover_image` | Photos, URL or upload | **IT** |
| Gallery | `venues.gallery_images[]` | Up to 12, add/remove | **IT** |
| Logo | `venues.logo_url` | Website form URL | **NI** |
| Theme colour | `venues.theme_color` | Website form hex | **NI** |
| SEO title/description | `venues.seo_*` | Website form | **NI** |
| Social links | `venues.social_links` | Website form | **NI** |
| Amenities | `venues.amenities` | Wizard chips | **IT** |
| Theme/section library | `lib/venue-theme.ts` | None | **NI (unwired)** |

`updateVenueWebsite` validates the theme colour with `^#[0-9a-fA-F]{6}$` and
stores arbitrary strings for URLs. It does not call the new parser. The public
page still uses Turfly’s forest/lime tokens.

## Three themes (library IT, rendering NI)

| Theme | Intent | Background | Surface | Accent | Text |
|---|---|---|---|---|---|
| Field Green | Default, natural daylight | Forest 950 | White | Muted lime | Ink |
| Midnight Arena | Cinematic night match | Charcoal navy | Raised charcoal | Restrained lime | Off-white |
| Clean Court | Minimal premium | Off-white | White | Court colour | Dark ink |

These three presets are defined with concrete hex tokens in the scaffold. They
do not reach the browser until the public renderer and editor are wired. Owners
must eventually choose a preset, not arbitrary layout CSS.

## Accent validation and contrast

**IT (parser) / NI (saved and enforced).** The scaffold normalises hex, computes
relative luminance, requires 4.5:1 against accent foreground and theme
background/card, and falls back to the preset accent. `updateVenueWebsite` and
the public page do not call it yet. Required end-to-end rules:

1. Accept only `#RRGGBB` after normalisation. No named colours, CSS functions,
   gradients, alpha channels, or HTML.
2. Convert sRGB channels to relative luminance and compute WCAG contrast.
3. Require at least 4.5:1 for normal text and 3:1 for large text, icons, focus
   rings and UI boundaries.
4. Derive hover/active states; do not trust an owner-supplied hover colour.
5. Reject combinations that fail; show the measured ratio and a safe fallback.
6. Store the chosen preset, accent, and a validation version. Revalidate on
   theme migration.
7. Never use the accent as the only status signal. Booking status keeps its
   own labels and icons.

The server must repeat validation. A green preview is not proof of safety.

## Logo, hero and gallery

**IT (upload) / NI (workflow).** `PhotoManager` uploads images to
`venue-images/{venue_id}/<uuid>.<ext>` through the browser Supabase client.
It accepts image MIME types up to 5 MB, stores a public URL, caps the gallery at
12, supports remove and cover selection, and allows pasted HTTPS URLs.

Missing:

- drag-and-drop, reorder, focal-point crop, camera capture;
- upload progress/retry UI beyond text notices;
- per-image alt text and dimension validation;
- server-side MIME verification beyond storage policy;
- a private draft bucket; the bucket is currently public-read;
- logo upload, transparent-logo checks, or logo fallback rendering;
- hero focal point or separate mobile hero crop.

The scaffold can parse `logoUrl`, `heroImage`, `gallery`, social URLs and a
layout variant, but nothing consumes those values. An owner can save a logo URL
today; players will not see it.

## Section visibility

**NI (scaffold only).** The library parses an allowlist of `hero`, `highlights`,
`gallery`, `about`, `courts`, `availability`, `reviews`, `location`, `contact`.
There is no database column, editor, or renderer switch. A future field must be
validated JSONB, default all true, and render only allowlisted keys. Booking and
contact should not be hideable on a public venue. Never accept section HTML.

## Live preview

**NI.** The owner website page shows data fields, QR, link and custom-domain
request; it does not show a desktop/mobile visual preview. The public page can
be opened in a new tab, but it reflects saved data immediately, including edits
to an already-public venue. A true preview needs draft/published versions.

## Security and limits

Current `updateVenueWebsite` shape-checks only the theme colour; other URL
fields are stored as strings. The following is the required target policy:

- No CSS, HTML, JavaScript, font URLs, or arbitrary scripts from owners.
- Validate all URLs with an allowlist of `https`.
- Keep service-role keys and provider credentials out of the browser.
- Keep storage tenant-scoped and enforce membership on upload/update/delete.
- Do not cache private media in a service worker.
- Audit theme, logo and gallery changes once versioning exists.

## Acceptance for this subsystem

- Three presets render identically across desktop and mobile.
- Every accent/CTA pair passes the declared contrast thresholds.
- Logo appears in header and footer with a text fallback.
- Hero has desktop/mobile focal points and no layout shift.
- Gallery reorder/cover/remove persists and is tenant-safe.
- Section visibility hides only allowlisted sections.
- Draft edits never appear publicly before publish.
- Uploaded draft media is not anonymously reachable.

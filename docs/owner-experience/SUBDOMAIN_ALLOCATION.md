# Subdomain allocation and routing

> Historical design and audit note: this file predates later owner operations, permission, theming and onboarding work. Status tables and gap lists may be out of date. Current status is in `docs/PROGRESS.md` and `docs/STATUS_AND_HANDOFF.md`.

A venue is addressed as `<slug>.<ROOT_DOMAIN>` in production and `/t/<slug>`
in local development. Routing is implemented in `web/src/middleware.ts`;
slug rules are in `web/src/lib/slug.ts`; persistence is `venues.slug` plus
`reserved_slugs`.

Legend: **IT** implemented · **CR** credentials required · **DNS** manual
DNS/provider approval · **NI** not implemented.

## Current lifecycle

The requested AVAILABLE/RESERVED/PENDING_APPROVAL/ACTIVE/SUSPENDED/
RELEASE_PENDING/RELEASED state machine is **NI**. Current states are derived:

| Requested state | Current equivalent | Notes |
|---|---|---|
| AVAILABLE | No row returns for the slug | App check only |
| RESERVED | `venues` row, `status='draft'` | Unique slug; no expiry |
| PENDING_APPROVAL | `status='pending_review'` | Submitted via settings |
| ACTIVE | `approved` and `venue_is_public()` | Entitlement also required |
| SUSPENDED | venue `suspended` or entitlement false | Public view returns none |
| RELEASE_PENDING | none | **NI** |
| RELEASED | none | Archived venues keep their slug |

There is no reservation expiry, no release job, and no audit record dedicated
to slug changes. Archiving does not free the slug for reuse.

## Name rules

Client and server use lowercase letters, digits and single hyphens, 3-60
characters, with no leading/trailing hyphen. The unique constraint on
`venues.slug` is case-sensitive but the UI lowercases input.

Reserved names are stored in `public.reserved_slugs` and enforced by the
`venues_guard_member_changes` trigger:

```text
www admin api auth app mail ftp localhost staging dev test dashboard
static cdn status docs turfly support help login signup account owner
```

`middleware.ts` keeps a smaller edge list and rejects the same core names.
The two lists can drift; the database trigger is authoritative. Do not add a
name to only one list.

## Availability and reservation

**IT (basic) / NI (reservation).** The wizard performs one `SELECT` against
`venues` and shows a generic “taken” error. Insert relies on the unique
constraint, so concurrent claims cannot both succeed. This is atomic uniqueness,
not an expiring reservation.

Missing behaviour:

- debounced server availability endpoint;
- alternative suggestions (`slug-city`, `slug-arena`, numeric suffix);
- explicit confirmation before reserving;
- reservation TTL and safe release;
- separating “reserved” from “draft venue”;
- preventing a draft owner from holding a desirable slug indefinitely.

## DNS, wildcard and TLS

**DNS / CR.** Middleware reads `ROOT_DOMAIN` (or `NEXT_PUBLIC_ROOT_DOMAIN`) and
extracts exactly one leading label. Required infrastructure:

1. Wildcard DNS `*.ROOT_DOMAIN` pointing at the deployment.
2. TLS certificate covering the wildcard host.
3. `ROOT_DOMAIN` and `NEXT_PUBLIC_APP_URL` set in the host environment.
4. Root domain itself serving the marketplace, not a tenant.

If `ROOT_DOMAIN` is absent, the fallback treats the full request host as the
root, so no leading tenant label is extracted and subdomain routing is
effectively disabled. Local development should use `/t/[slug]` and leave the
root domain empty.

Unknown tenant hosts rewrite to `/t/<slug>`; an unknown or unpublished venue
returns 404. Suspended venues also become unavailable through the public view.

## Custom domains

**IT / DNS.** Owners can request a custom domain from Website. The row is
`venue_domains` with `pending | verified | rejected`, a verification token and
a unique domain. A platform admin verifies it; middleware calls
`resolve_venue_domain` only for verified rows.

Limitations:

- No automatic DNS record creation or certificate issuance.
- Verification is manual by a platform admin.
- Custom-domain routing rewrites only `/`; deeper paths are not remapped.
- A verified domain still cannot bypass `venue_is_public`.
- The public read policy exposes verified domain rows; avoid adding sensitive
  verification metadata to that projection.

## Canonical and redirect rules

**IT (partial).** Venue metadata sets canonical `/t/<slug>` with
`NEXT_PUBLIC_APP_URL` as `metadataBase`. Thus a subdomain page declares the
root `/t/<slug>` URL as canonical rather than itself.

Current rules:

- Root path `/` on a tenant host rewrites to `/t/<slug>`.
- Other paths append to `/t/<slug>/...`; nested routes are scarce.
- Reserved tenant hosts return 404 at `/`.
- Custom domains rewrite `/` only.
- No HTTP redirect from subdomain to `/t/<slug>` or vice versa.
- No old-to-new slug redirect, audit event, or sitemap update exists.
- Owners cannot change a published slug in the UI; direct DB changes would
  break links without a redirect.

## Slug change policy to implement

If published-slug changes are allowed later: require explicit confirmation,
check and reserve the new slug atomically, keep an alias row for the old slug,
301 redirect both host forms, update canonical/OG/sitemap, and audit the actor.
Until then, treat slugs as immutable after approval.

## Verification checklist

- `dig` proves wildcard resolution before claiming subdomains work.
- Certificate covers the wildcard host.
- Root domain still loads the marketplace.
- Unknown host returns 404, not the marketplace.
- A draft creator can preview only through membership, not anonymously.
- Reserved names fail at the database, not only in the browser.
- No tenant response leaks another venue's data.

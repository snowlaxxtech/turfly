# Eight-step onboarding

The onboarding flow now has eight steps, backed by server-side drafts. The step definitions live in `web/src/lib/onboarding/steps.ts`; the UI and server actions live in `web/src/components/owner/OnboardingWizard.tsx` and `web/src/app/owner/onboarding/actions.ts`.

Legend: **IT** implemented; **CR** credentials required; **DNS** manual DNS or provider approval; **NI** not implemented.

## Current steps

| Step | ID | Screen and purpose | State |
|---|---|---|---|
| 1 | `business` | Business profile: owner name, business name, type and contact details | **IT** |
| 2 | `venue` | Venue basics: name, category, description, contact and social links | **IT** |
| 3 | `location` | Address, Google Maps link or coordinates, map pin confirmation | **IT** |
| 4 | `website` | Subdomain availability check and reservation with an expiry | **IT** |
| 5 | `courts` | Sports, courts and weekly opening hours | **IT** |
| 6 | `pricing` | Weekday/weekend prices, duration, cancellation and policy fields | **IT** |
| 7 | `branding` | Cover, gallery, logo, amenities, theme and preview | **IT** |
| 8 | `publish` | Summary, declarations, payment setup and submit for review | **IT** |

## Drafts and resume

- `venue_onboarding_drafts` persists the partial payload and the current step.
- Each step saves through `saveOnboardingDraft`; a refresh resumes by user id instead of losing the form.
- The venue row is created during the location step through `ensureOnboardingVenue`, then updated by later steps.
- `reserve_venue_slug` reserves the address with an expiry; final submission checks that the reserved slug is attached to the venue.
- `finalizeOnboarding` is idempotent for an already submitted venue and returns an explicit error for a missing or changed draft.

## Validation and errors

- Server actions validate with Zod before any write; client validation mirrors the required fields.
- Step 3 requires a confirmed map pin. A Google Maps URL or coordinates are accepted; the app never guesses a location.
- Slug checks reject reserved words and invalid characters; the database unique constraint remains the final race guard.
- Court, hour and price fields have server-side bounds; booking totals are always recalculated on the server.
- Errors are returned as a message the owner can act on. The wizard preserves entered values when a step fails.

## Publication truth

Creating a draft never makes a venue public. Public visibility still requires approval, an active subscription entitlement and courts within the plan limit (`venue_is_public`). Step 8 submits the venue for review; it does not publish it.

## Remaining external steps

- Mandatory owner mobile verification needs an SMS provider configured in Supabase Auth.
- Google sign-in needs the Google provider enabled in Supabase and `NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED=true`.
- SMTP must be configured for verification and reset email delivery.
- Terms, privacy and cancellation wording need legal review before launch.
- Authenticated owner E2E needs real test accounts; four Playwright specs skip without them.

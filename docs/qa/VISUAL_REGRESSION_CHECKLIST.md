# Visual regression checklist

Scope: the six marketing template previews, the public sample venue sections,
and (after phase2 merges) the real venue-site renderer.

## Baseline matrix

| Axis | Values |
|---|---|
| Templates | `stadium`, `fresh`, `type`, `pop`, `minimal`, `classic` |
| Widths | 360, 390, 768, 1280 |
| Schemes | light, dark |
| Browsers | Chromium (win32 locally, Linux in CI) |
| Expected marketing baselines | 48 |

Baseline folder:
`web/e2e/venue-templates.spec.ts-snapshots/`.

Naming: `<template>-<scheme>-<width>-chromium-<platform>.png`.

Renderer baselines use the `renderer-` prefix and are generated only when
`E2E_VENUE_SITE_TEMPLATES` points at the merged renderer. See
`docs/qa/QA_INTEGRATION_EXPECTATIONS.md`.

## Commands

From `web/`:

```bash
# Verify the current marketing baselines
npx playwright test e2e/venue-templates.spec.ts --project=chromium

# Regenerate after an intentional visual change
npx playwright test e2e/venue-templates.spec.ts --project=chromium --update-snapshots

# Check that all 48 expected files exist
node scripts/qa-visual-baselines.mjs

# Section rendering and sample venue checks
npx playwright test e2e/venue-sections.spec.ts --project=chromium

# Five-step onboarding (needs owner credentials)
npx playwright test e2e/onboarding-five-step.spec.ts --project=chromium
```

## Review process

1. Run the verification command without `--update-snapshots`.
2. Open the Playwright HTML report or the diff images in `test-results/`.
3. Confirm every changed baseline is intentional and belongs to the branch
   under review. Do not update baselines to make an unrelated failure pass.
4. Check the template identity signals in the table below.
5. Check light and dark separately. A baseline passing in one scheme does not
   approve the other.
6. Record the approval in the PR or commit message.

## Template identity signals

| Template | Must remain visible | Must not happen |
|---|---|---|
| `stadium` | Dark night hero, floodlit football label, lime accent, slot strip | Lime accent applied to the whole marketing page |
| `fresh` | Rounded green hero, italic editorial word, date strip | Copy overflow at 360px |
| `type` | Oversized display type, image block, open-now chips | Headline clipped or split across the viewport |
| `pop` | Blue header, date numeral, orange slot card | Orange used as a global primary |
| `minimal` | Quiet rows, thin rules, restrained button | Dense card stack or heavy shadows |
| `classic` | Serif heritage heading, table rows, clay accent | Table columns colliding at 360px |

## Section checklist (public sample and future renderer)

- [ ] Exactly one visible `h1`.
- [ ] No horizontal scroll at 360, 390, 768 or 1280.
- [ ] No text clipped by fixed heights or hidden overflow.
- [ ] Hidden sections are absent, not merely invisible.
- [ ] Empty states are honest: no invented reviews, ratings, bookings or counts.
- [ ] Prices use INR formatting and the server price is the only displayed price.
- [ ] Primary and secondary CTAs remain distinguishable in both schemes.
- [ ] Mobile controls are at least 44px high.
- [ ] Focus rings are visible on links, buttons, tabs and form fields.
- [ ] Reduced motion leaves all content visible.
- [ ] Images keep an `alt` attribute. Decorative images may use an empty alt.
- [ ] Dark mode keeps text contrast and border contrast.
- [ ] The "Powered by Turfly" marker remains on sample and venue previews.
- [ ] Preview or sample data is labelled and noindex where required.

## Booking widget visual checks

- [ ] Available, held, booked, blocked and past slots are visually distinct.
- [ ] Held and booked slots are disabled and labelled, not just styled.
- [ ] Peak rate and unavailable labels are visible without hover.
- [ ] The 10-minute hold message is visible before a slot is selected.
- [ ] The submit button shows a loading state and cannot be pressed twice.
- [ ] A conflict error is announced and the form remains usable.

## Current gaps

- The phase2 renderer and section components are not merged. The renderer matrix
  is skipped until `E2E_VENUE_SITE_TEMPLATES` is configured.
- The phase4 five-step wizard is not merged. Its screenshots are test artifacts,
  not committed baselines.
- Baselines are Chromium on win32. Add Linux baselines in CI before making the
  screenshot job required.
- The sample venue page has no theme control, so its dark check applies the
  `dark` class directly. The marketing template matrix exercises the real theme
  control.

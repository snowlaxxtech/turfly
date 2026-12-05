# QA integration expectations (qa/visual)

This branch adds QA assets only. It is based on `main` before the phase2 and
phase4 branches are merged, so the tests below run in three states:

1. Passing now: marketing six-template preview, sample venue sections,
   config validation, static booking invariants and mocked booking races.
2. Skipped now, unskipped by the phase2 merge: real venue-site schema and
   renderer matrix.
3. Skipped now, unskipped by the phase4 merge and test credentials: five-step
   onboarding.

No test uses real customer data or secrets. All fixtures are fictional QA data.

## Six template IDs

The canonical list lives in `web/e2e/helpers/visual-contract.ts` and mirrors
`web/src/components/marketing/TemplateDemo.tsx`:

| ID | Direction | Default scheme |
|---|---|---|
| `stadium` | Stadium Night | dark |
| `fresh` | Fresh Pitch | light |
| `type` | Big Type | light |
| `pop` | Court Pop | light |
| `minimal` | Minimal Clean | light |
| `classic` | Classic Cricket | light |

The visual matrix is 6 templates x 4 widths (360, 390, 768, 1280) x 2 schemes
(light, dark) = 48 baselines.

## Expected phase2 contract

When `phase2/schema`, `phase2/sections` and `phase2/render` are merged:

- `web/src/lib/venue-site/templates.ts` exports the six template descriptors
  with the IDs above.
- `web/src/lib/venue-site/registry.ts` maps every template ID to its section
  renderers, with no missing or duplicate IDs.
- `web/src/lib/venue-site/schema.ts` exports a parse or safeParse function that
  rejects unknown template IDs, unknown section keys, unsafe URLs, overlong
  copy and missing required sections.
- Section components render only sections enabled by the saved config. An empty
  or hidden section is not rendered, and no fabricated reviews, ratings or
  statistics appear.
- The renderer emits one visible `h1`, a `data-venue-template="<id>"` marker,
  and theme markers already used by `VenueThemeScope`
  (`data-venue-theme`, `data-venue-mode`). The `main` element is stable enough
  for screenshots.
- Preview and public renderers share the same section contract. A preview-only
  route is acceptable for the QA matrix.

The gated renderer matrix in `web/e2e/venue-templates.spec.ts` reads a JSON map
from `E2E_VENUE_SITE_TEMPLATES`. Each value must be a path on the test origin
and must contain a `{scheme}` placeholder:

```bash
E2E_VENUE_SITE_TEMPLATES='{"stadium":"/preview/turf?template=stadium&scheme={scheme}","fresh":"/preview/turf?template=fresh&scheme={scheme}","type":"/preview/turf?template=type&scheme={scheme}","pop":"/preview/turf?template=pop&scheme={scheme}","minimal":"/preview/turf?template=minimal&scheme={scheme}","classic":"/preview/turf?template=classic&scheme={scheme}"}' \
  npx playwright test e2e/venue-templates.spec.ts --project=chromium
```

Renderer screenshots use the `renderer-` prefix so they never collide with the
marketing baselines. Generate them only after the renderer contract is stable:

```bash
npx playwright test e2e/venue-templates.spec.ts --project=chromium --update-snapshots
```

The skipped placeholder in `web/src/lib/qa/venue-site-contract.test.ts` is the
place to add direct import assertions once the schema module exists.

## Expected phase4 five-step contract

When `phase4/flow` and `phase4/preview` are merged:

- `web/src/lib/onboarding/steps.ts` exports `ONBOARDING_STEP_COUNT = 5`.
- `ONBOARDING_STEPS` has five entries numbered 1 to 5 with unique IDs and
  labels. The last step is the review or publish step.
- The wizard shows `Step N of 5`, keeps the draft status visible (loaded, saving,
  saved), and resumes the same step after refresh.
- Publish remains blocked until the earlier steps and declarations pass. Phone
  verification still gates submission.
- The wizard remains usable at 390px and 1280px with no horizontal overflow.

The unit tests in `web/src/lib/qa/onboarding-five-step.test.ts` detect the step
count at runtime. They run automatically when the count becomes 5. The Playwright
spec needs owner credentials:

```bash
E2E_OWNER_EMAIL='qa-owner@example.test' \
E2E_OWNER_PASSWORD='<test-account-password>' \
npx playwright test e2e/onboarding-five-step.spec.ts --project=chromium
```

Set `E2E_ONBOARDING_DRAFT_READY=1` only when the test owner has a filled draft
that can walk all five steps. Screenshots are written to Playwright test output,
not committed as baselines, because the authenticated route depends on external
account state.

## Double-booking and concurrency assumptions

The runnable checks are split into two layers:

- `web/src/lib/qa/booking-invariants.test.ts` reads the migrations and asserts
  the GiST exclusion constraints, the advisory lock, the 10-minute hold, the
  confirmation recheck and the no-PII availability payload.
- `web/e2e/booking-concurrency.spec.ts` mocks the booking API to prove that the
  submit control locks while a request is in flight and that a second client
  sees a conflict without losing the form. It never writes to Postgres.

A guarded runtime test is skipped by default. It needs a disposable
non-production project, a future slot and two concurrent hold requests:

```bash
E2E_ALLOW_BOOKING_WRITES=1 \
E2E_CONCURRENCY_HOLD_JSON='{"slug":"qa-venue","court_id":"00000000-0000-4000-8000-000000000000","sport_slug":"football-5","date":"2030-01-01","start_time":"18:00","duration_minutes":60}' \
E2E_CONCURRENCY_ALLOWED_HOSTS='localhost,127.0.0.1' \
npx playwright test e2e/booking-concurrency.spec.ts --project=chromium
```

The test expects one `201` and one `409`. It creates two holds and no bookings.
Holds expire after ten minutes. Never run it against production.

## Skip matrix

| Test | Skips until |
|---|---|
| `venue-templates.spec.ts` renderer block | `E2E_VENUE_SITE_TEMPLATES` is set |
| `venue-site-contract.test.ts` phase2 placeholder | schema branch is merged and the placeholder is replaced |
| `onboarding-five-step.test.ts` five-step block | `ONBOARDING_STEP_COUNT` is 5 |
| `onboarding-five-step.spec.ts` authenticated block | owner test credentials exist |
| onboarding full walk | `E2E_ONBOARDING_DRAFT_READY=1` and a filled draft |
| booking runtime concurrency | write opt-in and hold JSON exist |
| booking static concurrency placeholder | replaced by a database-backed test harness |

## Known gaps

- No real venue-site renderer or section component exists on this branch, so
  section tests use the current production sample venue and the theme scope.
- Onboarding screenshots are artifacts, not visual baselines.
- Visual baselines are Chromium on win32 only. Add Linux baselines in CI before
  making the screenshot check required there.
- The mocked booking tests verify the client contract, not PostgreSQL inventory.
  The guarded runtime test is the only real race check.

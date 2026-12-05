# Turfly Playwright checks

Run from `web/`:

```bash
npm run test:e2e
```

By default `scripts/e2e-dev-server.mjs` probes the configured Supabase project
for a public venue. If one exists, Playwright uses live data. If the project has
no public venue, the script starts a local Supabase REST fixture with one
approved venue (`gamepoint-arena`) so venue pages render deterministically.

`booking-picker.spec.ts` always mocks `/api/slots` with `page.route`. Slot data
never touches Postgres, and the booking POST is mocked as a client contract
check. These tests verify picker states, labels, validation and errors, not real
inventory or payment settlement.

Set `E2E_VENUE_SLUG` to run the venue-page specs against a specific live venue.
Set `E2E_BASE_URL` to reuse an already-running server; Playwright then skips its
own `webServer`.

The performance report is separate and needs no browser:

```bash
node scripts/check-web-perf.mjs http://localhost:3000
node scripts/check-web-perf.mjs http://localhost:3000 --strict
```

## QA visual and concurrency assets

- `venue-templates.spec.ts` captures the six marketing template previews at
  360, 390, 768 and 1280 px in light and dark. It also contains a gated renderer
  matrix for the phase2 venue-site renderer.
- `venue-sections.spec.ts` checks the sample venue sections for overflow, honest
  empty states, touch targets and dark-class rendering.
- `onboarding-five-step.spec.ts` checks the protected onboarding route and runs
  the authenticated five-step walk when owner credentials exist.
- `booking-concurrency.spec.ts` checks the mocked double-submit and conflict
  contract. A guarded runtime race test is skipped unless booking writes are
  explicitly enabled on a disposable project.
- `node scripts/qa-visual-baselines.mjs` verifies the 48 marketing baselines.

Contract details and environment variables:
`docs/qa/QA_INTEGRATION_EXPECTATIONS.md`.
Review checklist: `docs/qa/VISUAL_REGRESSION_CHECKLIST.md`.

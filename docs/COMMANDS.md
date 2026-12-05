# Commands

Run all commands from `web/` unless noted.

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Next.js app on port 3000 |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run typecheck` | TypeScript check with no emit |
| `npm run lint` | Next.js ESLint check |
| `npm run check:copy` | Reject em dashes, en dashes, mojibake and banned marketing phrases in `web/src` |
| `npm test -- --run` | Vitest unit and route tests |
| `npm run test:e2e` | Playwright public journeys, desktop and mobile |
| `npm run db:migrate` | Apply forward-only migrations; requires `SUPABASE_DB_URL` |
| `node scripts/db-smoke.cjs` | Live database smoke checks; requires `SUPABASE_DB_URL` |

CI runs install, typecheck, lint, copy check, unit tests and build on every push to `main`. A separate Security workflow runs gitleaks and a production dependency audit.

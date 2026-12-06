# Matchday White & Navy-Turf Redesign Implementation Plan

> **For agentic workers:** Execute task-by-task, verifying tokens, copy lint, security, Vitest, and Next.js production build after implementation.

**Goal:** Deliver BookTurfly's approved Matchday White & Navy-Turf redesign, fixing every visual, contrast, responsiveness, demo media, 2-step Owner Terms, and copy-humanization defect reported across the 7 user screenshots.

**Architecture:** Semantic CSS design tokens in `globals.css` (`:root`, `.dark`, `ds-v2`) with `ThemeProvider` defaulting to `light` + user toggle, zero hardcoded cream overrides on public pages, real turf/sports photography in `demo-presets.ts`, a dedicated single-row 8-template desktop switcher in `DemoWebsiteStudio.tsx`, an opaque route-aware `CookieConsentBanner.tsx`, and a 2-step Next/Back `OwnerTermsGate.tsx`.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v3, `next-themes`, Lucide icons, Vitest.

## Global Constraints
- Pass `npm run typecheck`, `npm run lint`, `npm run check:copy` (no em/en dashes or hype words), `npm run check:design` (40 tokens, 32 AA pairs >= 4.5:1), `npm run check:security --bundle`, `npm run check:seo` (8/8), `npm test -- --run`, and `npm run build`.
- Preserve 44px minimum mobile touch targets, iOS 16px anti-zoom, `viewportFit: 'cover'`, and 100% `BookTurfly` one-word brand consistency.

---

### Tasks
- [ ] **Task 1:** Apply Matchday White & Navy-Turf tokens in `web/src/app/globals.css`, default `ThemeProvider` to `light` in `web/src/components/providers.tsx`, update `themeColor` in `web/src/app/layout.tsx`, and fix `TurflyLogo` + `PublicNavbar` (with visible Theme Toggle & crisp contrast) in `web/src/components/common/Chrome.tsx`.
- [ ] **Task 2:** Fix `web/src/components/consent/CookieConsentBanner.tsx` (opaque `bg-card`, crisp contrast, suppressed on `/login`, `/signup`, `/owner/login`, `/owner/signup`, `/owner/terms`, `/checkout`, `/b/`, `/pass/`) and redesign `web/src/components/owner/terms/OwnerTermsGate.tsx` into a 2-step `Next` / `Back` / `Accept` flow across Light & Dark themes.
- [ ] **Task 3:** Upgrade `web/src/components/demo-website/DemoWebsiteStudio.tsx` (remove `Sample` badge, fit all 8 templates cleanly in 1 line on desktop, zero mobile clipping) and replace all SVG placeholders in `web/src/components/demo-website/demo-presets.ts` with real turf/sports photography.
- [ ] **Task 4:** Humanize copy & eliminate repeated fintech jargon on `web/src/app/page.tsx`, `web/src/components/home/LiveTurfSitePreview.tsx` (lift 40-char cap to 80, smart word-boundary hyphenated subdomains up to 48 chars, responsive 320px+ phone layout), `web/src/components/home/HomePricingSavings.tsx`, and `web/src/components/home/OwnerConsolePeek.tsx`; convert hardcoded `bg-[#F7F5F0]` across public pages to semantic `bg-background` / `bg-card` / `text-foreground` / `text-primary`.
- [ ] **Task 5:** Add regression tests in `web/src/lib/design/redesign-quality.test.ts`, run all checks + Vitest + production build + bundle security audit, and commit cleanly to `prod-main`.

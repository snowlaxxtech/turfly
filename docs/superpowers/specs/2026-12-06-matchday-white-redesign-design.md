# Matchday White & Navy-Turf Redesign Spec

**Date:** 2026-12-06
**Status:** Approved by user

## 1. Goals
Replace hardcoded cream/mint mismatches and AI-sounding boilerplate with a cohesive, high-contrast **Matchday White & Navy-Turf** palette across Light (default) and Dark modes, fix all 7 visual/UX bugs reported in user screenshots, upgrade `/demo-website` with real turf photography and an unclipped 8-template desktop bar, redesign Owner Terms into a clean 2-step flow, and humanize copy across `/` and public pages.

## 2. Visual System — Matchday White & Navy-Turf
- **Default theme:** `light` (`ThemeProvider defaultTheme="light" enableSystem={false}` so first-time visitors always land on crisp Matchday White, with a clean Light/Dark switch in the navbar and footer).
- **Light tokens:**
  - Canvas `--background`: `#F8FAFC` (`210 40% 98%`)
  - Card `--card`: `#FFFFFF` (`0 0% 100%`)
  - Soft surface `--secondary` / `--muted`: `#F1F5F9` (`210 40% 96%`)
  - Border `--border`: `#DCE3EC` (`214 30% 89%`)
  - Primary ink `--foreground`: `#0F172A` (`222 47% 11%`)
  - Muted ink `--muted-foreground`: `#475569` (`215 19% 35%`)
  - Primary CTA `--primary`: `#15803D` (`142 71% 29%`), `--primary-foreground`: `#FFFFFF`
  - Accent `--accent`: `#1E3A5F` (`214 52% 25%`) / soft highlight, high-contrast pairs `>= 4.5:1` WCAG AA in both light and dark scopes.
- **Dark tokens:**
  - Canvas `--background`: `#0A101B` (`219 46% 7%`)
  - Card `--card`: `#121B2D` (`220 43% 12%`)
  - Soft surface `--secondary` / `--muted`: `#18243B` (`219 42% 16%`)
  - Border `--border`: `#24324B` (`218 35% 22%`)
  - Ink `--foreground`: `#F8FAFC` (`210 40% 98%`)
  - Muted ink `--muted-foreground`: `#94A3B8` (`215 20% 65%`)
  - Primary CTA `--primary`: `#22C55E` (`142 71% 45%`), `--primary-foreground`: `#052010` (`144 73% 7%`)

## 3. Specific Fixes Mapped to Screenshots
1. **Header & Brand Logo (Image 4):** `TurflyLogo` uses `text-foreground` (`#0F172A` light / `#F8FAFC` dark) instead of washed-out pastel mint `dark:text-[#7CE8B2]`. Desktop `PublicNavbar` includes a clean Theme Toggle and crisp `bg-background/95` surface. All marketing/tool/blog/auth/legal pages drop hardcoded `bg-[#F7F5F0]` / `text-[#122019]` for semantic `bg-background`, `bg-card`, `text-foreground`, `text-muted-foreground`, `text-primary`.
2. **Cookie Consent Banner (Image 2):** Fix broken Tailwind v3 `bg-card/98` (compiled to transparent) to solid opaque `bg-card` with crisp `text-foreground` and bordered `"Essential only"` button. Suppress banner on auth, signup, terms, and checkout paths (`/login`, `/signup`, `/owner/login`, `/owner/signup`, `/owner/terms`, `/checkout`, `/b/`, `/pass/`).
3. **2-Step Owner Terms Gate (Image 3):** Redesign `OwnerTermsGate.tsx` into a clean 2-step flow:
   - Step 1 of 2: Sections 1-7 + **Next: Part 2 of 2** button.
   - Step 2 of 2: Sections 8-14 + **Back to Part 1** + **Accept owner terms & continue** button.
   - Crisp readable `14px` body copy, card sections, 2-segment progress bar, Light & Dark parity, and mobile-friendly touch targets (`>= 44px`). Preserves `OWNER_TERMS_VERSION`, `OWNER_TERMS_SECTIONS`, and DB acceptance recording.
4. **Demo Website Bar, Real Photos & Mobile Layout (Images 5, 6, 7):**
   - Remove the `"Sample"` badge completely so `BookTurfly` never collides.
   - Place all 8 templates in a dedicated full-width bar on desktop (`grid-cols-8` on `xl`, evenly fitted single row on `lg+`, horizontal snap-scroll on `< lg`) so `Express Counter` is never clipped.
   - Replace `/demo/arena.svg`, `/demo/box-cricket.svg`, `/demo/badminton-club.svg` with real, crisp sports turf/football/cricket/badminton/pickleball photographs.
   - Ensure `/demo-website` and `/` `LiveTurfSitePreview` render cleanly with zero horizontal clipping from `320px` phones to wide desktops.
5. **Humanized Copy, Zero Repetition & Subdomain Fix (Image 1 & `/`):**
   - Rewrite `/` hero, live preview, pillars, console peek, pricing, and FAQ in plain human language — remove repeated `"0% BookTurfly Commission · Direct Bank Settlement (T+1 / Instant)"` fintech jargon.
   - Lift `LiveTurfSitePreview` turf name limit from `40` to `80` characters, wrap long venue names cleanly, and generate word-boundary hyphenated subdomains up to `48` chars (never chopping mid-word at 22 chars).

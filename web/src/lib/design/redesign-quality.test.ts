import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  formatVenueSubdomain,
  MAX_SUBDOMAIN_LABEL_LENGTH,
  MAX_TURF_NAME_LENGTH,
  toVenueSubdomainSlug,
} from '@/lib/venues/subdomain-slug';
import { DEMO_VENUE_PRESETS } from '@/components/demo-website/demo-presets';
import { VENUE_ARCHETYPE_IDS } from '@/lib/venue-templates/archetypes';

const WEB_ROOT = process.cwd().endsWith('web') ? process.cwd() : join(process.cwd(), 'web');

function readSrc(relativePath: string): string {
  return readFileSync(join(WEB_ROOT, relativePath), 'utf8');
}

describe('Matchday White & Navy-Turf redesign regression guards', () => {
  it('defaults ThemeProvider to crisp light mode instead of OS dark mode', () => {
    const providers = readSrc('src/components/providers.tsx');
    expect(providers).toContain('defaultTheme="light"');
    expect(providers).toContain('enableSystem={false}');
  });

  it('uses high-contrast foreground text on TurflyLogo instead of washed-out pastel mint', () => {
    const chrome = readSrc('src/components/common/Chrome.tsx');
    expect(chrome).not.toContain('dark:text-[#7CE8B2]');
    expect(chrome).toContain('text-foreground');
  });

  it('keeps CookieConsentBanner opaque and suppressed on auth, signup, terms, and checkout screens', () => {
    const banner = readSrc('src/components/consent/CookieConsentBanner.tsx');
    expect(banner).not.toContain('bg-card/98');
    expect(banner).toContain("'/owner/signup'");
    expect(banner).toContain("'/owner/terms'");
    expect(banner).toContain("'/checkout'");
    expect(banner).toContain("'/login'");
  });

  it('implements OwnerTermsGate as a 2-step Next/Back flow without scrollwall trapping', () => {
    const gate = readSrc('src/components/owner/terms/OwnerTermsGate.tsx');
    expect(gate).toContain('Step 1 of 2');
    expect(gate).toContain('Step 2 of 2');
    expect(gate).toContain('Next: Part 2 of 2');
    expect(gate).toContain('Back to Part 1');
    expect(gate).toContain('Accept owner terms &amp; continue');
  });

  it('removes the Sample badge from DemoWebsiteStudio and renders all 8 templates on one desktop row', () => {
    const studio = readSrc('src/components/demo-website/DemoWebsiteStudio.tsx');
    expect(studio).not.toMatch(/>\s*Sample\s*<\/span>/);
    expect(studio).toContain('grid-cols-8');
    expect(VENUE_ARCHETYPE_IDS).toHaveLength(8);
  });

  it('uses real high-resolution photography instead of placeholder testing SVGs in demo presets', () => {
    const forbidden = ['/demo/arena.svg', '/demo/box-cricket.svg', '/demo/badminton-club.svg'];
    for (const preset of DEMO_VENUE_PRESETS) {
      for (const bad of forbidden) {
        expect(preset.heroImageUrl).not.toContain(bad);
        expect(preset.banner.image_url).not.toContain(bad);
        for (const img of preset.galleryImages) {
          expect(img).not.toContain(bad);
        }
      }
    }
  });

  it('supports turf names up to 80 chars and builds clean word-boundary hyphenated subdomains', () => {
    expect(MAX_TURF_NAME_LENGTH).toBe(80);
    expect(MAX_SUBDOMAIN_LABEL_LENGTH).toBe(48);

    const preview = readSrc('src/components/home/LiveTurfSitePreview.tsx');
    expect(preview).toContain('maxLength={MAX_TURF_NAME_LENGTH}');
    expect(preview).not.toContain('maxLength={40}');

    expect(formatVenueSubdomain('Greenlane Turf')).toBe('greenlane-turf.bookturfly.in');
    expect(
      toVenueSubdomainSlug('Shree Ganesh Sports Arena & Box Cricket Bhiwandi')
    ).toBe('shree-ganesh-sports-arena-box-cricket-bhiwandi');

    // Long venue name trims cleanly at a word boundary, never chopping a word mid-syllable
    const longSlug = toVenueSubdomainSlug(
      'Mumbai Champions Rooftop Football and Box Cricket Turf Academy Andheri West'
    );
    expect(longSlug.length).toBeLessThanOrEqual(48);
    expect(longSlug).toBe('mumbai-champions-rooftop-football-and-box');
    expect(longSlug.endsWith('-')).toBe(false);
  });

  it('eliminates repeated fintech boilerplate on the homepage and keeps Google OAuth disclosure in the footer', () => {
    const home = readSrc('src/app/page.tsx');
    const chrome = readSrc('src/components/common/Chrome.tsx');
    expect(home).not.toContain('Direct Bank Settlement (T+1 / Instant)');
    expect(home).not.toContain('bg-[#F7F5F0]');
    expect(chrome).toContain(
      'BookTurfly allows venue owners and sports players to sign in with their Google'
    );
  });

  it('ships the floodlit parallax zoom-and-darken hero with local photo and reduced-motion guard', () => {
    const hero = readSrc('src/components/home/FloodlitParallaxHero.tsx');
    expect(existsSync(join(WEB_ROOT, 'public/brand/hero-floodlit-turf.jpg'))).toBe(true);
    expect(hero).toContain('/brand/hero-floodlit-turf.jpg');
    expect(hero).toContain('prefers-reduced-motion: reduce');
    expect(hero).toContain('scale(');
    expect(hero).toContain('Create Your Turf Site');
  });

  it('uses a mobile-first native app header (compact desktop language dropdown, no top mobile pills, mobile bottom tab bar) and interactive demos', () => {
    const chrome = readSrc('src/components/common/Chrome.tsx');
    const showcase = readSrc('src/components/home/HomeInteractiveShowcase.tsx');
    const home = readSrc('src/app/page.tsx');
    const hero = readSrc('src/components/home/FloodlitParallaxHero.tsx');
    const consoleDemo = readSrc('src/components/demo/InteractiveOwnerConsoleDemo.tsx');

    expect(chrome).toContain('variant="menu"');
    expect(chrome).not.toContain('variant="pills"');
    expect(chrome).not.toContain('>Get online<');
    expect(chrome).toContain('/demo/console');
    expect(chrome).toContain('/demo-website');
    expect(chrome).toContain('PublicMobileTabBar');
    expect(chrome).toContain('env(safe-area-inset-bottom)');
    expect(showcase).toContain('Player View');
    expect(showcase).toContain('Owner Console');
    expect(home).toContain('<FloodlitParallaxHero');
    expect(home).toContain('<HomeInteractiveShowcase');
    expect(home).toContain('snap-x snap-mandatory');
    expect(home).not.toContain('open={index === 0}');
    expect(hero).toContain('Go live in 2-3 hours');
    expect(hero).not.toContain('48 hours');
    expect(consoleDemo).toContain('WeeklySlotGrid');
    expect(consoleDemo).toContain('TimeBlockPriceGrid');
  });

  it('prevents Radix dropdown scroll-lock disappearance and includes Player vs Turf Owner toggle in AuthForm', () => {
    const dropdown = readSrc('src/components/ui/dropdown-menu.tsx');
    const themeToggle = readSrc('src/components/theme-toggle.tsx');
    const langSwitcher = readSrc('src/components/marketing/LanguageSwitcher.tsx');
    const authForm = readSrc('src/components/common/AuthForm.tsx');

    expect(dropdown).toContain('modal = false');
    expect(themeToggle).toContain('modal={false}');
    expect(langSwitcher).toContain('modal={false}');
    expect(authForm).toContain('Player');
    expect(authForm).toContain('Turf Owner');
    expect(authForm).toContain('Create account');
  });
});

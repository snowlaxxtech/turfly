import { readFileSync } from 'node:fs';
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

  it('eliminates repeated fintech boilerplate on the homepage while keeping Google OAuth disclosure', () => {
    const home = readSrc('src/app/page.tsx');
    expect(home).not.toContain('Direct Bank Settlement (T+1 / Instant)');
    expect(home).not.toContain('bg-[#F7F5F0]');
    expect(home).toContain(
      'BookTurfly allows venue owners and sports players to sign in with their Google'
    );
  });
});

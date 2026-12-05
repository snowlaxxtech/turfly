import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SITE_FONT_PAIR_ID,
  DEFAULT_SITE_HERO_STYLE,
  DEFAULT_SITE_LANGUAGE,
  DEFAULT_SITE_PALETTE_ID,
  DEFAULT_SITE_RADIUS_STYLE,
  DEFAULT_SITE_SECTION_TOGGLES,
  SITE_ACCENT_PRESETS,
  SITE_FONT_PAIRS,
  SITE_HERO_STYLES,
  SITE_LANGUAGES,
  SITE_PALETTES,
  SITE_RADIUS_STYLES,
  SITE_SECTIONS,
  contrastRatio,
  getSiteFontPair,
  getSiteHeroStyle,
  getSiteLanguage,
  getSitePalette,
  getSiteRadiusStyle,
  getSiteSection,
  normalizeHexColor,
  normalizeSectionOrder,
  normalizeSectionToggles,
  resolveSiteTheme,
} from './registry';
import { createDefaultSiteConfig } from './templates';
import {
  SITE_FONT_PAIR_IDS,
  SITE_HERO_STYLE_IDS,
  SITE_LANGUAGE_CODES,
  SITE_PALETTE_IDS,
  SITE_RADIUS_STYLE_IDS,
  SITE_SECTION_IDS,
} from './types';

describe('site registry', () => {
  it('defines every curated palette in light and dark with valid hex colours', () => {
    expect(Object.keys(SITE_PALETTES)).toHaveLength(SITE_PALETTE_IDS.length);
    for (const id of SITE_PALETTE_IDS) {
      const palette = SITE_PALETTES[id];
      expect(palette.id).toBe(id);
      expect(palette.name.length).toBeGreaterThan(0);
      for (const mode of ['light', 'dark'] as const) {
        const colors = palette[mode];
        for (const value of Object.values(colors)) {
          expect(normalizeHexColor(value)).not.toBeNull();
        }
        const bestForeground = Math.max(
          contrastRatio(colors.accent, '#ffffff'),
          contrastRatio(colors.accent, '#101613'),
        );
        expect(bestForeground).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(colors.accent, colors.background)).toBeGreaterThanOrEqual(3);
        expect(contrastRatio(colors.accent, colors.surface)).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('defines readable font pairs, radius styles and hero styles', () => {
    expect(Object.keys(SITE_FONT_PAIRS)).toHaveLength(SITE_FONT_PAIR_IDS.length);
    for (const id of SITE_FONT_PAIR_IDS) {
      const pair = SITE_FONT_PAIRS[id];
      expect(pair.id).toBe(id);
      expect(pair.bodyFamily.length).toBeGreaterThan(0);
      expect(pair.displayFamily.length).toBeGreaterThan(0);
      expect(pair.editorialFamily.length).toBeGreaterThan(0);
      expect(pair.displayWeight).toBeGreaterThanOrEqual(400);
      expect(pair.displayTracking.length).toBeGreaterThan(0);
    }

    expect(Object.keys(SITE_RADIUS_STYLES)).toHaveLength(SITE_RADIUS_STYLE_IDS.length);
    for (const id of SITE_RADIUS_STYLE_IDS) {
      const style = SITE_RADIUS_STYLES[id];
      expect(style.id).toBe(id);
      expect(style.small.length).toBeGreaterThan(0);
      expect(style.medium.length).toBeGreaterThan(0);
      expect(style.large.length).toBeGreaterThan(0);
      expect(style.pill.length).toBeGreaterThan(0);
    }

    expect(Object.keys(SITE_HERO_STYLES)).toHaveLength(SITE_HERO_STYLE_IDS.length);
    for (const id of SITE_HERO_STYLE_IDS) {
      expect(SITE_HERO_STYLES[id].id).toBe(id);
      expect(SITE_HERO_STYLES[id].description.length).toBeGreaterThan(0);
    }
  });

  it('exposes all sixteen section ids in the agreed order', () => {
    expect(SITE_SECTION_IDS.map((id) => SITE_SECTIONS[id].label)).toEqual([
      'Hero',
      'Live availability',
      'Pricing',
      'Courts',
      'Facilities',
      'Gallery',
      'About',
      'Offers',
      'Events',
      'Coaching',
      'Location',
      'Reviews',
      'Rules',
      'FAQ',
      'Contact',
      'Footer',
    ]);
    expect(SITE_SECTIONS['live-availability'].anchor).toBe('#live-availability');
    expect(SITE_SECTIONS.faq.contentDependent).toBe(true);
    expect(SITE_SECTIONS.hero.contentDependent).toBe(false);
  });

  it('defines curated accent presets and languages', () => {
    const hexes = new Set<string>();
    for (const preset of SITE_ACCENT_PRESETS) {
      expect(normalizeHexColor(preset.hex)).toBe(preset.hex);
      hexes.add(preset.hex);
    }
    expect(hexes.size).toBe(SITE_ACCENT_PRESETS.length);

    expect(Object.keys(SITE_LANGUAGES)).toHaveLength(SITE_LANGUAGE_CODES.length);
    for (const code of SITE_LANGUAGE_CODES) {
      expect(SITE_LANGUAGES[code].code).toBe(code);
      expect(SITE_LANGUAGES[code].htmlLang.endsWith('-IN')).toBe(true);
    }
  });

  it('normalises section order and toggles', () => {
    const order = normalizeSectionOrder(['reviews', 'hero', 'reviews', 'footer', 'offers', 'bogus']);
    expect(order.slice(0, 3)).toEqual(['hero', 'reviews', 'offers']);
    expect(order.at(-1)).toBe('footer');
    expect(order).toHaveLength(SITE_SECTION_IDS.length);
    expect(new Set(order).size).toBe(SITE_SECTION_IDS.length);

    const toggles = normalizeSectionToggles({ gallery: false, hero: 'yes' }, { ...DEFAULT_SITE_SECTION_TOGGLES });
    expect(toggles.gallery).toBe(false);
    expect(toggles.hero).toBe(true);
    expect(toggles.offers).toBe(false);
    expect(Object.keys(toggles).sort()).toEqual([...SITE_SECTION_IDS].sort());
  });

  it('falls back to defaults for unknown registry ids', () => {
    expect(getSitePalette('unknown').id).toBe(DEFAULT_SITE_PALETTE_ID);
    expect(getSiteFontPair('unknown').id).toBe(DEFAULT_SITE_FONT_PAIR_ID);
    expect(getSiteRadiusStyle('unknown').id).toBe(DEFAULT_SITE_RADIUS_STYLE);
    expect(getSiteHeroStyle('unknown').id).toBe(DEFAULT_SITE_HERO_STYLE);
    expect(getSiteSection('unknown').id).toBe('hero');
    expect(getSiteLanguage('unknown').code).toBe(DEFAULT_SITE_LANGUAGE);
  });
});

describe('resolved site theme', () => {
  it('resolves the active palette and emits scoped tokens', () => {
    const config = createDefaultSiteConfig('fresh-pitch');
    const theme = resolveSiteTheme(config);

    expect(theme.templateId).toBe('fresh-pitch');
    expect(theme.paletteId).toBe('pitch');
    expect(theme.mode).toBe('light');
    expect(theme.colors.background).toBe(SITE_PALETTES.pitch.light.background);
    expect(theme.accent).toBe('#15803d');
    expect(theme.cssVars['--site-background']).toBe(SITE_PALETTES.pitch.light.background);
    expect(theme.cssVars['--site-font-body']).toContain('Hanken');
    expect(theme.cssVars['--site-font-display']).toContain('Hanken');
    expect(theme.cssVars['--site-radius-md']).toBe('20px');
    expect(theme.cssVars['--site-mode']).toBe('light');
  });

  it('switches palette sets for dark mode and falls back for low-contrast accents', () => {
    const config = createDefaultSiteConfig('fresh-pitch');
    const dark = resolveSiteTheme({ ...config, mode: 'dark' });
    expect(dark.mode).toBe('dark');
    expect(dark.colors.background).toBe(SITE_PALETTES.pitch.dark.background);
    expect(contrastRatio(dark.accent, dark.accentForeground)).toBeGreaterThanOrEqual(4.5);

    const lowContrast = resolveSiteTheme({ ...config, accent: '#f4ffb0' });
    expect(lowContrast.accent).toBe(SITE_PALETTES.pitch.light.accent);
  });

  it('keeps an accessible custom accent', () => {
    const config = createDefaultSiteConfig('fresh-pitch');
    const custom = resolveSiteTheme({ ...config, accent: '#0e5a3a' });
    expect(custom.accent).toBe('#0e5a3a');
    expect(['#ffffff', '#101613']).toContain(custom.accentForeground);
    expect(contrastRatio(custom.accent, custom.accentForeground)).toBeGreaterThanOrEqual(4.5);
  });
});

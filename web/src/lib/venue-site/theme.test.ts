import { describe, expect, it } from 'vitest';
import { resolveSiteTheme } from './registry';
import { createDefaultSiteConfig } from './templates';
import {
  parseSiteModePreference,
  siteModeStorageKey,
  siteThemeCssText,
} from './theme';

describe('venue site theme output', () => {
  it('scopes both palettes to the venue id and dark mode', () => {
    const config = createDefaultSiteConfig('fresh-pitch');
    const theme = resolveSiteTheme(config);
    const css = siteThemeCssText(config, 'venue-1');
    const dark = resolveSiteTheme({ ...config, mode: 'dark' });

    expect(css).toContain('[data-venue-scope-id="venue-1"]');
    expect(css).toContain(`--site-hero-background:${theme.colors.heroBackground}`);
    expect(css).toContain(`--site-hero-background:${dark.colors.heroBackground}`);
    expect(css).toContain('[data-venue-mode="dark"]');
    expect(css).toContain('--font-body:');
    expect(css).toContain('--radius:');
  });

  it('persists a preference per venue and validates stored values', () => {
    expect(siteModeStorageKey('venue-1')).toBe('turfly.venue-site.mode.venue-1');
    expect(parseSiteModePreference('dark')).toBe('dark');
    expect(parseSiteModePreference('system')).toBe('system');
    expect(parseSiteModePreference('auto')).toBeNull();
    expect(parseSiteModePreference(null)).toBeNull();
  });
});

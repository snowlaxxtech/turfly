import { describe, expect, it } from 'vitest';
import { buildVenueManifestPayload } from './manifest';
import { resolveSiteTheme } from './registry';
import { createDefaultSiteConfig } from './templates';

describe('venue manifest payload', () => {
  it('builds a per-turf manifest from the resolved palette', () => {
    const theme = resolveSiteTheme(createDefaultSiteConfig('stadium-night'));
    const payload = buildVenueManifestPayload({
      name: 'Turfly Arena',
      slug: 'turfly-arena',
      description: 'Floodlit football and box cricket.',
      theme,
    });

    expect(payload.id).toBe('/t/turfly-arena');
    expect(payload.start_url).toBe('/t/turfly-arena');
    expect(payload.scope).toBe('/t/turfly-arena');
    expect(payload.display).toBe('standalone');
    expect(payload.theme_color).toBe(theme.accent);
    expect(payload.background_color).toBe(theme.colors.background);
    expect(payload.name).toBe('Turfly Arena');
    expect(payload.short_name.length).toBeLessThanOrEqual(12);
    expect(payload.icons.map((icon) => icon.src)).toEqual([
      '/icons/icon-192.png',
      '/icons/icon-512.png',
      '/icons/icon-maskable-512.png',
    ]);
    expect(payload.icons.at(-1)?.purpose).toBe('maskable');
  });

  it('uses the venue logo when one is present', () => {
    const theme = resolveSiteTheme(createDefaultSiteConfig('fresh-pitch'));
    const payload = buildVenueManifestPayload({
      name: 'A very long venue name for installs',
      slug: 'long-venue',
      logoUrl: 'https://cdn.example.com/logo.png',
      theme,
    });

    expect(payload.icons[0]).toMatchObject({ src: 'https://cdn.example.com/logo.png', sizes: 'any' });
    expect(payload.icons.some((icon) => icon.purpose === 'maskable')).toBe(true);
    expect(payload.short_name.length).toBeLessThanOrEqual(12);
    expect(payload.description).toContain('A very long venue name');
  });
});

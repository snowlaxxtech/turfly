import { describe, expect, it } from 'vitest';
import {
  DEFAULT_VENUE_SECTIONS,
  DEFAULT_VENUE_THEME_ID,
  VENUE_SECTION_KEYS,
  getVenueTheme,
  parseVenueBranding,
  themeToCssVars,
} from './venue-theme';

describe('venue branding parsing', () => {
  it('falls back to safe defaults for missing or hostile input', () => {
    const parsed = parseVenueBranding({ theme: 'not-a-theme', accent: 'javascript:alert(1)', gallery: ['javascript:alert(1)', 42, 'https://cdn.example.com/a.jpg'] });
    expect(parsed.theme).toBe(DEFAULT_VENUE_THEME_ID);
    expect(parsed.gallery).toEqual(['https://cdn.example.com/a.jpg']);
    expect(parsed.sections).toEqual(DEFAULT_VENUE_SECTIONS);
    expect(parsed.accent).toMatch(/^#[0-9a-fA-F]{6}$/);
  });

  it('respects explicit section visibility and layout', () => {
    const parsed = parseVenueBranding({
      theme: 'midnight-arena',
      layout: 'editorial',
      sections: { gallery: false, reviews: false, made_up: true },
    });
    expect(parsed.theme).toBe('midnight-arena');
    expect(parsed.layout).toBe('editorial');
    expect(parsed.sections.gallery).toBe(false);
    expect(parsed.sections.reviews).toBe(false);
    expect(Object.keys(parsed.sections).sort()).toEqual([...VENUE_SECTION_KEYS].sort());
  });

  it('resolves an accessible accent foreground', () => {
    const light = getVenueTheme({ theme: 'field-green', accent: '#f4ffb0' });
    const dark = getVenueTheme({ theme: 'midnight-arena', accent: '#07130d' });
    expect(['#FFFFFF', '#07130D']).toContain(light.accentForeground.toUpperCase());
    expect(['#FFFFFF', '#07130D']).toContain(dark.accentForeground.toUpperCase());
  });

  it('emits scoped CSS tokens without hsl() wrappers', () => {
    const vars = themeToCssVars('clean-court', '#a84b2f');
    expect(vars['--venue-theme']).toBe('clean-court');
    expect(vars['--background']).toMatch(/^\d+(\.\d+)? \d+(\.\d+)?% \d+(\.\d+)?%$/);
    expect(vars['--accent']).toMatch(/^\d+(\.\d+)? \d+(\.\d+)?% \d+(\.\d+)?%$/);
  });
});

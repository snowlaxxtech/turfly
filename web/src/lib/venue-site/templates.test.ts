import { describe, expect, it } from 'vitest';
import { parseSiteConfig } from './schema';
import {
  DEFAULT_SITE_TEMPLATE_ID,
  SITE_TEMPLATES,
  applySiteTemplate,
  createDefaultSiteConfig,
  getSiteTemplate,
} from './templates';
import {
  SITE_FONT_PAIR_IDS,
  SITE_HERO_STYLE_IDS,
  SITE_PALETTE_IDS,
  SITE_RADIUS_STYLE_IDS,
  SITE_SECTION_IDS,
  SITE_TEMPLATE_IDS,
} from './types';

describe('site templates', () => {
  it('defines the six named templates', () => {
    expect(SITE_TEMPLATE_IDS).toHaveLength(6);
    expect(Object.keys(SITE_TEMPLATES)).toHaveLength(6);
    expect(SITE_TEMPLATE_IDS.map((id) => SITE_TEMPLATES[id].name)).toEqual([
      'Stadium Night',
      'Fresh Pitch',
      'Big Type',
      'Court Pop',
      'Minimal Clean',
      'Classic Cricket',
    ]);
    expect(SITE_TEMPLATES[DEFAULT_SITE_TEMPLATE_ID].name).toBe('Stadium Night');
  });

  it('keeps every template default complete, unique and schema-valid', () => {
    const legacyIds = new Set<string>();
    for (const id of SITE_TEMPLATE_IDS) {
      const template = SITE_TEMPLATES[id];
      expect(template.id).toBe(id);
      expect(SITE_PALETTE_IDS).toContain(template.defaultPalette);
      expect(SITE_FONT_PAIR_IDS).toContain(template.defaultFontPair);
      expect(SITE_RADIUS_STYLE_IDS).toContain(template.defaultRadiusStyle);
      expect(SITE_HERO_STYLE_IDS).toContain(template.defaultHeroStyle);
      expect(['light', 'dark']).toContain(template.defaultMode);
      legacyIds.add(template.legacyPreviewId);

      const defaults = createDefaultSiteConfig(id);
      const parsed = parseSiteConfig(defaults);
      expect(parsed.templateId).toBe(id);
      expect(parsed.palette).toBe(template.defaultPalette);
      expect(parsed.mode).toBe(template.defaultMode);
      expect(parsed.accent).toBe(template.defaultAccent);
      expect(parsed.fontPair).toBe(template.defaultFontPair);
      expect(parsed.radiusStyle).toBe(template.defaultRadiusStyle);
      expect(parsed.heroStyle).toBe(template.defaultHeroStyle);
      expect(parsed.sectionOrder).toEqual(template.defaultSectionOrder);
      expect(parsed.sectionToggles).toEqual(template.defaultSectionToggles);

      const order = template.defaultSectionOrder;
      expect(order).toHaveLength(SITE_SECTION_IDS.length);
      expect(new Set(order).size).toBe(SITE_SECTION_IDS.length);
      expect(order[0]).toBe('hero');
      expect(order.at(-1)).toBe('footer');
    }
    expect(legacyIds.size).toBe(SITE_TEMPLATE_IDS.length);
    expect(new Set(SITE_TEMPLATE_IDS.map((id) => SITE_TEMPLATES[id].defaultPalette)).size).toBe(6);
    expect(new Set(SITE_TEMPLATE_IDS.map((id) => SITE_TEMPLATES[id].defaultHeroStyle)).size).toBe(6);
    expect(new Set(SITE_TEMPLATE_IDS.map((id) => SITE_TEMPLATES[id].defaultSectionOrder.join('|'))).size).toBe(6);
  });

  it('returns fresh default objects', () => {
    const first = createDefaultSiteConfig('fresh-pitch');
    const second = createDefaultSiteConfig('fresh-pitch');
    first.sectionOrder.push('hero');
    first.content.rules.push('No smoking');
    first.media.gallery.push('https://cdn.example.com/photo.jpg');

    expect(second.sectionOrder).toEqual(getSiteTemplate('fresh-pitch').defaultSectionOrder);
    expect(second.content.rules).toEqual([]);
    expect(second.media.gallery).toEqual([]);
    expect(getSiteTemplate('unknown').id).toBe(DEFAULT_SITE_TEMPLATE_ID);
  });

  it('applies a new template while preserving owner content and settings', () => {
    const stadium = createDefaultSiteConfig('stadium-night');
    const custom = parseSiteConfig({
      ...stadium,
      content: {
        ...stadium.content,
        headline: 'Own the night game',
        contact: {
          ...stadium.content.contact,
          phone: '+91 98765 43210',
        },
      },
      media: {
        logoUrl: null,
        heroImageUrl: 'https://cdn.example.com/hero.jpg',
        gallery: ['https://cdn.example.com/one.jpg'],
      },
      social: { instagram: 'https://instagram.com/venue' },
      language: 'ta',
      sectionToggles: { ...stadium.sectionToggles, offers: true },
    });

    const switched = applySiteTemplate(custom, 'classic-cricket');
    expect(switched.templateId).toBe('classic-cricket');
    expect(switched.palette).toBe('heritage');
    expect(switched.mode).toBe('light');
    expect(switched.accent).toBe('#991b1b');
    expect(switched.fontPair).toBe('cricket-club');
    expect(switched.heroStyle).toBe('editorial');
    expect(switched.sectionOrder).toEqual(getSiteTemplate('classic-cricket').defaultSectionOrder);
    expect(switched.content.headline).toBe('Own the night game');
    expect(switched.content.contact.phone).toBe('+91 98765 43210');
    expect(switched.media.heroImageUrl).toBe('https://cdn.example.com/hero.jpg');
    expect(switched.social.instagram).toBe('https://instagram.com/venue');
    expect(switched.language).toBe('ta');
    expect(switched.sectionToggles.offers).toBe(true);
  });

  it('keeps optional content sections off by default', () => {
    const config = createDefaultSiteConfig('big-type');
    expect(config.sectionToggles.offers).toBe(false);
    expect(config.sectionToggles.events).toBe(false);
    expect(config.sectionToggles.coaching).toBe(false);
    expect(config.sectionToggles.hero).toBe(true);
    expect(config.sectionToggles.gallery).toBe(true);
    expect(parseSiteConfig(config).sectionOrder).toEqual(getSiteTemplate('big-type').defaultSectionOrder);
  });
});

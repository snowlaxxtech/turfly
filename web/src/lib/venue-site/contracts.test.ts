import { describe, expect, it } from 'vitest';
import { parseSiteConfig } from './schema';
import { createDefaultSiteConfig } from './templates';
import {
  VENUE_SITE_CONFIG_VERSION,
  VENUE_SITE_SECTION_KEYS,
  isVenueSiteSectionEnabled,
  normalizeVenueSiteConfig,
  toPersistedVenueSiteConfig,
  venueSiteConfigToBranding,
} from './contracts';

describe('venue site config contract', () => {
  it('normalises hostile input to safe defaults', () => {
    const config = normalizeVenueSiteConfig({
      template: 'Not A Template!',
      theme: 'not-a-theme',
      accent: 'javascript:alert(1)',
      gallery: ['javascript:alert(1)', 42, 'https://cdn.example.com/a.jpg'],
      logoUrl: 'javascript:alert(1)',
      shareImage: 'http://insecure.example.com/og.jpg',
    });

    expect(config.schemaVersion).toBe(VENUE_SITE_CONFIG_VERSION);
    expect(config.templateId).toBe('fresh-pitch');
    expect(config.theme).toBe('field-green');
    expect(config.accent).toMatch(/^#[0-9a-f]{6}$/i);
    expect(config.gallery).toEqual(['https://cdn.example.com/a.jpg']);
    expect(config.logoUrl).toBeNull();
    expect(config.seo.shareImage).toBeNull();
  });

  it('keeps every canonical field through save and reload', () => {
    const base = createDefaultSiteConfig('big-type');
    const canonical = parseSiteConfig({
      ...base,
      accent: '#1e5b43',
      fontPair: 'editorial-poster',
      radiusStyle: 'sharp',
      heroStyle: 'poster',
      content: {
        ...base.content,
        headline: 'Saturday football under lights',
        about: 'A full-size turf with box cricket nets and covered seating for spectators.',
        seoTitle: 'Big turf near Indiranagar',
        seoDescription: 'Book football and box cricket on a full-size floodlit turf with parking and changing rooms.',
        contact: { ...base.content.contact, phone: '+91 98765 43210' },
      },
      media: {
        logoUrl: null,
        heroImageUrl: 'https://cdn.example.com/hero.jpg',
        gallery: ['https://cdn.example.com/one.jpg', 'https://cdn.example.com/two.jpg'],
      },
      social: { instagram: 'https://instagram.com/venue' },
      sectionOrder: ['hero', 'courts', 'pricing', 'gallery', 'about', 'contact', 'footer'],
    });

    const normalized = normalizeVenueSiteConfig(canonical);
    const persisted = toPersistedVenueSiteConfig(normalized);
    const reloaded = parseSiteConfig(persisted);

    expect(normalized.canonical).toEqual(canonical);
    expect(persisted.templateId).toBe('big-type');
    expect(persisted.palette).toBe('sand');
    expect(persisted.fontPair).toBe('editorial-poster');
    expect(persisted.radiusStyle).toBe('sharp');
    expect(persisted.heroStyle).toBe('poster');
    expect(persisted.sectionOrder).toEqual(canonical.sectionOrder);
    expect(persisted.sectionToggles).toEqual(canonical.sectionToggles);
    expect(reloaded.templateId).toBe('big-type');
    expect(reloaded.content.headline).toBe('Saturday football under lights');
    expect(reloaded.media.heroImageUrl).toBe('https://cdn.example.com/hero.jpg');
    expect(reloaded.social.instagram).toBe('https://instagram.com/venue');
    expect(reloaded.sectionOrder).toEqual(canonical.sectionOrder);
  });

  it('preserves ordered section disable choices and appends missing keys', () => {
    const config = normalizeVenueSiteConfig({
      sections: [
        { key: 'gallery', enabled: false },
        { key: 'not_a_section', enabled: true },
        'hero',
      ],
    });

    expect(isVenueSiteSectionEnabled(config, 'gallery')).toBe(false);
    expect(isVenueSiteSectionEnabled(config, 'hero')).toBe(true);
    expect(config.sections).toHaveLength(VENUE_SITE_SECTION_KEYS.length);
    expect(config.sections.map((section) => section.key).sort()).toEqual([...VENUE_SITE_SECTION_KEYS].sort());
  });

  it('always keeps booking and contact reachable on a public site', () => {
    const config = normalizeVenueSiteConfig({
      sections: { availability: false, contact: false, gallery: false },
    });

    expect(isVenueSiteSectionEnabled(config, 'availability')).toBe(true);
    expect(isVenueSiteSectionEnabled(config, 'contact')).toBe(true);
    expect(isVenueSiteSectionEnabled(config, 'gallery')).toBe(false);
    expect(config.canonical.sectionToggles['live-availability']).toBe(true);
    expect(config.canonical.sectionToggles.contact).toBe(true);
  });

  it('honours a persisted legacy section order', () => {
    const config = normalizeVenueSiteConfig({
      sections: { gallery: false },
      sectionOrder: ['contact', 'gallery', 'hero', 'not_a_section'],
    });

    expect(config.canonical.sectionOrder.slice(0, 3)).toEqual(['hero', 'contact', 'gallery']);
    expect(isVenueSiteSectionEnabled(config, 'gallery')).toBe(false);
  });

  it('accepts the legacy branding shape', () => {
    const config = normalizeVenueSiteConfig({
      theme: 'midnight-arena',
      layout: 'editorial',
      heroImage: 'https://cdn.example.com/hero.jpg',
      sections: { gallery: false, reviews: false },
      seo: { title: 'Arena title', description: 'Arena description' },
      social: { instagram: 'https://instagram.com/arena' },
    });

    expect(config.templateId).toBe('stadium-night');
    expect(config.theme).toBe('midnight-arena');
    expect(config.layout).toBe('editorial');
    expect(config.canonical.media.heroImageUrl).toBe('https://cdn.example.com/hero.jpg');
    expect(config.seo.title).toBe('Arena title');
    expect(config.seo.shareImage).toBe('https://cdn.example.com/hero.jpg');
    expect(config.social.instagram).toBe('https://instagram.com/arena');
    expect(isVenueSiteSectionEnabled(config, 'gallery')).toBe(false);
    expect(isVenueSiteSectionEnabled(config, 'reviews')).toBe(false);
  });

  it('persists canonical fields with a legacy sections object', () => {
    const config = normalizeVenueSiteConfig({
      sections: [{ key: 'gallery', enabled: false }, { key: 'hero', enabled: true }],
    });
    const persisted = toPersistedVenueSiteConfig(config);
    const persistedSections = persisted.sections as Record<string, boolean>;

    expect(Array.isArray(persisted.sections)).toBe(false);
    expect(persistedSections.gallery).toBe(false);
    expect(persistedSections.hero).toBe(true);
    expect(persisted.socials).toEqual(config.social);
    expect(persisted.templateId).toBe(config.templateId);
    expect(persisted.sectionToggles).toEqual(config.canonical.sectionToggles);
  });

  it('converts back to the existing branding contract', () => {
    const config = normalizeVenueSiteConfig({
      theme: 'clean-court',
      accent: '#a84b2f',
      sections: [{ key: 'gallery', enabled: false }, { key: 'hero', enabled: true }],
    });
    const branding = venueSiteConfigToBranding(config);

    expect(branding.theme).toBe('clean-court');
    expect(branding.accent).toMatch(/^#[0-9a-f]{6}$/i);
    expect(branding.sections.gallery).toBe(false);
    expect(branding.sections.hero).toBe(true);
    expect(Object.keys(branding.sections).sort()).toEqual([...VENUE_SITE_SECTION_KEYS].sort());
  });
});

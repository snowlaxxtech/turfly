import { describe, expect, it } from 'vitest';
import {
  DEFAULT_VENUE_SECTIONS,
  VENUE_SECTION_KEYS,
  VENUE_THEME_IDS,
  parseVenueBranding,
} from '@/lib/venue-theme';
import {
  QA_COLOR_SCHEMES,
  QA_REQUIRED_SECTIONS,
  QA_TEMPLATES,
  QA_TEMPLATE_IDS,
  QA_VIEWPORT_WIDTHS,
  qaBaselineName,
  qaBaselineNames,
  qaExpectedBaselineCount,
} from '../../../e2e/helpers/visual-contract';

function templateBranding(template: (typeof QA_TEMPLATES)[number], sections: Record<string, unknown> = {}) {
  const visibleSections = Object.fromEntries(QA_REQUIRED_SECTIONS.map((key) => [key, true]));
  return {
    theme: template.themeId,
    accent: template.accent,
    logoUrl: '',
    heroImage: 'https://images.unsplash.com/photo-qa-template-hero',
    gallery: ['https://images.unsplash.com/photo-qa-template-gallery'],
    sections: { ...visibleSections, ...sections },
    layout: 'classic',
    seo: { title: `${template.name} sample`, description: 'QA fixture copy for schema validation.' },
    social: { instagram: 'https://instagram.com/turflyqa' },
  };
}

describe('six-template QA contract', () => {
  it('defines exactly six unique template directions', () => {
    expect(QA_TEMPLATES).toHaveLength(6);
    expect(new Set(QA_TEMPLATE_IDS).size).toBe(6);
    for (const template of QA_TEMPLATES) {
      expect(template.id).toMatch(/^[a-z][a-z-]*$/);
      expect(template.name.trim().length).toBeGreaterThan(0);
      expect(template.tag.trim().length).toBeGreaterThan(0);
      expect(template.headline.trim().length).toBeGreaterThan(0);
      expect(template.accent).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(VENUE_THEME_IDS).toContain(template.themeId);
    }
  });

  it('keeps section coverage aligned with the production allowlist', () => {
    expect([...QA_REQUIRED_SECTIONS]).toEqual([...VENUE_SECTION_KEYS]);
    expect(Object.keys(DEFAULT_VENUE_SECTIONS).sort()).toEqual([...QA_REQUIRED_SECTIONS].sort());
    expect(Object.values(DEFAULT_VENUE_SECTIONS).every(Boolean)).toBe(true);
  });

  it('covers every documented viewport at both colour schemes', () => {
    expect([...QA_VIEWPORT_WIDTHS]).toEqual([360, 390, 768, 1280]);
    expect([...QA_COLOR_SCHEMES]).toEqual(['light', 'dark']);
    expect(qaExpectedBaselineCount()).toBe(48);
    expect(qaBaselineNames()).toHaveLength(48);
    expect(new Set(qaBaselineNames()).size).toBe(48);
    expect(qaBaselineName('stadium', 'dark', 360)).toBe('stadium-dark-360.png');
  });
});

describe('venue branding config validation used by every template', () => {
  it('parses every template fixture into a valid theme and visible section map', () => {
    for (const template of QA_TEMPLATES) {
      const parsed = parseVenueBranding(templateBranding(template));
      expect(parsed.theme, template.id).toBe(template.themeId);
      expect(parsed.accent, template.id).toMatch(/^#[0-9a-f]{6}$/);
      expect(parsed.sections, template.id).toEqual(DEFAULT_VENUE_SECTIONS);
      expect(parsed.layout, template.id).toBe('classic');
      expect(parsed.gallery, template.id).toHaveLength(1);
      expect(parsed.social.instagram, template.id).toBe('https://instagram.com/turflyqa');
    }
  });

  it('honours hidden sections and ignores unknown section keys', () => {
    for (const template of QA_TEMPLATES) {
      const parsed = parseVenueBranding(
        templateBranding(template, { reviews: false, contact: false, notARealSection: false }),
      );
      expect(parsed.sections.reviews, template.id).toBe(false);
      expect(parsed.sections.contact, template.id).toBe(false);
      expect(parsed.sections.about, template.id).toBe(true);
      expect(parsed.sections).not.toHaveProperty('notARealSection');
    }
  });

  it('accepts JSON strings and defaults missing sections to visible', () => {
    const parsed = parseVenueBranding(JSON.stringify({ theme: 'field-green', sections: { reviews: false } }));
    expect(parsed.sections.reviews).toBe(false);
    expect(parsed.sections.hero).toBe(true);
    expect(parsed.sections.contact).toBe(true);

    const missing = parseVenueBranding({ theme: 'field-green' });
    expect(missing.sections).toEqual(DEFAULT_VENUE_SECTIONS);
  });

  it('rejects insecure asset and social URLs while keeping safe values', () => {
    const parsed = parseVenueBranding({
      theme: 'field-green',
      logoUrl: 'http://example.com/logo.png',
      heroImage: 'javascript:alert(1)',
      gallery: [
        'https://images.unsplash.com/photo-safe',
        'http://images.unsplash.com/photo-insecure',
        'javascript:alert(1)',
        42,
      ],
      socials: {
        instagram: 'https://instagram.com/turflyqa',
        facebook: 'javascript:alert(1)',
      },
    });

    expect(parsed.logoUrl).toBeNull();
    expect(parsed.heroImage).toBeNull();
    expect(parsed.gallery).toEqual(['https://images.unsplash.com/photo-safe']);
    expect(parsed.social.instagram).toBe('https://instagram.com/turflyqa');
    expect(parsed.social.facebook).toBeUndefined();
  });

  it('caps and de-duplicates gallery images', () => {
    const gallery = Array.from({ length: 30 }, (_, index) => `https://images.unsplash.com/qa-${index}`);
    const parsed = parseVenueBranding({ gallery: [...gallery, ...gallery] });
    expect(parsed.gallery).toHaveLength(24);
    expect(new Set(parsed.gallery).size).toBe(24);
  });

  it('rejects unsafe SEO copy instead of injecting it into metadata', () => {
    const parsed = parseVenueBranding({
      seo: {
        title: 'Safe title',
        description: '<script>alert(1)</script>',
      },
    });
    expect(parsed.seo.title).toBe('Safe title');
    expect(parsed.seo.description).toBeNull();
  });

  it('falls back to the theme accent when an owner accent fails contrast', () => {
    const parsed = parseVenueBranding({ theme: 'field-green', accent: '#ffffff' });
    expect(parsed.accent).not.toBe('#ffffff');
    expect(parsed.accent).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('represents all production themes across the six directions', () => {
    const represented = new Set(QA_TEMPLATES.map((template) => template.themeId));
    expect([...represented].sort()).toEqual([...VENUE_THEME_IDS].sort());
  });
});

describe('phase2 venue-site schema integration (skipped until phase2/schema merges)', () => {
  it.skip('validates the same six template IDs against the merged registry and schema', () => {
    // Expected integration contract, documented in docs/qa/QA_INTEGRATION_EXPECTATIONS.md:
    // - web/src/lib/venue-site/templates.ts exports the six template descriptors.
    // - web/src/lib/venue-site/registry.ts maps each template ID to its section renderers.
    // - web/src/lib/venue-site/schema.ts exports a parse/safeParse function for website config.
    // Replace this placeholder with direct assertions after the branch is merged.
  });
});

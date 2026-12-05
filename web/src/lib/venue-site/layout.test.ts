import { describe, expect, it } from 'vitest';
import { buildSectionBands, bandForSection, moveSiteSection } from './layout';
import { DEFAULT_SITE_SECTION_TOGGLES } from './registry';
import { createDefaultSiteConfig } from './templates';
import { SITE_SECTION_IDS, type SiteSectionId, type SiteSectionToggles } from './types';

function toggles(overrides: Partial<SiteSectionToggles> = {}): SiteSectionToggles {
  return { ...DEFAULT_SITE_SECTION_TOGGLES, ...overrides };
}

function only(ids: SiteSectionId[]): SiteSectionToggles {
  const base = Object.fromEntries(SITE_SECTION_IDS.map((id) => [id, false])) as SiteSectionToggles;
  base.hero = true;
  base.footer = true;
  for (const id of ids) base[id] = true;
  return base;
}

describe('template section bands', () => {
  it('groups consecutive enabled sections into template bands', () => {
    const order = createDefaultSiteConfig('stadium-night').sectionOrder;
    const bands = buildSectionBands(
      'stadium-night',
      order,
      toggles({
        reviews: false,
        about: false,
        facilities: false,
        offers: false,
        events: false,
        coaching: false,
        location: false,
        rules: false,
        faq: false,
        contact: false,
      }),
    );
    expect(bands.map((band) => band.band)).toEqual(['booking', 'default', 'night']);
    expect(bands[0].sections).toEqual(['live-availability', 'pricing']);
    expect(bands[1].sections).toEqual(['courts']);
    expect(bands[2].sections).toEqual(['gallery']);
  });

  it('drops disabled and fixed sections', () => {
    const bands = buildSectionBands(
      'fresh-pitch',
      createDefaultSiteConfig('fresh-pitch').sectionOrder,
      only(['courts', 'contact']),
    );
    expect(bands.flatMap((band) => band.sections)).toEqual(['courts', 'contact']);
  });

  it('assigns different bands per template', () => {
    expect(bandForSection('big-type', 'pricing')).toBe('editorial');
    expect(bandForSection('classic-cricket', 'pricing')).toBe('scoreboard');
    expect(bandForSection('court-pop', 'courts')).toBe('pop');
    expect(bandForSection('minimal-clean', 'about')).toBe('quiet');
  });
});

describe('section reorder', () => {
  it('moves a middle section without moving hero or footer', () => {
    const order = createDefaultSiteConfig('stadium-night').sectionOrder;
    const moved = moveSiteSection(order, 'pricing', 'up');
    expect(moved[0]).toBe('hero');
    expect(moved.at(-1)).toBe('footer');
    expect(moved.slice(0, 4)).toEqual(['hero', 'pricing', 'live-availability', 'courts']);
  });

  it('does not move a section past the ends', () => {
    const order = createDefaultSiteConfig('stadium-night').sectionOrder;
    expect(moveSiteSection(order, 'hero', 'up')).toEqual(order);
    expect(moveSiteSection(order, 'footer', 'down')).toEqual(order);
    expect(moveSiteSection(order, 'live-availability', 'up')).toEqual(order);
  });
});

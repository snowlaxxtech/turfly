import { normalizeSectionOrder } from './registry';
import type { SiteSectionId, SiteSectionToggles, SiteTemplateId } from './types';

export type SiteBandId =
  | 'default'
  | 'booking'
  | 'night'
  | 'story'
  | 'editorial'
  | 'wide'
  | 'pop'
  | 'quiet'
  | 'scoreboard'
  | 'club';

export interface SiteSectionBand {
  band: SiteBandId;
  sections: SiteSectionId[];
}

type BandMap = Partial<Record<SiteSectionId, SiteBandId>>;

const TEMPLATE_BANDS: Record<SiteTemplateId, BandMap> = {
  'stadium-night': {
    'live-availability': 'booking',
    pricing: 'booking',
    gallery: 'night',
    reviews: 'night',
    location: 'night',
  },
  'fresh-pitch': {
    'live-availability': 'story',
    pricing: 'story',
    courts: 'story',
    facilities: 'story',
  },
  'big-type': {
    courts: 'editorial',
    pricing: 'editorial',
    gallery: 'wide',
  },
  'court-pop': {
    'live-availability': 'booking',
    courts: 'pop',
    offers: 'pop',
    events: 'pop',
  },
  'minimal-clean': {
    about: 'quiet',
    facilities: 'quiet',
    gallery: 'quiet',
    location: 'quiet',
  },
  'classic-cricket': {
    pricing: 'scoreboard',
    about: 'club',
    rules: 'club',
    reviews: 'club',
  },
};

export function bandForSection(templateId: SiteTemplateId, sectionId: SiteSectionId): SiteBandId {
  return TEMPLATE_BANDS[templateId]?.[sectionId] ?? 'default';
}

export function buildSectionBands(
  templateId: SiteTemplateId,
  order: SiteSectionId[],
  toggles: SiteSectionToggles,
): SiteSectionBand[] {
  const normalized = normalizeSectionOrder(order).filter(
    (id) => id !== 'hero' && id !== 'footer' && toggles[id],
  );
  const bands: SiteSectionBand[] = [];
  for (const sectionId of normalized) {
    const band = bandForSection(templateId, sectionId);
    const current = bands[bands.length - 1];
    if (current && current.band === band) current.sections.push(sectionId);
    else bands.push({ band, sections: [sectionId] });
  }
  return bands;
}

export function moveSiteSection(
  order: SiteSectionId[],
  sectionId: SiteSectionId,
  direction: 'up' | 'down',
): SiteSectionId[] {
  const normalized = normalizeSectionOrder(order);
  if (sectionId === 'hero' || sectionId === 'footer') return normalized;
  const middle = normalized.filter((id) => id !== 'hero' && id !== 'footer');
  const index = middle.indexOf(sectionId);
  if (index === -1) return normalized;
  const target = direction === 'up' ? index - 1 : index + 1;
  if (target < 0 || target >= middle.length) return normalized;
  [middle[index], middle[target]] = [middle[target], middle[index]];
  return normalizeSectionOrder(['hero', ...middle, 'footer']);
}

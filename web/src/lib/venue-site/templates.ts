import { DEFAULT_SITE_SECTION_TOGGLES, normalizeSectionOrder } from './registry';
import {
  SITE_CONFIG_VERSION,
  SITE_SECTION_IDS,
  type SiteConfig,
  type SiteContent,
  type SiteMedia,
  type SiteSectionId,
  type SiteTemplateDefinition,
  type SiteTemplateId,
} from './types';

export const DEFAULT_SITE_TEMPLATE_ID: SiteTemplateId = 'stadium-night';

function templateOrder(priority: SiteSectionId[]): SiteSectionId[] {
  const seen = new Set<SiteSectionId>(['hero', 'footer']);
  const result: SiteSectionId[] = ['hero'];
  for (const id of priority) {
    if (seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  for (const id of SITE_SECTION_IDS) {
    if (seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  result.push('footer');
  return normalizeSectionOrder(result);
}

const SECTION_TOGGLES = { ...DEFAULT_SITE_SECTION_TOGGLES };

export const SITE_TEMPLATES: Record<SiteTemplateId, SiteTemplateDefinition> = {
  'stadium-night': {
    id: 'stadium-night',
    name: 'Stadium Night',
    tagline: 'Floodlit football and box cricket',
    description: 'A cinematic dark stage for night games, led by a scoreboard-style hero and fast slot access.',
    legacyPreviewId: 'stadium',
    sportFocus: ['football-5', 'football-7', 'box-cricket'],
    defaultPalette: 'floodlight',
    defaultMode: 'dark',
    defaultAccent: '#22c55e',
    defaultFontPair: 'stadium-display',
    defaultRadiusStyle: 'sharp',
    defaultHeroStyle: 'full-bleed',
    defaultSectionOrder: templateOrder([
      'live-availability',
      'pricing',
      'courts',
      'gallery',
      'reviews',
      'about',
    ]),
    defaultSectionToggles: { ...SECTION_TOGGLES },
  },
  'fresh-pitch': {
    id: 'fresh-pitch',
    name: 'Fresh Pitch',
    tagline: 'Multi-sport neighbourhood turf',
    description: 'Warm paper surfaces, soft cards and a welcoming green hero for everyday bookings.',
    legacyPreviewId: 'fresh',
    sportFocus: ['football-5', 'box-cricket', 'volleyball'],
    defaultPalette: 'pitch',
    defaultMode: 'light',
    defaultAccent: '#15803d',
    defaultFontPair: 'pitch-modern',
    defaultRadiusStyle: 'round',
    defaultHeroStyle: 'split',
    defaultSectionOrder: templateOrder([
      'live-availability',
      'facilities',
      'pricing',
      'courts',
      'gallery',
      'about',
      'coaching',
    ]),
    defaultSectionToggles: { ...SECTION_TOGGLES },
  },
  'big-type': {
    id: 'big-type',
    name: 'Big Type',
    tagline: 'Football grounds and events',
    description: 'Oversized editorial headlines on sand paper with space for tournaments and events.',
    legacyPreviewId: 'type',
    sportFocus: ['football-7', 'cricket', 'events'],
    defaultPalette: 'sand',
    defaultMode: 'light',
    defaultAccent: '#ea580c',
    defaultFontPair: 'editorial-poster',
    defaultRadiusStyle: 'sharp',
    defaultHeroStyle: 'poster',
    defaultSectionOrder: templateOrder([
      'live-availability',
      'courts',
      'pricing',
      'gallery',
      'about',
      'events',
    ]),
    defaultSectionToggles: { ...SECTION_TOGGLES },
  },
  'court-pop': {
    id: 'court-pop',
    name: 'Court Pop',
    tagline: 'Basketball and indoor courts',
    description: 'Court blue and warm amber blocks with rounded controls built for indoor sport.',
    legacyPreviewId: 'pop',
    sportFocus: ['basketball', 'badminton', 'tennis'],
    defaultPalette: 'sky',
    defaultMode: 'light',
    defaultAccent: '#2563eb',
    defaultFontPair: 'quiet-sans',
    defaultRadiusStyle: 'round',
    defaultHeroStyle: 'centered',
    defaultSectionOrder: templateOrder([
      'live-availability',
      'pricing',
      'courts',
      'offers',
      'events',
      'gallery',
      'facilities',
    ]),
    defaultSectionToggles: { ...SECTION_TOGGLES },
  },
  'minimal-clean': {
    id: 'minimal-clean',
    name: 'Minimal Clean',
    tagline: 'Indoor courts and quiet booking',
    description: 'A restrained off-white layout that puts courts, prices and slots first.',
    legacyPreviewId: 'minimal',
    sportFocus: ['badminton', 'tennis', 'basketball'],
    defaultPalette: 'paper',
    defaultMode: 'light',
    defaultAccent: '#0f172a',
    defaultFontPair: 'quiet-sans',
    defaultRadiusStyle: 'soft',
    defaultHeroStyle: 'compact',
    defaultSectionOrder: templateOrder([
      'live-availability',
      'courts',
      'about',
      'pricing',
      'facilities',
      'gallery',
      'reviews',
    ]),
    defaultSectionToggles: { ...SECTION_TOGGLES },
  },
  'classic-cricket': {
    id: 'classic-cricket',
    name: 'Classic Cricket',
    tagline: 'Cricket grounds and heritage clubs',
    description: 'Cream paper, maroon ink and a serif voice for box cricket and long-standing clubs.',
    legacyPreviewId: 'classic',
    sportFocus: ['cricket', 'box-cricket', 'football-7'],
    defaultPalette: 'heritage',
    defaultMode: 'light',
    defaultAccent: '#991b1b',
    defaultFontPair: 'cricket-club',
    defaultRadiusStyle: 'soft',
    defaultHeroStyle: 'editorial',
    defaultSectionOrder: templateOrder([
      'live-availability',
      'pricing',
      'courts',
      'about',
      'reviews',
      'gallery',
      'rules',
    ]),
    defaultSectionToggles: { ...SECTION_TOGGLES },
  },
};

export function getSiteTemplate(id: SiteTemplateId | string | null | undefined): SiteTemplateDefinition {
  return typeof id === 'string' && id in SITE_TEMPLATES
    ? SITE_TEMPLATES[id as SiteTemplateId]
    : SITE_TEMPLATES[DEFAULT_SITE_TEMPLATE_ID];
}

export function createEmptySiteContent(): SiteContent {
  return {
    headline: null,
    subheadline: null,
    about: null,
    highlights: [],
    facilities: [],
    offers: [],
    events: [],
    coaching: null,
    rules: [],
    faq: [],
    seoTitle: null,
    seoDescription: null,
    contact: {
      phone: null,
      whatsapp: null,
      email: null,
      address: null,
      mapsUrl: null,
    },
  };
}

export function createEmptySiteMedia(): SiteMedia {
  return {
    logoUrl: null,
    heroImageUrl: null,
    gallery: [],
  };
}

export function createDefaultSiteConfig(templateId: SiteTemplateId = DEFAULT_SITE_TEMPLATE_ID): SiteConfig {
  const template = getSiteTemplate(templateId);
  return {
    version: SITE_CONFIG_VERSION,
    templateId: template.id,
    palette: template.defaultPalette,
    accent: template.defaultAccent,
    mode: template.defaultMode,
    fontPair: template.defaultFontPair,
    radiusStyle: template.defaultRadiusStyle,
    heroStyle: template.defaultHeroStyle,
    sectionOrder: [...template.defaultSectionOrder],
    sectionToggles: { ...template.defaultSectionToggles },
    content: createEmptySiteContent(),
    media: createEmptySiteMedia(),
    social: {},
    language: 'en',
  };
}

export function applySiteTemplate(config: SiteConfig, templateId: SiteTemplateId): SiteConfig {
  const template = getSiteTemplate(templateId);
  return {
    ...config,
    version: SITE_CONFIG_VERSION,
    templateId: template.id,
    palette: template.defaultPalette,
    accent: template.defaultAccent,
    mode: template.defaultMode,
    fontPair: template.defaultFontPair,
    radiusStyle: template.defaultRadiusStyle,
    heroStyle: template.defaultHeroStyle,
    sectionOrder: [...template.defaultSectionOrder],
    sectionToggles: { ...config.sectionToggles },
    content: { ...config.content },
    media: { ...config.media },
    social: { ...config.social },
  };
}

import type { VenueLayoutVariant, VenueThemeId } from '@/lib/venue-theme';

/**
 * LOCAL TEMPLATE ADAPTER - phase4/preview
 *
 * The Phase 2 venue-site registry will publish the canonical template families.
 * Until that branch lands, onboarding maps six template directions onto the
 * existing venue themes plus the allow-listed layout variants. The mapping is
 * deliberately data-only so the template picker can be pointed at the registry
 * without changing step components.
 */

export type OnboardingTemplateHero = 'photo' | 'split' | 'type' | 'editorial';

export interface OnboardingTemplate {
  id: string;
  name: string;
  tagline: string;
  description: string;
  themeId: VenueThemeId;
  layout: VenueLayoutVariant;
  hero: OnboardingTemplateHero;
  accent: string;
  swatches: readonly [string, string, string];
}

export const ONBOARDING_TEMPLATES: readonly OnboardingTemplate[] = [
  {
    id: 'stadium-night',
    name: 'Stadium Night',
    tagline: 'Floodlit football and box cricket',
    description: 'A dark, cinematic stage with a bright signal colour for night games.',
    themeId: 'midnight-arena',
    layout: 'split',
    hero: 'photo',
    accent: '#c9f16c',
    swatches: ['#070C11', '#0D151D', '#c9f16c'],
  },
  {
    id: 'fresh-pitch',
    name: 'Fresh Pitch',
    tagline: 'Multi-sport neighbourhood turf',
    description: 'Warm paper surfaces, deep green ink and a calm matchday rhythm.',
    themeId: 'field-green',
    layout: 'classic',
    hero: 'photo',
    accent: '#1e5b43',
    swatches: ['#F5F8F3', '#FFFFFF', '#1e5b43'],
  },
  {
    id: 'big-type',
    name: 'Big Type',
    tagline: 'Football and events with a loud poster feel',
    description: 'Oversized headlines and strong blocks instead of a picture-first hero.',
    themeId: 'field-green',
    layout: 'editorial',
    hero: 'type',
    accent: '#4f6b1f',
    swatches: ['#E9E3D5', '#17211b', '#4f6b1f'],
  },
  {
    id: 'court-pop',
    name: 'Court Pop',
    tagline: 'Basketball and indoor courts',
    description: 'Colour-blocked sections with rounded cards and a playful booking panel.',
    themeId: 'clean-court',
    layout: 'split',
    hero: 'split',
    accent: '#a8541c',
    swatches: ['#F8F7F2', '#2550a4', '#f3b55f'],
  },
  {
    id: 'minimal-clean',
    name: 'Minimal Clean',
    tagline: 'Indoor courts and quiet premium spaces',
    description: 'Airy spacing, thin rules and restrained type for a considered venue.',
    themeId: 'clean-court',
    layout: 'classic',
    hero: 'type',
    accent: '#1f3a5f',
    swatches: ['#F8F7F2', '#FFFFFF', '#1f3a5f'],
  },
  {
    id: 'classic-cricket',
    name: 'Classic Cricket',
    tagline: 'Cricket grounds with a heritage feel',
    description: 'Warm neutrals, serif accents and a scorecard-like rate table.',
    themeId: 'field-green',
    layout: 'editorial',
    hero: 'editorial',
    accent: '#7a3e2f',
    swatches: ['#F4EDDD', '#7a3e2f', '#17211b'],
  },
] as const;

export const DEFAULT_TEMPLATE_ID = 'fresh-pitch';

const TEMPLATE_SECTION_PREFIX = 'template__';

const THEME_FALLBACK_TEMPLATE: Record<VenueThemeId, string> = {
  'field-green': 'fresh-pitch',
  'midnight-arena': 'stadium-night',
  'clean-court': 'minimal-clean',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function templateSectionKey(templateId: string): string {
  return `${TEMPLATE_SECTION_PREFIX}${templateId}`;
}

export function getOnboardingTemplate(value: unknown): OnboardingTemplate {
  return ONBOARDING_TEMPLATES.find((template) => template.id === value) ?? ONBOARDING_TEMPLATES[1];
}

/**
 * Reads the selected template from the draft payload. The key lives in
 * `branding.sections` because the current finalize schema already keeps a
 * `Record<string, boolean>` there. Phase 4 flow can promote this to a first-class
 * `branding.template` field without rewriting the picker.
 */
export function templateIdFromBranding(branding: unknown): string {
  const record = isRecord(branding) ? branding : {};
  const sections = isRecord(record.sections) ? record.sections : {};
  for (const template of ONBOARDING_TEMPLATES) {
    if (sections[templateSectionKey(template.id)] === true) return template.id;
  }
  const theme = typeof record.theme === 'string' ? record.theme : '';
  if (theme in THEME_FALLBACK_TEMPLATE) {
    return THEME_FALLBACK_TEMPLATE[theme as VenueThemeId];
  }
  return DEFAULT_TEMPLATE_ID;
}

export function templateIdFromData(data: { branding?: unknown } | null | undefined): string {
  return templateIdFromBranding(data?.branding);
}

export function applyTemplateToBranding(
  branding: unknown,
  template: OnboardingTemplate,
): { theme: VenueThemeId; accent: string; sections: Record<string, boolean> } {
  const record = isRecord(branding) ? branding : {};
  const existingSections = isRecord(record.sections) ? record.sections : {};
  const sections: Record<string, boolean> = {};

  for (const [key, value] of Object.entries(existingSections)) {
    if (key.startsWith(TEMPLATE_SECTION_PREFIX)) continue;
    if (typeof value === 'boolean') sections[key] = value;
  }
  sections[templateSectionKey(template.id)] = true;

  return {
    theme: template.themeId,
    accent: template.accent,
    sections,
  };
}

export function templateSwatchColors(template: OnboardingTemplate): readonly [string, string, string] {
  return template.swatches;
}

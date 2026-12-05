import {
  parseVenueBranding,
  type VenueBrandingConfig,
  type VenueSectionKey,
} from '@/lib/venue-theme';
import { parseSiteConfig } from './schema';
import { normalizeSectionOrder } from './registry';
import { createDefaultSiteConfig } from './templates';
import {
  isSiteTemplateId,
  type SiteConfig,
  type SiteSectionId,
  type SiteSectionToggles,
  type SiteTemplateId,
} from './types';

export interface SiteConfigFallback {
  about?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
}

const LEGACY_THEME_TO_TEMPLATE: Record<string, SiteTemplateId> = {
  'midnight-arena': 'stadium-night',
  'clean-court': 'minimal-clean',
  'field-green': 'fresh-pitch',
};

const LEGACY_SECTION_TO_CANONICAL: Partial<Record<VenueSectionKey, SiteSectionId>> = {
  hero: 'hero',
  gallery: 'gallery',
  about: 'about',
  courts: 'courts',
  availability: 'live-availability',
  reviews: 'reviews',
  location: 'location',
  contact: 'contact',
};

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function coerceRecord(input: unknown): UnknownRecord {
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed || trimmed.length > 100_000) return {};
    try {
      const parsed: unknown = JSON.parse(trimmed);
      return isRecord(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return isRecord(input) ? input : {};
}

export function templateIdFromLegacyBranding(raw: unknown, legacy: VenueBrandingConfig): SiteTemplateId {
  const record = coerceRecord(raw);
  const direct = record.templateId ?? record.template_id ?? record.template;
  if (isSiteTemplateId(direct)) return direct;

  const sections = isRecord(record.sections) ? record.sections : {};
  for (const key of Object.keys(sections)) {
    if (!key.startsWith('template__')) continue;
    const candidate = key.slice('template__'.length);
    if (sections[key] === true && isSiteTemplateId(candidate)) return candidate;
  }

  return LEGACY_THEME_TO_TEMPLATE[legacy.theme] ?? 'fresh-pitch';
}

export function looksLikeCanonicalSiteConfig(input: unknown): boolean {
  const raw = coerceRecord(input);
  if (isSiteTemplateId(raw.templateId)) return true;
  return isRecord(raw.sectionToggles) || isRecord(raw.content);
}

function mapLegacySectionOrder(input: unknown): SiteSectionId[] {
  if (!Array.isArray(input)) return [];
  const order: SiteSectionId[] = [];
  for (const item of input) {
    if (typeof item !== 'string') continue;
    const canonical = LEGACY_SECTION_TO_CANONICAL[item as VenueSectionKey];
    if (canonical && !order.includes(canonical)) order.push(canonical);
  }
  return order;
}

function legacySectionArray(input: unknown): { key: VenueSectionKey; enabled: boolean }[] {
  if (!Array.isArray(input)) return [];
  const entries: { key: VenueSectionKey; enabled: boolean }[] = [];
  for (const item of input) {
    if (typeof item === 'string') {
      entries.push({ key: item as VenueSectionKey, enabled: true });
      continue;
    }
    if (!isRecord(item)) continue;
    const key = item.key ?? item.type ?? item.id;
    if (typeof key !== 'string') continue;
    const enabled =
      typeof item.enabled === 'boolean'
        ? item.enabled
        : typeof item.visible === 'boolean'
          ? item.visible
          : true;
    entries.push({ key: key as VenueSectionKey, enabled });
  }
  return entries;
}

export function siteConfigFromLegacyBranding(
  input: unknown,
  fallback: SiteConfigFallback = {},
): SiteConfig {
  const raw = coerceRecord(input);
  const legacy = parseVenueBranding(raw);
  const templateId = templateIdFromLegacyBranding(raw, legacy);
  const base = createDefaultSiteConfig(templateId);
  const toggles: SiteSectionToggles = { ...base.sectionToggles };

  for (const [legacyKey, canonicalId] of Object.entries(LEGACY_SECTION_TO_CANONICAL)) {
    if (!canonicalId) continue;
    const enabled = legacy.sections[legacyKey as VenueSectionKey];
    if (typeof enabled === 'boolean') toggles[canonicalId] = enabled;
  }

  const sectionArray = legacySectionArray(raw.sections);
  for (const entry of sectionArray) {
    const canonicalId = LEGACY_SECTION_TO_CANONICAL[entry.key];
    if (canonicalId) toggles[canonicalId] = entry.enabled;
  }

  const arrayOrder = sectionArray
    .map((entry) => LEGACY_SECTION_TO_CANONICAL[entry.key])
    .filter((id): id is SiteSectionId => Boolean(id));
  const legacyOrder = [
    ...arrayOrder,
    ...mapLegacySectionOrder(raw.sectionOrder ?? raw.section_order),
  ];

  return parseSiteConfig({
    ...base,
    templateId,
    mode: legacy.theme === 'midnight-arena' ? 'dark' : base.mode,
    accent: legacy.accent || base.accent,
    sectionToggles: toggles,
    sectionOrder: normalizeSectionOrder([...legacyOrder, ...base.sectionOrder]),
    content: {
      ...base.content,
      about: fallback.about ?? null,
      seoTitle: legacy.seo.title ?? fallback.seoTitle ?? null,
      seoDescription: legacy.seo.description ?? fallback.seoDescription ?? null,
    },
    media: {
      logoUrl: legacy.logoUrl,
      heroImageUrl: legacy.heroImage,
      gallery: legacy.gallery,
    },
    social: legacy.social,
  });
}

export function enforceRequiredSiteSections(config: SiteConfig): SiteConfig {
  return {
    ...config,
    sectionOrder: normalizeSectionOrder(config.sectionOrder),
    sectionToggles: {
      ...config.sectionToggles,
      hero: true,
      'live-availability': true,
      contact: true,
      footer: true,
    },
  };
}

export function resolveSiteConfigFromBranding(
  input: unknown,
  fallback: SiteConfigFallback = {},
): SiteConfig {
  if (looksLikeCanonicalSiteConfig(input)) {
    return enforceRequiredSiteSections(parseSiteConfig(input));
  }
  return enforceRequiredSiteSections(siteConfigFromLegacyBranding(input, fallback));
}

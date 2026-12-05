import {
  VENUE_SECTION_KEYS,
  parseVenueBranding,
  type VenueBrandingConfig,
  type VenueLayoutVariant,
  type VenueSectionKey,
  type VenueSocialLinks,
  type VenueThemeId,
} from '@/lib/venue-theme';
import { isSafePublicImageUrl } from '@/lib/url-safety';
import { resolveSiteConfigFromBranding } from './resolve';
import { parseSiteConfig } from './schema';
import type { SiteConfig, SiteSectionId } from './types';

export const VENUE_SITE_CONFIG_VERSION = 1;
export const VENUE_SITE_SECTION_KEYS = VENUE_SECTION_KEYS;
export const VENUE_SITE_REQUIRED_SECTIONS: readonly VenueSectionKey[] = ['availability', 'contact'];

export type VenueSiteSectionKey = VenueSectionKey;

export interface VenueSiteSectionSetting {
  key: VenueSiteSectionKey;
  enabled: boolean;
}

export interface VenueSiteSeo {
  title: string | null;
  description: string | null;
  shareImage: string | null;
}

export interface VenueSiteConfig {
  schemaVersion: typeof VENUE_SITE_CONFIG_VERSION;
  templateId: string;
  theme: VenueThemeId;
  accent: string;
  layout: VenueLayoutVariant;
  logoUrl: string | null;
  heroImage: string | null;
  gallery: string[];
  sections: VenueSiteSectionSetting[];
  seo: VenueSiteSeo;
  social: VenueSocialLinks;
  canonical: SiteConfig;
}

type UnknownRecord = Record<string, unknown>;

const LEGACY_TO_CANONICAL: Partial<Record<VenueSectionKey, SiteSectionId>> = {
  hero: 'hero',
  gallery: 'gallery',
  about: 'about',
  courts: 'courts',
  availability: 'live-availability',
  reviews: 'reviews',
  location: 'location',
  contact: 'contact',
};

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

function canonicalSections(config: SiteConfig): VenueSiteSectionSetting[] {
  const order = config.sectionOrder
    .map((id) => {
      const entry = (Object.entries(LEGACY_TO_CANONICAL) as [VenueSectionKey, SiteSectionId][]).find(
        ([, canonical]) => canonical === id,
      );
      return entry ? entry[0] : null;
    })
    .filter((key): key is VenueSectionKey => key !== null);

  const seen = new Set<VenueSectionKey>();
  const result: VenueSiteSectionSetting[] = [];
  for (const key of order) {
    if (seen.has(key)) continue;
    seen.add(key);
    const canonicalId = LEGACY_TO_CANONICAL[key];
    result.push({ key, enabled: canonicalId ? config.sectionToggles[canonicalId] : true });
  }
  for (const key of VENUE_SITE_SECTION_KEYS) {
    if (seen.has(key)) continue;
    const canonicalId = LEGACY_TO_CANONICAL[key];
    result.push({ key, enabled: canonicalId ? config.sectionToggles[canonicalId] : true });
  }
  return result;
}

function legacySectionsObject(config: SiteConfig): Record<VenueSectionKey, boolean> {
  const sections = {} as Record<VenueSectionKey, boolean>;
  for (const key of VENUE_SITE_SECTION_KEYS) {
    const canonicalId = LEGACY_TO_CANONICAL[key];
    sections[key] = canonicalId ? config.sectionToggles[canonicalId] : true;
  }
  return sections;
}

function shareImageFor(raw: UnknownRecord, canonical: SiteConfig): string | null {
  const seo = isRecord(raw.seo) ? raw.seo : {};
  const candidate = raw.shareImage ?? raw.share_image ?? raw.ogImage ?? raw.og_image ?? seo.shareImage ?? seo.image;
  if (typeof candidate === 'string' && isSafePublicImageUrl(candidate)) return candidate;
  return canonical.media.heroImageUrl;
}

/**
 * Server and client safe normaliser. Canonical SiteConfig fields always survive
 * the round trip to storage so the public renderer never loses template, palette,
 * font, hero, section order or owner-written content.
 */
export function normalizeVenueSiteConfig(input?: unknown): VenueSiteConfig {
  const raw = coerceRecord(input);
  const branding = parseVenueBranding(raw);
  const canonical = resolveSiteConfigFromBranding(raw);

  return {
    schemaVersion: VENUE_SITE_CONFIG_VERSION,
    templateId: canonical.templateId,
    theme: branding.theme,
    accent: canonical.accent,
    layout: branding.layout,
    logoUrl: canonical.media.logoUrl,
    heroImage: canonical.media.heroImageUrl,
    gallery: canonical.media.gallery,
    sections: canonicalSections(canonical),
    seo: {
      title: canonical.content.seoTitle,
      description: canonical.content.seoDescription,
      shareImage: shareImageFor(raw, canonical),
    },
    social: canonical.social,
    canonical,
  };
}

export function toPersistedVenueSiteConfig(config: VenueSiteConfig): Record<string, unknown> {
  const canonical = parseSiteConfig(config.canonical);
  return {
    ...canonical,
    socials: canonical.social,
    sections: legacySectionsObject(canonical),
  };
}

export function venueSiteConfigToBranding(config: VenueSiteConfig): VenueBrandingConfig {
  return {
    theme: config.theme,
    accent: config.canonical.accent,
    logoUrl: config.canonical.media.logoUrl,
    heroImage: config.canonical.media.heroImageUrl,
    gallery: config.canonical.media.gallery,
    sections: legacySectionsObject(config.canonical),
    layout: config.layout,
    seo: {
      title: config.canonical.content.seoTitle,
      description: config.canonical.content.seoDescription,
    },
    social: config.canonical.social,
  };
}

export function isVenueSiteSectionEnabled(config: VenueSiteConfig, key: VenueSiteSectionKey): boolean {
  const canonicalKey = LEGACY_TO_CANONICAL[key];
  if (!canonicalKey) return true;
  if (config.canonical.sectionToggles[canonicalKey]) return true;
  return key === 'availability' || key === 'contact';
}

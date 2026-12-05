export const SITE_CONFIG_VERSION = 1 as const;

export const SITE_TEMPLATE_IDS = [
  'stadium-night',
  'fresh-pitch',
  'big-type',
  'court-pop',
  'minimal-clean',
  'classic-cricket',
] as const;

export type SiteTemplateId = (typeof SITE_TEMPLATE_IDS)[number];

export function isSiteTemplateId(value: unknown): value is SiteTemplateId {
  return typeof value === 'string' && (SITE_TEMPLATE_IDS as readonly string[]).includes(value);
}

export const SITE_PALETTE_IDS = ['floodlight', 'pitch', 'paper', 'sand', 'sky', 'heritage'] as const;

export type SitePaletteId = (typeof SITE_PALETTE_IDS)[number];

export function isSitePaletteId(value: unknown): value is SitePaletteId {
  return typeof value === 'string' && (SITE_PALETTE_IDS as readonly string[]).includes(value);
}

export const SITE_COLOR_MODES = ['light', 'dark'] as const;

export type SiteColorMode = (typeof SITE_COLOR_MODES)[number];

export const SITE_FONT_PAIR_IDS = [
  'pitch-modern',
  'classic-editorial',
  'stadium-display',
  'editorial-poster',
  'quiet-sans',
  'cricket-club',
] as const;

export type SiteFontPairId = (typeof SITE_FONT_PAIR_IDS)[number];

export const SITE_RADIUS_STYLE_IDS = ['sharp', 'soft', 'round'] as const;

export type SiteRadiusStyle = (typeof SITE_RADIUS_STYLE_IDS)[number];

export const SITE_HERO_STYLE_IDS = ['split', 'full-bleed', 'poster', 'editorial', 'compact', 'centered'] as const;

export type SiteHeroStyle = (typeof SITE_HERO_STYLE_IDS)[number];

export const SITE_SECTION_IDS = [
  'hero',
  'live-availability',
  'pricing',
  'courts',
  'facilities',
  'gallery',
  'about',
  'offers',
  'events',
  'coaching',
  'location',
  'reviews',
  'rules',
  'faq',
  'contact',
  'footer',
] as const;

export type SiteSectionId = (typeof SITE_SECTION_IDS)[number];

export function isSiteSectionId(value: unknown): value is SiteSectionId {
  return typeof value === 'string' && (SITE_SECTION_IDS as readonly string[]).includes(value);
}

export type SiteSectionToggles = Record<SiteSectionId, boolean>;

export const SITE_SOCIAL_KEYS = ['instagram', 'facebook', 'website', 'youtube', 'x'] as const;

export type SiteSocialKey = (typeof SITE_SOCIAL_KEYS)[number];

export type SiteSocialLinks = Partial<Record<SiteSocialKey, string>>;

export const SITE_LANGUAGE_CODES = ['en', 'hi', 'mr', 'ta', 'te', 'kn'] as const;

export type SiteLanguageCode = (typeof SITE_LANGUAGE_CODES)[number];

export interface SitePaletteColors {
  background: string;
  foreground: string;
  surface: string;
  surfaceForeground: string;
  muted: string;
  mutedForeground: string;
  border: string;
  primary: string;
  primaryForeground: string;
  accent: string;
  accentForeground: string;
  heroBackground: string;
  heroForeground: string;
  heroMuted: string;
}

export interface SitePalette {
  id: SitePaletteId;
  name: string;
  description: string;
  light: SitePaletteColors;
  dark: SitePaletteColors;
}

export interface SiteAccentPreset {
  id: string;
  name: string;
  hex: string;
}

export interface SiteFontPair {
  id: SiteFontPairId;
  name: string;
  description: string;
  displayFamily: string;
  bodyFamily: string;
  editorialFamily: string;
  displayWeight: number;
  displayTracking: string;
  displayTransform: 'none' | 'uppercase';
  editorialItalic: boolean;
}

export interface SiteRadiusStyleDefinition {
  id: SiteRadiusStyle;
  name: string;
  small: string;
  medium: string;
  large: string;
  pill: string;
}

export interface SiteHeroStyleDefinition {
  id: SiteHeroStyle;
  name: string;
  description: string;
  mediaFirst: boolean;
  fullBleed: boolean;
}

export interface SiteSectionDefinition {
  id: SiteSectionId;
  label: string;
  anchor: string;
  contentDependent: boolean;
}

export interface SiteLanguageDefinition {
  code: SiteLanguageCode;
  label: string;
  htmlLang: string;
}

export interface SiteOffer {
  title: string;
  description: string | null;
  badge: string | null;
  validUntil: string | null;
}

export interface SiteEvent {
  title: string;
  description: string | null;
  schedule: string | null;
}

export interface SiteCoaching {
  title: string;
  description: string | null;
  programs: string[];
}

export interface SiteFaqItem {
  question: string;
  answer: string;
}

export interface SiteContactContent {
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  address: string | null;
  mapsUrl: string | null;
}

export interface SiteContent {
  headline: string | null;
  subheadline: string | null;
  about: string | null;
  highlights: string[];
  facilities: string[];
  offers: SiteOffer[];
  events: SiteEvent[];
  coaching: SiteCoaching | null;
  rules: string[];
  faq: SiteFaqItem[];
  seoTitle: string | null;
  seoDescription: string | null;
  contact: SiteContactContent;
}

export interface SiteMedia {
  logoUrl: string | null;
  heroImageUrl: string | null;
  gallery: string[];
}

export interface SiteProSpecs {
  groundSize?: string;
  roofHeight?: string;
  turfSurface?: string;
}

export interface SiteConfig {
  version: typeof SITE_CONFIG_VERSION;
  templateId: SiteTemplateId;
  archetypeId?: string | null;
  proSpecs?: SiteProSpecs;
  palette: SitePaletteId;
  accent: string;
  mode: SiteColorMode;
  fontPair: SiteFontPairId;
  radiusStyle: SiteRadiusStyle;
  heroStyle: SiteHeroStyle;
  sectionOrder: SiteSectionId[];
  sectionToggles: SiteSectionToggles;
  content: SiteContent;
  media: SiteMedia;
  social: SiteSocialLinks;
  language: SiteLanguageCode;
}

export interface SiteTemplateDefinition {
  id: SiteTemplateId;
  name: string;
  tagline: string;
  description: string;
  legacyPreviewId: 'stadium' | 'fresh' | 'type' | 'pop' | 'minimal' | 'classic';
  sportFocus: string[];
  defaultPalette: SitePaletteId;
  defaultMode: SiteColorMode;
  defaultAccent: string;
  defaultFontPair: SiteFontPairId;
  defaultRadiusStyle: SiteRadiusStyle;
  defaultHeroStyle: SiteHeroStyle;
  defaultSectionOrder: SiteSectionId[];
  defaultSectionToggles: SiteSectionToggles;
}

export interface ResolvedSiteTheme {
  templateId: SiteTemplateId;
  paletteId: SitePaletteId;
  palette: SitePalette;
  mode: SiteColorMode;
  colors: SitePaletteColors;
  accent: string;
  accentForeground: string;
  fontPair: SiteFontPair;
  radiusStyle: SiteRadiusStyleDefinition;
  heroStyle: SiteHeroStyleDefinition;
  cssVars: Record<string, string>;
}

export interface SiteIndexingCheck {
  id: string;
  label: string;
  ok: boolean;
  weight: number;
  blocking: boolean;
}

export interface SiteIndexingReadiness {
  indexable: boolean;
  score: number;
  checks: SiteIndexingCheck[];
  blockers: string[];
}

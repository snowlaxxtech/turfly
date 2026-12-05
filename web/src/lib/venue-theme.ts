export const VENUE_THEME_IDS = ['field-green', 'midnight-arena', 'clean-court'] as const;

export type VenueThemeId = (typeof VENUE_THEME_IDS)[number];
export type VenueThemeMode = 'light' | 'dark';

export interface VenueThemeColors {
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  popover: string;
  popoverForeground: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  border: string;
  input: string;
  ring: string;
  heroBackground: string;
  heroForeground: string;
}

export interface VenueTheme {
  id: VenueThemeId;
  name: string;
  description: string;
  mode: VenueThemeMode;
  colors: VenueThemeColors;
}

export const VENUE_THEMES: Record<VenueThemeId, VenueTheme> = {
  'field-green': {
    id: 'field-green',
    name: 'Field Green',
    description: 'Deep forest ink, muted lime accents, and crisp white surfaces.',
    mode: 'light',
    colors: {
      background: '#F5F8F3',
      foreground: '#0C2318',
      card: '#FFFFFF',
      cardForeground: '#0C2318',
      popover: '#FFFFFF',
      popoverForeground: '#0C2318',
      primary: '#0E5A3A',
      primaryForeground: '#FFFFFF',
      secondary: '#E3ECE0',
      secondaryForeground: '#163124',
      muted: '#E7EEE3',
      mutedForeground: '#4B5F52',
      accent: '#5c7a24',
      accentForeground: '#FFFFFF',
      border: '#D6E1D2',
      input: '#D6E1D2',
      ring: '#0E5A3A',
      heroBackground: '#071C12',
      heroForeground: '#F4F9F5',
    },
  },
  'midnight-arena': {
    id: 'midnight-arena',
    name: 'Midnight Arena',
    description: 'A cinematic charcoal-navy stage with a restrained bright-green signal.',
    mode: 'dark',
    colors: {
      background: '#070C11',
      foreground: '#EFF6F2',
      card: '#0D151D',
      cardForeground: '#EFF6F2',
      popover: '#0D151D',
      popoverForeground: '#EFF6F2',
      primary: '#4ADE80',
      primaryForeground: '#052012',
      secondary: '#121C25',
      secondaryForeground: '#D8E7DF',
      muted: '#121C25',
      mutedForeground: '#9DB0A8',
      accent: '#34d399',
      accentForeground: '#07130D',
      border: '#1E2C36',
      input: '#1E2C36',
      ring: '#6EE7A8',
      heroBackground: '#05090D',
      heroForeground: '#F0F7F3',
    },
  },
  'clean-court': {
    id: 'clean-court',
    name: 'Clean Court',
    description: 'Off-white surfaces, ink typography, and a restrained clay court accent.',
    mode: 'light',
    colors: {
      background: '#F8F7F2',
      foreground: '#171A1C',
      card: '#FFFFFF',
      cardForeground: '#171A1C',
      popover: '#FFFFFF',
      popoverForeground: '#171A1C',
      primary: '#1F3A5F',
      primaryForeground: '#FFFFFF',
      secondary: '#ECEAE3',
      secondaryForeground: '#24282B',
      muted: '#EEECE5',
      mutedForeground: '#5B5F63',
      accent: '#a84b2f',
      accentForeground: '#FFFFFF',
      border: '#DCD9D0',
      input: '#DCD9D0',
      ring: '#1F3A5F',
      heroBackground: '#171A1C',
      heroForeground: '#F8F7F2',
    },
  },
};

export const DEFAULT_VENUE_THEME_ID: VenueThemeId = 'field-green';
export const DEFAULT_VENUE_THEME: VenueTheme = VENUE_THEMES[DEFAULT_VENUE_THEME_ID];

export const VENUE_SECTION_KEYS = [
  'hero',
  'highlights',
  'gallery',
  'about',
  'courts',
  'availability',
  'reviews',
  'location',
  'contact',
] as const;

export type VenueSectionKey = (typeof VENUE_SECTION_KEYS)[number];
export type VenueSectionVisibility = Record<VenueSectionKey, boolean>;

export const DEFAULT_VENUE_SECTIONS: Readonly<VenueSectionVisibility> = Object.freeze({
  hero: true,
  highlights: true,
  gallery: true,
  about: true,
  courts: true,
  availability: true,
  reviews: true,
  location: true,
  contact: true,
});

export const VENUE_LAYOUT_VARIANTS = ['classic', 'split', 'editorial'] as const;

export type VenueLayoutVariant = (typeof VENUE_LAYOUT_VARIANTS)[number];

export const VENUE_SOCIAL_KEYS = ['instagram', 'facebook', 'website', 'youtube', 'x'] as const;

export type VenueSocialKey = (typeof VENUE_SOCIAL_KEYS)[number];
export type VenueSocialLinks = Partial<Record<VenueSocialKey, string>>;

export interface VenueSeoFields {
  title: string | null;
  description: string | null;
}

export interface VenueBrandingConfig {
  theme: VenueThemeId;
  accent: string;
  logoUrl: string | null;
  heroImage: string | null;
  gallery: string[];
  sections: VenueSectionVisibility;
  layout: VenueLayoutVariant;
  seo: VenueSeoFields;
  social: VenueSocialLinks;
}

export interface ResolvedVenueTheme extends VenueTheme {
  themeId: VenueThemeId;
  theme: VenueTheme;
  accent: string;
  accentForeground: string;
  branding: VenueBrandingConfig;
  cssVars: Record<string, string>;
}

type UnknownRecord = Record<string, unknown>;

const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const MAX_URL_LENGTH = 2048;
const MAX_GALLERY_IMAGES = 24;
const MIN_ACCENT_CONTRAST = 4.5;
const LIGHT_ACCENT_FOREGROUND = '#FFFFFF';
const DARK_ACCENT_FOREGROUND = '#07130D';

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function coerceRecord(input: unknown): UnknownRecord {
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed || trimmed.length > 20_000) return {};
    try {
      const parsed: unknown = JSON.parse(trimmed);
      return isRecord(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return isRecord(input) ? input : {};
}

function normalizeHexColor(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!HEX_COLOR.test(trimmed)) return null;
  const raw = trimmed.slice(1);
  const expanded = raw.length === 3 ? raw.split('').map((character) => character + character).join('') : raw;
  return `#${expanded.toLowerCase()}`;
}

function hexToRgb(hex: string): [number, number, number] {
  const normalized = normalizeHexColor(hex) ?? '#000000';
  const raw = normalized.slice(1);
  return [
    Number.parseInt(raw.slice(0, 2), 16),
    Number.parseInt(raw.slice(2, 4), 16),
    Number.parseInt(raw.slice(4, 6), 16),
  ];
}

function channelLuminance(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(hex: string): number {
  const [red, green, blue] = hexToRgb(hex);
  return 0.2126 * channelLuminance(red) + 0.7152 * channelLuminance(green) + 0.0722 * channelLuminance(blue);
}

function contrastRatio(first: string, second: string): number {
  const firstLuminance = relativeLuminance(first);
  const secondLuminance = relativeLuminance(second);
  const lighter = Math.max(firstLuminance, secondLuminance);
  const darker = Math.min(firstLuminance, secondLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

function roundColorComponent(value: number): number {
  return Math.round(value * 100) / 100;
}

function hexToHslTriplet(hex: string): string {
  const [red, green, blue] = hexToRgb(hex).map((channel) => channel / 255);
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  const lightness = (max + min) / 2;
  let hue = 0;
  let saturation = 0;

  if (delta !== 0) {
    saturation = delta / (1 - Math.abs(2 * lightness - 1));
    if (max === red) hue = ((green - blue) / delta) % 6;
    else if (max === green) hue = (blue - red) / delta + 2;
    else hue = (red - green) / delta + 4;
    hue *= 60;
    if (hue < 0) hue += 360;
  }

  return `${roundColorComponent(hue)} ${roundColorComponent(saturation * 100)}% ${roundColorComponent(lightness * 100)}%`;
}

function bestAccentForeground(accent: string): string {
  return contrastRatio(accent, LIGHT_ACCENT_FOREGROUND) >= contrastRatio(accent, DARK_ACCENT_FOREGROUND)
    ? LIGHT_ACCENT_FOREGROUND
    : DARK_ACCENT_FOREGROUND;
}

function accentMeetsContrast(accent: string, theme: VenueTheme): boolean {
  const foreground = bestAccentForeground(accent);
  const foregroundContrast = contrastRatio(accent, foreground);
  const surfaceContrast = Math.min(
    contrastRatio(accent, theme.colors.background),
    contrastRatio(accent, theme.colors.card),
  );
  return foregroundContrast >= MIN_ACCENT_CONTRAST && surfaceContrast >= MIN_ACCENT_CONTRAST;
}

function parseThemeId(value: unknown): VenueThemeId {
  if (typeof value !== 'string') return DEFAULT_VENUE_THEME_ID;
  const normalized = value.trim().toLowerCase();
  return (VENUE_THEME_IDS as readonly string[]).includes(normalized)
    ? (normalized as VenueThemeId)
    : DEFAULT_VENUE_THEME_ID;
}

function resolveTheme(theme: VenueTheme | VenueThemeId): VenueTheme {
  return typeof theme === 'string' ? VENUE_THEMES[theme] ?? DEFAULT_VENUE_THEME : theme;
}

function resolveAccent(theme: VenueTheme, value: unknown): string {
  const normalized = normalizeHexColor(value);
  if (normalized && accentMeetsContrast(normalized, theme)) return normalized;
  return normalizeHexColor(theme.colors.accent) ?? theme.colors.accent;
}

function sanitizeUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) return null;
  if (/[\u0000-\u001F\u007F\s<>{}`\\]/.test(trimmed)) return null;
  if (trimmed.startsWith('/')) {
    return trimmed.startsWith('//') ? null : trimmed;
  }
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'https:') return null;
    if (url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function sanitizeText(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.replace(/\s+/g, ' ').trim();
  if (!trimmed || trimmed.length > maxLength) return null;
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return null;
  if (/[<>{}`\\]/.test(trimmed)) return null;
  if (/javascript:|url\s*\(|expression\s*\(/i.test(trimmed)) return null;
  return trimmed;
}

function sanitizeGallery(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const gallery: string[] = [];
  for (const item of value) {
    const url = sanitizeUrl(item);
    if (url && !gallery.includes(url)) gallery.push(url);
    if (gallery.length >= MAX_GALLERY_IMAGES) break;
  }
  return gallery;
}

function parseSections(value: unknown): VenueSectionVisibility {
  const source = isRecord(value) ? value : {};
  const sections = {} as VenueSectionVisibility;
  for (const key of VENUE_SECTION_KEYS) {
    const visibility = source[key];
    sections[key] = typeof visibility === 'boolean' ? visibility : true;
  }
  return sections;
}

function parseLayout(value: unknown): VenueLayoutVariant {
  if (typeof value !== 'string') return 'classic';
  const normalized = value.trim().toLowerCase();
  return (VENUE_LAYOUT_VARIANTS as readonly string[]).includes(normalized)
    ? (normalized as VenueLayoutVariant)
    : 'classic';
}

function parseSocial(source: UnknownRecord, raw: UnknownRecord): VenueSocialLinks {
  const social: VenueSocialLinks = {};
  for (const key of VENUE_SOCIAL_KEYS) {
    const url = sanitizeUrl(source[key] ?? raw[key]);
    if (url) social[key] = url;
  }
  return social;
}

export function parseVenueBranding(input?: unknown): VenueBrandingConfig {
  const raw = coerceRecord(input);
  const themeId = parseThemeId(raw.theme ?? raw.themePreset ?? raw.theme_preset ?? raw.preset);
  const theme = VENUE_THEMES[themeId];
  const seo = isRecord(raw.seo) ? raw.seo : {};
  const socialSource: UnknownRecord = {
    ...(isRecord(raw.social_links) ? raw.social_links : {}),
    ...(isRecord(raw.socialLinks) ? raw.socialLinks : {}),
    ...(isRecord(raw.socials) ? raw.socials : {}),
    ...(isRecord(raw.social) ? raw.social : {}),
  };

  return {
    theme: themeId,
    accent: resolveAccent(theme, raw.accent ?? raw.accentColor ?? raw.accent_color),
    logoUrl: sanitizeUrl(raw.logoUrl ?? raw.logo_url),
    heroImage: sanitizeUrl(raw.heroImage ?? raw.hero_image ?? raw.coverImage ?? raw.cover_image),
    gallery: sanitizeGallery(raw.gallery ?? raw.galleryImages ?? raw.gallery_images),
    sections: parseSections(raw.sections ?? raw.sectionVisibility ?? raw.section_visibility),
    layout: parseLayout(raw.layout ?? raw.layoutVariant ?? raw.layout_variant),
    seo: {
      title: sanitizeText(seo.title ?? raw.seoTitle ?? raw.seo_title, 70),
      description: sanitizeText(seo.description ?? raw.seoDescription ?? raw.seo_description, 320),
    },
    social: parseSocial(socialSource, raw),
  };
}

export function themeToCssVars(theme: VenueTheme | VenueThemeId, accent?: string | null): Record<string, string> {
  const preset = resolveTheme(theme);
  const accentColor = resolveAccent(preset, accent);
  const accentForeground = bestAccentForeground(accentColor);

  return {
    '--background': hexToHslTriplet(preset.colors.background),
    '--foreground': hexToHslTriplet(preset.colors.foreground),
    '--card': hexToHslTriplet(preset.colors.card),
    '--card-foreground': hexToHslTriplet(preset.colors.cardForeground),
    '--popover': hexToHslTriplet(preset.colors.popover),
    '--popover-foreground': hexToHslTriplet(preset.colors.popoverForeground),
    '--primary': hexToHslTriplet(preset.colors.primary),
    '--primary-foreground': hexToHslTriplet(preset.colors.primaryForeground),
    '--secondary': hexToHslTriplet(preset.colors.secondary),
    '--secondary-foreground': hexToHslTriplet(preset.colors.secondaryForeground),
    '--muted': hexToHslTriplet(preset.colors.muted),
    '--muted-foreground': hexToHslTriplet(preset.colors.mutedForeground),
    '--accent': hexToHslTriplet(accentColor),
    '--accent-foreground': hexToHslTriplet(accentForeground),
    '--border': hexToHslTriplet(preset.colors.border),
    '--input': hexToHslTriplet(preset.colors.input),
    '--ring': hexToHslTriplet(preset.colors.ring),
    '--chart-grid': hexToHslTriplet(preset.colors.border),
    '--venue-theme': preset.id,
    '--venue-mode': preset.mode,
    '--venue-accent': accentColor,
    '--venue-accent-foreground': accentForeground,
    '--venue-background': preset.colors.background,
    '--venue-foreground': preset.colors.foreground,
    '--venue-card': preset.colors.card,
    '--venue-muted': preset.colors.muted,
    '--venue-border': preset.colors.border,
    '--venue-hero-background': preset.colors.heroBackground,
    '--venue-hero-foreground': preset.colors.heroForeground,
    '--venue-motion-duration': '280ms',
    '--venue-motion-ease': 'cubic-bezier(0.22, 1, 0.36, 1)',
  };
}

export function getVenueTheme(branding?: unknown): ResolvedVenueTheme {
  const parsed = parseVenueBranding(branding);
  const theme = VENUE_THEMES[parsed.theme];
  const accentForeground = bestAccentForeground(parsed.accent);

  return {
    ...theme,
    themeId: theme.id,
    theme,
    accent: parsed.accent,
    accentForeground,
    colors: { ...theme.colors, accent: parsed.accent, accentForeground },
    branding: parsed,
    cssVars: themeToCssVars(theme, parsed.accent),
  };
}

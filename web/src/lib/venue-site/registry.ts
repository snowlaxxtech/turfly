import {
  SITE_SECTION_IDS,
  type ResolvedSiteTheme,
  type SiteAccentPreset,
  type SiteConfig,
  type SiteFontPair,
  type SiteFontPairId,
  type SiteHeroStyle,
  type SiteHeroStyleDefinition,
  type SiteLanguageCode,
  type SiteLanguageDefinition,
  type SitePalette,
  type SitePaletteColors,
  type SitePaletteId,
  type SiteRadiusStyle,
  type SiteRadiusStyleDefinition,
  type SiteSectionDefinition,
  type SiteSectionId,
  type SiteSectionToggles,
} from './types';

export const DEFAULT_SITE_PALETTE_ID: SitePaletteId = 'pitch';
export const DEFAULT_SITE_FONT_PAIR_ID: SiteFontPairId = 'pitch-modern';
export const DEFAULT_SITE_RADIUS_STYLE: SiteRadiusStyle = 'soft';
export const DEFAULT_SITE_HERO_STYLE: SiteHeroStyle = 'split';
export const DEFAULT_SITE_LANGUAGE: SiteLanguageCode = 'en';

export const SITE_PALETTES: Record<SitePaletteId, SitePalette> = {
  floodlight: {
    id: 'floodlight',
    name: 'Floodlight',
    description: 'A dark stadium stage with a bright signal accent for night games.',
    light: {
      background: '#e9eee0',
      foreground: '#17211b',
      surface: '#ffffff',
      surfaceForeground: '#17211b',
      muted: '#dfe6d5',
      mutedForeground: '#4b5f52',
      border: '#c9d4bd',
      primary: '#1e5b43',
      primaryForeground: '#ffffff',
      accent: '#1e5b43',
      accentForeground: '#ffffff',
      heroBackground: '#07140e',
      heroForeground: '#f4f9f5',
      heroMuted: '#a9bfb3',
    },
    dark: {
      background: '#0b0f17',
      foreground: '#f8fafc',
      surface: '#131a26',
      surfaceForeground: '#f8fafc',
      muted: '#192233',
      mutedForeground: '#94a3b8',
      border: '#243044',
      primary: '#22c55e',
      primaryForeground: '#052e16',
      accent: '#22c55e',
      accentForeground: '#052e16',
      heroBackground: '#070a10',
      heroForeground: '#f8fafc',
      heroMuted: '#94a3b8',
    },
  },
  pitch: {
    id: 'pitch',
    name: 'Pitch',
    description: 'Warm organic minimalism with paper surfaces and deep grass green.',
    light: {
      background: '#faf8f5',
      foreground: '#1c1917',
      surface: '#ffffff',
      surfaceForeground: '#1c1917',
      muted: '#f0ede7',
      mutedForeground: '#57534e',
      border: '#e7e5e4',
      primary: '#15803d',
      primaryForeground: '#ffffff',
      accent: '#15803d',
      accentForeground: '#ffffff',
      heroBackground: '#15803d',
      heroForeground: '#ffffff',
      heroMuted: '#dcfce7',
    },
    dark: {
      background: '#0f1613',
      foreground: '#eae6db',
      surface: '#16241d',
      surfaceForeground: '#eae6db',
      muted: '#1b2a22',
      mutedForeground: '#9db0a8',
      border: '#263a2f',
      primary: '#c9f16c',
      primaryForeground: '#10210e',
      accent: '#c9f16c',
      accentForeground: '#10210e',
      heroBackground: '#07140e',
      heroForeground: '#f4f9f5',
      heroMuted: '#a9bfb3',
    },
  },
  paper: {
    id: 'paper',
    name: 'Paper',
    description: 'Quiet architectural minimal layout with crisp slate contrast.',
    light: {
      background: '#ffffff',
      foreground: '#0f172a',
      surface: '#f8fafc',
      surfaceForeground: '#0f172a',
      muted: '#f1f5f9',
      mutedForeground: '#64748b',
      border: '#e2e8f0',
      primary: '#0f172a',
      primaryForeground: '#ffffff',
      accent: '#0f172a',
      accentForeground: '#ffffff',
      heroBackground: '#f8fafc',
      heroForeground: '#0f172a',
      heroMuted: '#475569',
    },
    dark: {
      background: '#0f1613',
      foreground: '#f2efe6',
      surface: '#18211c',
      surfaceForeground: '#f2efe6',
      muted: '#1e2a23',
      mutedForeground: '#a6b0a8',
      border: '#2a3a31',
      primary: '#c9d9a6',
      primaryForeground: '#17211b',
      accent: '#c9d9a6',
      accentForeground: '#17211b',
      heroBackground: '#121b16',
      heroForeground: '#ffffff',
      heroMuted: '#b8c4ba',
    },
  },
  sand: {
    id: 'sand',
    name: 'Sand',
    description: 'Clean neo-brutalism and bento blocks with high-energy amber.',
    light: {
      background: '#f4f4f0',
      foreground: '#111827',
      surface: '#ffffff',
      surfaceForeground: '#111827',
      muted: '#e8e8e2',
      mutedForeground: '#4b5563',
      border: '#111827',
      primary: '#c2410c',
      primaryForeground: '#ffffff',
      accent: '#ea580c',
      accentForeground: '#111827',
      heroBackground: '#f4f4f0',
      heroForeground: '#111827',
      heroMuted: '#4b5563',
    },
    dark: {
      background: '#121b16',
      foreground: '#f2ecdd',
      surface: '#1a241d',
      surfaceForeground: '#f2ecdd',
      muted: '#202c24',
      mutedForeground: '#b8b09f',
      border: '#314036',
      primary: '#c9d9a6',
      primaryForeground: '#17211b',
      accent: '#c9d9a6',
      accentForeground: '#17211b',
      heroBackground: '#0e1511',
      heroForeground: '#f8f2e6',
      heroMuted: '#bebbaa',
    },
  },
  sky: {
    id: 'sky',
    name: 'Sky',
    description: 'Crisp high-contrast indoor court blue with rounded controls.',
    light: {
      background: '#f0f7ff',
      foreground: '#0f172a',
      surface: '#ffffff',
      surfaceForeground: '#0f172a',
      muted: '#e0efff',
      mutedForeground: '#475569',
      border: '#bfdbfe',
      primary: '#2563eb',
      primaryForeground: '#ffffff',
      accent: '#2563eb',
      accentForeground: '#ffffff',
      heroBackground: '#2563eb',
      heroForeground: '#ffffff',
      heroMuted: '#eff6ff',
    },
    dark: {
      background: '#0b1220',
      foreground: '#f2f5fa',
      surface: '#111b2e',
      surfaceForeground: '#f2f5fa',
      muted: '#162238',
      mutedForeground: '#a5b2c9',
      border: '#223148',
      primary: '#8fb3f5',
      primaryForeground: '#0b1220',
      accent: '#f3b55f',
      accentForeground: '#241a08',
      heroBackground: '#071020',
      heroForeground: '#ffffff',
      heroMuted: '#afc0de',
    },
  },
  heritage: {
    id: 'heritage',
    name: 'Heritage',
    description: 'Cream pavilion surfaces, clubhouse green ink and crimson accents.',
    light: {
      background: '#f7f5ee',
      foreground: '#143628',
      surface: '#ffffff',
      surfaceForeground: '#143628',
      muted: '#edeae0',
      mutedForeground: '#525b56',
      border: '#d6d1c4',
      primary: '#991b1b',
      primaryForeground: '#ffffff',
      accent: '#991b1b',
      accentForeground: '#ffffff',
      heroBackground: '#f7f5ee',
      heroForeground: '#143628',
      heroMuted: '#525b56',
    },
    dark: {
      background: '#121b16',
      foreground: '#f4eddd',
      surface: '#1b241e',
      surfaceForeground: '#f4eddd',
      muted: '#223028',
      mutedForeground: '#b6aa98',
      border: '#33433a',
      primary: '#d9a88f',
      primaryForeground: '#2a160f',
      accent: '#d9a88f',
      accentForeground: '#2a160f',
      heroBackground: '#0f1411',
      heroForeground: '#f8f2e6',
      heroMuted: '#c4b7a4',
    },
  },
};

export const SITE_ACCENT_PRESETS: readonly SiteAccentPreset[] = [
  { id: 'lime', name: 'Floodlight lime', hex: '#c9f16c' },
  { id: 'forest', name: 'Pitch forest', hex: '#1e5b43' },
  { id: 'clay', name: 'Clay court', hex: '#a84b2f' },
  { id: 'amber', name: 'Court amber', hex: '#b45309' },
  { id: 'blue', name: 'Court blue', hex: '#2550a4' },
  { id: 'maroon', name: 'Club maroon', hex: '#7a3e2f' },
];

const BODY_SANS = "'Hanken Grotesk Variable', 'Hanken Grotesk', system-ui, sans-serif";
const DISPLAY_SANS = "'Hanken Grotesk Variable', 'Hanken Grotesk', system-ui, sans-serif";
const SERIF = "'Tinos', 'Times New Roman', serif";

export const SITE_FONT_PAIRS: Record<SiteFontPairId, SiteFontPair> = {
  'pitch-modern': {
    id: 'pitch-modern',
    name: 'Pitch Modern',
    description: 'A clean grotesk voice with an italic serif accent for editorial lines.',
    displayFamily: DISPLAY_SANS,
    bodyFamily: BODY_SANS,
    editorialFamily: SERIF,
    displayWeight: 600,
    displayTracking: '-0.04em',
    displayTransform: 'none',
    editorialItalic: true,
  },
  'classic-editorial': {
    id: 'classic-editorial',
    name: 'Classic Editorial',
    description: 'A serif display face over a neutral sans body for a printed club feel.',
    displayFamily: SERIF,
    bodyFamily: BODY_SANS,
    editorialFamily: SERIF,
    displayWeight: 700,
    displayTracking: '-0.02em',
    displayTransform: 'none',
    editorialItalic: true,
  },
  'stadium-display': {
    id: 'stadium-display',
    name: 'Stadium Display',
    description: 'Tight uppercase display type built for floodlit posters.',
    displayFamily: DISPLAY_SANS,
    bodyFamily: BODY_SANS,
    editorialFamily: SERIF,
    displayWeight: 700,
    displayTracking: '-0.07em',
    displayTransform: 'uppercase',
    editorialItalic: true,
  },
  'editorial-poster': {
    id: 'editorial-poster',
    name: 'Editorial Poster',
    description: 'Large serif headlines with a quieter body voice.',
    displayFamily: SERIF,
    bodyFamily: BODY_SANS,
    editorialFamily: SERIF,
    displayWeight: 700,
    displayTracking: '-0.05em',
    displayTransform: 'none',
    editorialItalic: true,
  },
  'quiet-sans': {
    id: 'quiet-sans',
    name: 'Quiet Sans',
    description: 'Medium-weight sans type with generous space and no noise.',
    displayFamily: DISPLAY_SANS,
    bodyFamily: BODY_SANS,
    editorialFamily: SERIF,
    displayWeight: 500,
    displayTracking: '-0.03em',
    displayTransform: 'none',
    editorialItalic: true,
  },
  'cricket-club': {
    id: 'cricket-club',
    name: 'Cricket Club',
    description: 'A full serif system for heritage cricket and classic grounds.',
    displayFamily: SERIF,
    bodyFamily: SERIF,
    editorialFamily: SERIF,
    displayWeight: 700,
    displayTracking: '-0.01em',
    displayTransform: 'none',
    editorialItalic: true,
  },
};

export const SITE_RADIUS_STYLES: Record<SiteRadiusStyle, SiteRadiusStyleDefinition> = {
  sharp: { id: 'sharp', name: 'Sharp', small: '0px', medium: '0px', large: '0px', pill: '0px' },
  soft: { id: 'soft', name: 'Soft', small: '6px', medium: '10px', large: '16px', pill: '999px' },
  round: { id: 'round', name: 'Round', small: '14px', medium: '20px', large: '28px', pill: '999px' },
};

export const SITE_HERO_STYLES: Record<SiteHeroStyle, SiteHeroStyleDefinition> = {
  split: { id: 'split', name: 'Split', description: 'Copy beside a tall media panel.', mediaFirst: true, fullBleed: false },
  'full-bleed': { id: 'full-bleed', name: 'Full bleed', description: 'Edge-to-edge image with a scoreboard overlay.', mediaFirst: false, fullBleed: true },
  poster: { id: 'poster', name: 'Poster', description: 'Oversized type on a flat poster background.', mediaFirst: false, fullBleed: false },
  editorial: { id: 'editorial', name: 'Editorial', description: 'A quiet editorial masthead with rule lines.', mediaFirst: false, fullBleed: false },
  compact: { id: 'compact', name: 'Compact', description: 'A short hero that gets players to slots fast.', mediaFirst: false, fullBleed: false },
  centered: { id: 'centered', name: 'Centered', description: 'Centered copy with a wide media band beneath.', mediaFirst: false, fullBleed: false },
};

const SECTION_LABELS: Record<SiteSectionId, string> = {
  hero: 'Hero',
  'live-availability': 'Live availability',
  pricing: 'Pricing',
  courts: 'Courts',
  facilities: 'Facilities',
  gallery: 'Gallery',
  about: 'About',
  offers: 'Offers',
  events: 'Events',
  coaching: 'Coaching',
  location: 'Location',
  reviews: 'Reviews',
  rules: 'Rules',
  faq: 'FAQ',
  contact: 'Contact',
  footer: 'Footer',
};

const CONTENT_DEPENDENT_SECTIONS: ReadonlySet<SiteSectionId> = new Set([
  'offers',
  'events',
  'coaching',
  'faq',
  'gallery',
]);

export const SITE_SECTIONS: Record<SiteSectionId, SiteSectionDefinition> = Object.fromEntries(
  SITE_SECTION_IDS.map((id) => [
    id,
    {
      id,
      label: SECTION_LABELS[id],
      anchor: `#${id}`,
      contentDependent: CONTENT_DEPENDENT_SECTIONS.has(id),
    },
  ]),
) as Record<SiteSectionId, SiteSectionDefinition>;

export const SITE_LANGUAGES: Record<SiteLanguageCode, SiteLanguageDefinition> = {
  en: { code: 'en', label: 'English', htmlLang: 'en-IN' },
  hi: { code: 'hi', label: 'Hindi', htmlLang: 'hi-IN' },
  mr: { code: 'mr', label: 'Marathi', htmlLang: 'mr-IN' },
  ta: { code: 'ta', label: 'Tamil', htmlLang: 'ta-IN' },
  te: { code: 'te', label: 'Telugu', htmlLang: 'te-IN' },
  kn: { code: 'kn', label: 'Kannada', htmlLang: 'kn-IN' },
};

export const DEFAULT_SITE_SECTION_TOGGLES: Readonly<SiteSectionToggles> = Object.freeze({
  hero: true,
  'live-availability': true,
  pricing: true,
  courts: true,
  facilities: true,
  gallery: true,
  about: true,
  offers: false,
  events: false,
  coaching: false,
  location: true,
  reviews: true,
  rules: true,
  faq: true,
  contact: true,
  footer: true,
});

export function getSitePalette(id: SitePaletteId | string | null | undefined): SitePalette {
  return typeof id === 'string' && id in SITE_PALETTES
    ? SITE_PALETTES[id as SitePaletteId]
    : SITE_PALETTES[DEFAULT_SITE_PALETTE_ID];
}

export function getSiteFontPair(id: SiteFontPairId | string | null | undefined): SiteFontPair {
  return typeof id === 'string' && id in SITE_FONT_PAIRS
    ? SITE_FONT_PAIRS[id as SiteFontPairId]
    : SITE_FONT_PAIRS[DEFAULT_SITE_FONT_PAIR_ID];
}

export function getSiteRadiusStyle(id: SiteRadiusStyle | string | null | undefined): SiteRadiusStyleDefinition {
  return typeof id === 'string' && id in SITE_RADIUS_STYLES
    ? SITE_RADIUS_STYLES[id as SiteRadiusStyle]
    : SITE_RADIUS_STYLES[DEFAULT_SITE_RADIUS_STYLE];
}

export function getSiteHeroStyle(id: SiteHeroStyle | string | null | undefined): SiteHeroStyleDefinition {
  return typeof id === 'string' && id in SITE_HERO_STYLES
    ? SITE_HERO_STYLES[id as SiteHeroStyle]
    : SITE_HERO_STYLES[DEFAULT_SITE_HERO_STYLE];
}

export function getSiteSection(id: SiteSectionId | string | null | undefined): SiteSectionDefinition {
  return typeof id === 'string' && id in SITE_SECTIONS
    ? SITE_SECTIONS[id as SiteSectionId]
    : SITE_SECTIONS.hero;
}

export function getSiteLanguage(code: SiteLanguageCode | string | null | undefined): SiteLanguageDefinition {
  return typeof code === 'string' && code in SITE_LANGUAGES
    ? SITE_LANGUAGES[code as SiteLanguageCode]
    : SITE_LANGUAGES[DEFAULT_SITE_LANGUAGE];
}

export function normalizeSectionOrder(value: unknown): SiteSectionId[] {
  const source = Array.isArray(value) ? value : [];
  const middle: SiteSectionId[] = [];
  for (const item of source) {
    if (typeof item !== 'string') continue;
    if (item === 'hero' || item === 'footer') continue;
    if (!(SITE_SECTION_IDS as readonly string[]).includes(item)) continue;
    const id = item as SiteSectionId;
    if (!middle.includes(id)) middle.push(id);
  }
  for (const id of SITE_SECTION_IDS) {
    if (id === 'hero' || id === 'footer') continue;
    if (!middle.includes(id)) middle.push(id);
  }
  return ['hero', ...middle, 'footer'];
}

export function normalizeSectionToggles(value: unknown, fallback: SiteSectionToggles): SiteSectionToggles {
  const source = typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
  const toggles = {} as SiteSectionToggles;
  for (const id of SITE_SECTION_IDS) {
    const candidate = source[id];
    toggles[id] = typeof candidate === 'boolean' ? candidate : fallback[id];
  }
  return toggles;
}

const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function normalizeHexColor(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!HEX_COLOR.test(trimmed)) return null;
  const raw = trimmed.slice(1);
  const expanded = raw.length === 3 ? raw.split('').map((character) => character + character).join('') : raw;
  return `#${expanded.toLowerCase()}`;
}

export function normalizeSiteAccent(value: unknown, fallback: string): string {
  return normalizeHexColor(value) ?? normalizeHexColor(fallback) ?? fallback;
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

export function contrastRatio(first: string, second: string): number {
  const firstLuminance = relativeLuminance(first);
  const secondLuminance = relativeLuminance(second);
  const lighter = Math.max(firstLuminance, secondLuminance);
  const darker = Math.min(firstLuminance, secondLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

const LIGHT_ACCENT_FOREGROUND = '#ffffff';
const DARK_ACCENT_FOREGROUND = '#101613';

function bestAccentForeground(accent: string): string {
  return contrastRatio(accent, LIGHT_ACCENT_FOREGROUND) >= contrastRatio(accent, DARK_ACCENT_FOREGROUND)
    ? LIGHT_ACCENT_FOREGROUND
    : DARK_ACCENT_FOREGROUND;
}

function accentMeetsContrast(accent: string, colors: SitePaletteColors): boolean {
  const foregroundContrast = contrastRatio(accent, bestAccentForeground(accent));
  const surfaceContrast = Math.min(contrastRatio(accent, colors.background), contrastRatio(accent, colors.surface));
  return foregroundContrast >= 4.5 && surfaceContrast >= 3;
}

export type SiteThemeInput = Pick<
  SiteConfig,
  'templateId' | 'palette' | 'accent' | 'mode' | 'fontPair' | 'radiusStyle' | 'heroStyle'
>;

export function resolveSiteTheme(config: SiteThemeInput): ResolvedSiteTheme {
  const palette = getSitePalette(config.palette);
  const mode = config.mode === 'dark' ? 'dark' : 'light';
  const baseColors = mode === 'dark' ? palette.dark : palette.light;
  const requestedAccent = normalizeHexColor(config.accent);
  const paletteAccent = normalizeHexColor(baseColors.accent) ?? baseColors.accent;
  const accent = requestedAccent && accentMeetsContrast(requestedAccent, baseColors) ? requestedAccent : paletteAccent;
  const accentForeground = bestAccentForeground(accent);
  const colors: SitePaletteColors = { ...baseColors, accent, accentForeground };
  const fontPair = getSiteFontPair(config.fontPair);
  const radiusStyle = getSiteRadiusStyle(config.radiusStyle);
  const heroStyle = getSiteHeroStyle(config.heroStyle);

  return {
    templateId: config.templateId,
    paletteId: palette.id,
    palette,
    mode,
    colors,
    accent,
    accentForeground,
    fontPair,
    radiusStyle,
    heroStyle,
    cssVars: {
      '--site-template': config.templateId,
      '--site-palette': palette.id,
      '--site-mode': mode,
      '--site-background': colors.background,
      '--site-foreground': colors.foreground,
      '--site-surface': colors.surface,
      '--site-surface-foreground': colors.surfaceForeground,
      '--site-muted': colors.muted,
      '--site-muted-foreground': colors.mutedForeground,
      '--site-border': colors.border,
      '--site-primary': colors.primary,
      '--site-primary-foreground': colors.primaryForeground,
      '--site-accent': accent,
      '--site-accent-foreground': accentForeground,
      '--site-hero-background': colors.heroBackground,
      '--site-hero-foreground': colors.heroForeground,
      '--site-hero-muted': colors.heroMuted,
      '--site-font-display': fontPair.displayFamily,
      '--site-font-body': fontPair.bodyFamily,
      '--site-font-editorial': fontPair.editorialFamily,
      '--site-display-weight': String(fontPair.displayWeight),
      '--site-display-tracking': fontPair.displayTracking,
      '--site-display-transform': fontPair.displayTransform,
      '--site-radius-sm': radiusStyle.small,
      '--site-radius-md': radiusStyle.medium,
      '--site-radius-lg': radiusStyle.large,
      '--site-radius-pill': radiusStyle.pill,
    },
  };
}

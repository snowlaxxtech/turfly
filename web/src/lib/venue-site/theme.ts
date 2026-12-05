import { resolveSiteTheme } from './registry';
import type { SiteConfig, SiteColorMode } from './types';

export type SiteModePreference = SiteColorMode | 'system';

export function siteModeStorageKey(venueId: string): string {
  return `turfly.venue-site.mode.${venueId}`;
}

export function parseSiteModePreference(value: unknown): SiteModePreference | null {
  return value === 'light' || value === 'dark' || value === 'system' ? value : null;
}

export function hexToHslTriplet(hex: string): string {
  const normalized = hex.replace('#', '');
  const red = Number.parseInt(normalized.slice(0, 2), 16) / 255;
  const green = Number.parseInt(normalized.slice(2, 4), 16) / 255;
  const blue = Number.parseInt(normalized.slice(4, 6), 16) / 255;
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
  return `${Math.round(hue)} ${Math.round(saturation * 100)}% ${Math.round(lightness * 100)}%`;
}

function themeVariables(config: SiteConfig, mode: SiteColorMode): string[] {
  const theme = resolveSiteTheme({ ...config, mode });
  const colors = theme.colors;
  return [
    `color-scheme:${mode}`,
    `--site-template:${theme.templateId}`,
    `--site-palette:${theme.paletteId}`,
    `--site-mode:${mode}`,
    `--site-background:${colors.background}`,
    `--site-foreground:${colors.foreground}`,
    `--site-surface:${colors.surface}`,
    `--site-surface-foreground:${colors.surfaceForeground}`,
    `--site-muted:${colors.muted}`,
    `--site-muted-foreground:${colors.mutedForeground}`,
    `--site-border:${colors.border}`,
    `--site-primary:${colors.primary}`,
    `--site-primary-foreground:${colors.primaryForeground}`,
    `--site-accent:${theme.accent}`,
    `--site-accent-foreground:${theme.accentForeground}`,
    `--site-hero-background:${colors.heroBackground}`,
    `--site-hero-foreground:${colors.heroForeground}`,
    `--site-hero-muted:${colors.heroMuted}`,
    `--site-font-display:${theme.fontPair.displayFamily}`,
    `--site-font-body:${theme.fontPair.bodyFamily}`,
    `--site-font-editorial:${theme.fontPair.editorialFamily}`,
    `--site-display-weight:${theme.fontPair.displayWeight}`,
    `--site-display-tracking:${theme.fontPair.displayTracking}`,
    `--site-display-transform:${theme.fontPair.displayTransform}`,
    `--site-radius-sm:${theme.radiusStyle.small}`,
    `--site-radius-md:${theme.radiusStyle.medium}`,
    `--site-radius-lg:${theme.radiusStyle.large}`,
    `--site-radius-pill:${theme.radiusStyle.pill}`,
    `--background:${hexToHslTriplet(colors.background)}`,
    `--foreground:${hexToHslTriplet(colors.foreground)}`,
    `--card:${hexToHslTriplet(colors.surface)}`,
    `--card-foreground:${hexToHslTriplet(colors.surfaceForeground)}`,
    `--popover:${hexToHslTriplet(colors.surface)}`,
    `--popover-foreground:${hexToHslTriplet(colors.surfaceForeground)}`,
    `--primary:${hexToHslTriplet(colors.primary)}`,
    `--primary-foreground:${hexToHslTriplet(colors.primaryForeground)}`,
    `--secondary:${hexToHslTriplet(colors.muted)}`,
    `--secondary-foreground:${hexToHslTriplet(colors.foreground)}`,
    `--muted:${hexToHslTriplet(colors.muted)}`,
    `--muted-foreground:${hexToHslTriplet(colors.mutedForeground)}`,
    `--accent:${hexToHslTriplet(theme.accent)}`,
    `--accent-foreground:${hexToHslTriplet(theme.accentForeground)}`,
    `--border:${hexToHslTriplet(colors.border)}`,
    `--input:${hexToHslTriplet(colors.border)}`,
    `--ring:${hexToHslTriplet(colors.primary)}`,
    `--radius:${theme.radiusStyle.medium}`,
    `--font-body:${theme.fontPair.bodyFamily}`,
    `--font-display:${theme.fontPair.displayFamily}`,
    `--font-serif:${theme.fontPair.editorialFamily}`,
    '--font-devanagari:var(--font-noto-devanagari, "Noto Sans Devanagari")',
  ];
}

export function siteThemeCssText(config: SiteConfig, scopeId?: string): string {
  const light = themeVariables(config, 'light').join(';');
  const dark = themeVariables(config, 'dark').join(';');
  const base = scopeId
    ? `[data-venue-scope-id="${scopeId.replace(/["\\]/g, '')}"]`
    : '[data-venue-site-scope]';
  return [`${base}{${light}}`, `${base}[data-venue-mode="dark"]{${dark}}`].join('');
}

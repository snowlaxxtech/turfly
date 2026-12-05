import type { ResolvedSiteTheme } from './types';

export interface VenueManifestInput {
  name: string;
  slug: string;
  description?: string | null;
  logoUrl?: string | null;
  theme: ResolvedSiteTheme;
  startUrl?: string;
  scope?: string;
}

export interface VenueManifestIcon {
  src: string;
  sizes: string;
  type?: string;
  purpose?: string;
}

export interface VenueManifestPayload {
  id: string;
  name: string;
  short_name: string;
  description: string;
  start_url: string;
  scope: string;
  display: 'standalone';
  background_color: string;
  theme_color: string;
  lang: string;
  dir: 'ltr';
  categories: string[];
  icons: VenueManifestIcon[];
}

const FALLBACK_ICONS: VenueManifestIcon[] = [
  { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
  { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
  { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
];

function shortName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return 'BookTurfly venue';
  return trimmed.length <= 12 ? trimmed : `${trimmed.slice(0, 10).trimEnd()}..`;
}

export function buildVenueManifestPayload(input: VenueManifestInput): VenueManifestPayload {
  const name = input.name.trim() || 'BookTurfly venue';
  const description =
    input.description?.trim() ||
    `Book ${name} on BookTurfly. Live availability, prices and pay-at-venue booking.`;
  const logo = input.logoUrl?.trim() || null;
  const icons: VenueManifestIcon[] = logo ? [{ src: logo, sizes: 'any', purpose: 'any' }, ...FALLBACK_ICONS] : [...FALLBACK_ICONS];
  const startUrl = input.startUrl || `/t/${input.slug}`;
  const scope = input.scope || startUrl;

  return {
    id: startUrl,
    name,
    short_name: shortName(name),
    description,
    start_url: startUrl,
    scope,
    display: 'standalone',
    background_color: input.theme.colors.background,
    theme_color: input.theme.accent,
    lang: 'en-IN',
    dir: 'ltr',
    categories: ['sports', 'booking'],
    icons,
  };
}

import type { SportIconName } from '@/components/icons/SportIcon';
import type { SitePaletteId } from '@/lib/venue-site/types';

export const TEMPLATE_SHOWCASE = [
  {
    id: 'stadium',
    name: 'Stadium Night',
    tagline: 'Floodlit football and box cricket',
    sports: ['Football 5v5', 'Box cricket'],
    icon: 'football',
    paletteId: 'floodlight',
    defaultDark: true,
  },
  {
    id: 'fresh',
    name: 'Fresh Pitch',
    tagline: 'Warm paper for neighbourhood turfs',
    sports: ['Football 5v5', 'Volleyball'],
    icon: 'volleyball',
    paletteId: 'pitch',
    defaultDark: false,
  },
  {
    id: 'type',
    name: 'Big Type',
    tagline: 'Poster headlines for grounds and events',
    sports: ['Football 7v7', 'Events'],
    icon: 'football',
    paletteId: 'sand',
    defaultDark: false,
  },
  {
    id: 'pop',
    name: 'Court Pop',
    tagline: 'Court blue for indoor sport',
    sports: ['Basketball', 'Badminton'],
    icon: 'basketball',
    paletteId: 'sky',
    defaultDark: false,
  },
  {
    id: 'minimal',
    name: 'Minimal Clean',
    tagline: 'Quiet layout for indoor courts',
    sports: ['Badminton', 'Tennis'],
    icon: 'badminton',
    paletteId: 'paper',
    defaultDark: false,
  },
  {
    id: 'classic',
    name: 'Classic Cricket',
    tagline: 'Heritage type for cricket clubs',
    sports: ['Box cricket', 'Cricket'],
    icon: 'cricket',
    paletteId: 'heritage',
    defaultDark: false,
  },
] as const satisfies readonly {
  id: string;
  name: string;
  tagline: string;
  sports: readonly string[];
  icon: SportIconName;
  paletteId: SitePaletteId;
  defaultDark: boolean;
}[];

export type TemplateShowcaseId = (typeof TEMPLATE_SHOWCASE)[number]['id'];

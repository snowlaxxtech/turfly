export const VENUE_ARCHETYPE_IDS = [
  'floodlight-pro',
  'pavilion-club',
  'urban-cage',
  'court-precision',
  'sunday-league',
  'arena-ticket',
  'sunset-social',
  'express-counter',
] as const;

export type VenueArchetypeId = (typeof VENUE_ARCHETYPE_IDS)[number];

export interface VenueArchetypeDefinition {
  id: VenueArchetypeId;
  name: string;
  subtitle: string;
  bestFor: string;
  mode: 'dark' | 'light';
  bg: string;
  surface: string;
  border: string;
  text: string;
  muted: string;
  defaultAccent: string;
  secondaryAccent?: string;
  accentText: string;
  headingFont: string;
  bodyFont: string;
  monoFont: string;
  radius: string;
  layoutTag: string;
}

export const VENUE_ARCHETYPES: Record<VenueArchetypeId, VenueArchetypeDefinition> = {
  'floodlight-pro': {
    id: 'floodlight-pro',
    name: 'Floodlight Pro',
    subtitle: 'Dark Neon Glassmorphism',
    bestFor: 'Night Football & Rooftop Box Cricket',
    mode: 'dark',
    bg: '#090D16',
    surface: 'rgba(255,255,255,0.05)',
    border: 'rgba(255,255,255,0.10)',
    text: '#F8FAFC',
    muted: '#94A3B8',
    defaultAccent: '#10B981',
    accentText: '#04120C',
    headingFont: '"Outfit", "Plus Jakarta Sans", system-ui, sans-serif',
    bodyFont: '"Inter", system-ui, sans-serif',
    monoFont: '"JetBrains Mono", ui-monospace, monospace',
    radius: '16px',
    layoutTag: 'Split hero + live Tonight picker',
  },
  'pavilion-club': {
    id: 'pavilion-club',
    name: 'Pavilion Club',
    subtitle: 'Editorial Heritage Serif',
    bestFor: 'Heritage Cricket Clubs, Gymkhanas & Tennis',
    mode: 'light',
    bg: '#FAF8F5',
    surface: '#FFFFFF',
    border: '#E5E0D8',
    text: '#1C1917',
    muted: '#57534E',
    defaultAccent: '#14532D',
    secondaryAccent: '#B45309',
    accentText: '#FAF8F5',
    headingFont: '"Fraunces", "Playfair Display", Georgia, serif',
    bodyFont: '"Plus Jakarta Sans", system-ui, sans-serif',
    monoFont: '"JetBrains Mono", ui-monospace, monospace',
    radius: '10px',
    layoutTag: 'Crest header + tabular rate card',
  },
  'urban-cage': {
    id: 'urban-cage',
    name: 'Urban Cage',
    subtitle: 'Street Neo-Brutalist',
    bestFor: 'Street Futsal, Box Cricket & 3x3 Basketball',
    mode: 'light',
    bg: '#F4F4F0',
    surface: '#FFFFFF',
    border: '#09090B',
    text: '#09090B',
    muted: '#3F3F46',
    defaultAccent: '#FACC15',
    accentText: '#09090B',
    headingFont: '"Oswald", "Bebas Neue", Impact, sans-serif',
    bodyFont: '"DM Sans", system-ui, sans-serif',
    monoFont: '"JetBrains Mono", ui-monospace, monospace',
    radius: '6px',
    layoutTag: 'Marquee ticker + brutalist bento',
  },
  'court-precision': {
    id: 'court-precision',
    name: 'Court Precision',
    subtitle: 'Swiss Minimal Grid',
    bestFor: 'Indoor Badminton, Table Tennis & Multi-Court Arenas',
    mode: 'light',
    bg: '#FFFFFF',
    surface: '#F8FAFC',
    border: '#E2E8F0',
    text: '#0F172A',
    muted: '#64748B',
    defaultAccent: '#0284C7',
    accentText: '#FFFFFF',
    headingFont: '"Inter", system-ui, sans-serif',
    bodyFont: '"Inter", system-ui, sans-serif',
    monoFont: '"JetBrains Mono", ui-monospace, monospace',
    radius: '8px',
    layoutTag: 'Multi-court matrix above fold',
  },
  'sunday-league': {
    id: 'sunday-league',
    name: 'Sunday League',
    subtitle: 'Warm Tactile Community',
    bestFor: 'Neighbourhood Multi-Sport Grounds & Academies',
    mode: 'light',
    bg: '#F5F2EB',
    surface: '#FFFFFF',
    border: '#E5DFD3',
    text: '#1C1917',
    muted: '#57534E',
    defaultAccent: '#059669',
    accentText: '#FFFFFF',
    headingFont: '"Plus Jakarta Sans", system-ui, sans-serif',
    bodyFont: '"Inter", system-ui, sans-serif',
    monoFont: '"JetBrains Mono", ui-monospace, monospace',
    radius: '24px',
    layoutTag: '3-photo masonry + split strip',
  },
  'arena-ticket': {
    id: 'arena-ticket',
    name: 'Arena Ticket',
    subtitle: 'Broadcast & Match-Pass UI',
    bestFor: 'Tournament Venues & Pro Complexes',
    mode: 'dark',
    bg: '#111827',
    surface: '#1F2937',
    border: 'rgba(255,255,255,0.12)',
    text: '#F9FAFB',
    muted: '#9CA3AF',
    defaultAccent: '#F97316',
    accentText: '#111827',
    headingFont: '"Space Grotesk", system-ui, sans-serif',
    bodyFont: '"Inter", system-ui, sans-serif',
    monoFont: '"JetBrains Mono", ui-monospace, monospace',
    radius: '12px',
    layoutTag: 'Scoreboard + perforated tickets',
  },
  'sunset-social': {
    id: 'sunset-social',
    name: 'Sunset Social',
    subtitle: 'Resort Editorial Club',
    bestFor: 'Pickleball, Padel & Cafe-Turf Lifestyle Clubs',
    mode: 'light',
    bg: '#FDFBF7',
    surface: '#F7EFEA',
    border: '#E8DBD2',
    text: '#292524',
    muted: '#78716C',
    defaultAccent: '#EA580C',
    secondaryAccent: '#3F6212',
    accentText: '#FFFFFF',
    headingFont: '"Plus Jakarta Sans", system-ui, sans-serif',
    bodyFont: '"DM Sans", system-ui, sans-serif',
    monoFont: '"JetBrains Mono", ui-monospace, monospace',
    radius: '24px',
    layoutTag: 'Arch hero + lifestyle photo strip',
  },
  'express-counter': {
    id: 'express-counter',
    name: 'Express Counter',
    subtitle: 'Fast Mobile App Sheet UI',
    bestFor: 'High-Volume Box Cricket & Fast Repeat Bookers',
    mode: 'light',
    bg: '#F8FAFC',
    surface: '#FFFFFF',
    border: '#E2E8F0',
    text: '#0F172A',
    muted: '#64748B',
    defaultAccent: '#16A34A',
    accentText: '#FFFFFF',
    headingFont: '"Space Grotesk", system-ui, sans-serif',
    bodyFont: '"Inter", system-ui, sans-serif',
    monoFont: '"JetBrains Mono", ui-monospace, monospace',
    radius: '14px',
    layoutTag: 'Zero-scroll app booking sheet',
  },
};

export const VENUE_ACCENT_SWATCHES = [
  { id: 'turf-green', label: 'Electric Turf', hex: '#10B981' },
  { id: 'forest-club', label: 'Forest Club', hex: '#14532D' },
  { id: 'street-yellow', label: 'Street Yellow', hex: '#FACC15' },
  { id: 'court-blue', label: 'Court Blue', hex: '#0284C7' },
  { id: 'emerald', label: 'Emerald', hex: '#059669' },
  { id: 'floodlight-orange', label: 'Floodlight Orange', hex: '#F97316' },
  { id: 'terracotta', label: 'Terracotta', hex: '#EA580C' },
  { id: 'whatsapp-green', label: 'Express Green', hex: '#16A34A' },
] as const;

export function isVenueArchetypeId(value: unknown): value is VenueArchetypeId {
  return typeof value === 'string' && (VENUE_ARCHETYPE_IDS as readonly string[]).includes(value);
}

export function getVenueArchetype(id: string | null | undefined): VenueArchetypeDefinition {
  if (isVenueArchetypeId(id)) return VENUE_ARCHETYPES[id];
  return VENUE_ARCHETYPES['floodlight-pro'];
}

export function resolveArchetypeFromBranding(branding: unknown): {
  archetypeId: VenueArchetypeId | null;
  accentColor: string | null;
  proSpecs: { groundSize?: string; roofHeight?: string; turfSurface?: string };
} {
  if (!branding || typeof branding !== 'object' || Array.isArray(branding)) {
    return { archetypeId: null, accentColor: null, proSpecs: {} };
  }
  const record = branding as Record<string, unknown>;
  const rawTemplate =
    typeof record.archetypeId === 'string'
      ? record.archetypeId
      : typeof record.template_id === 'string'
        ? record.template_id
        : typeof record.templateId === 'string'
          ? record.templateId
          : null;
  const archetypeId = isVenueArchetypeId(rawTemplate) ? rawTemplate : null;
  const rawAccent =
    typeof record.accent === 'string' && /^#[0-9a-f]{6}$/i.test(record.accent)
      ? record.accent
      : typeof record.accentColor === 'string' && /^#[0-9a-f]{6}$/i.test(record.accentColor)
        ? record.accentColor
        : null;
  const specsObj =
    record.proSpecs && typeof record.proSpecs === 'object' && !Array.isArray(record.proSpecs)
      ? (record.proSpecs as Record<string, unknown>)
      : {};
  return {
    archetypeId,
    accentColor: rawAccent,
    proSpecs: {
      groundSize: typeof specsObj.groundSize === 'string' ? specsObj.groundSize : undefined,
      roofHeight: typeof specsObj.roofHeight === 'string' ? specsObj.roofHeight : undefined,
      turfSurface: typeof specsObj.turfSurface === 'string' ? specsObj.turfSurface : undefined,
    },
  };
}

export function contrastTextForHex(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#FFFFFF';
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 155 ? '#09090B' : '#FFFFFF';
}

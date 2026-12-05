export type DesignMode = 'light' | 'dark';
export type SlotState = 'available' | 'held' | 'booked' | 'blocked' | 'selected';

export const DESIGN_MODES: DesignMode[] = ['light', 'dark'];

export const BRAND_COLORS = {
  pitch: '#002619',
  lime: '#c9f16c',
  paper: '#f5f2ea',
  ink: '#17211b',
} as const;

export const DESIGN_TOKEN_GROUPS = [
  {
    label: 'Surface',
    tokens: ['background', 'foreground', 'card', 'card-foreground', 'muted', 'muted-foreground'],
  },
  {
    label: 'Action',
    tokens: ['primary', 'primary-foreground', 'accent', 'accent-foreground', 'secondary', 'secondary-foreground'],
  },
  {
    label: 'Signal',
    tokens: ['success', 'success-foreground', 'warning', 'warning-foreground', 'destructive', 'destructive-foreground'],
  },
  {
    label: 'Boundary',
    tokens: ['border', 'input', 'ring'],
  },
] as const;

export const SLOT_STATES: { id: SlotState; label: string; description: string }[] = [
  { id: 'available', label: 'Available', description: 'Bookable now' },
  { id: 'held', label: 'Held', description: 'Reserved for 9:42' },
  { id: 'booked', label: 'Booked', description: 'Already taken' },
  { id: 'blocked', label: 'Blocked', description: 'Closed by the venue' },
  { id: 'selected', label: 'Selected', description: 'Your choice' },
];

export const SPACING_TOKENS = [
  { name: 'space-0', px: 0 },
  { name: 'space-1', px: 4 },
  { name: 'space-2', px: 8 },
  { name: 'space-3', px: 12 },
  { name: 'space-4', px: 16 },
  { name: 'space-5', px: 20 },
  { name: 'space-6', px: 24 },
  { name: 'space-7', px: 28 },
  { name: 'space-8', px: 32 },
  { name: 'space-9', px: 36 },
  { name: 'space-10', px: 40 },
  { name: 'space-11', px: 44 },
  { name: 'space-12', px: 48 },
  { name: 'space-14', px: 56 },
  { name: 'space-16', px: 64 },
  { name: 'space-20', px: 80 },
  { name: 'space-24', px: 96 },
] as const;

export const TYPE_SCALE_TOKENS = [
  { name: '2xs', className: 'text-fluid-2xs', note: 'Labels' },
  { name: 'xs', className: 'text-fluid-xs', note: 'Metadata' },
  { name: 'sm', className: 'text-fluid-sm', note: 'Body small' },
  { name: 'base', className: 'text-fluid-base', note: 'Body' },
  { name: 'lg', className: 'text-fluid-lg', note: 'Lead' },
  { name: 'xl', className: 'text-fluid-xl', note: 'Card title' },
  { name: '2xl', className: 'text-fluid-2xl', note: 'Section title' },
  { name: '3xl', className: 'text-fluid-3xl', note: 'Page title' },
  { name: '4xl', className: 'text-fluid-4xl', note: 'Hero' },
  { name: '5xl', className: 'text-fluid-5xl', note: 'Hero large' },
  { name: '6xl', className: 'text-fluid-6xl', note: 'Display' },
  { name: '7xl', className: 'text-fluid-7xl', note: 'Poster' },
] as const;

export const RADIUS_TOKENS = [
  { name: 'sm', className: 'rounded-sm', note: 'Inputs' },
  { name: 'md', className: 'rounded-md', note: 'Small cards' },
  { name: 'lg', className: 'rounded-lg', note: 'Controls' },
  { name: 'xl', className: 'rounded-xl', note: 'Cards' },
  { name: '2xl', className: 'rounded-2xl', note: 'Panels' },
  { name: '3xl', className: 'rounded-3xl', note: 'Sheets' },
  { name: 'full', className: 'rounded-full', note: 'Pills' },
] as const;

export const SHADOW_TOKENS = [
  { name: 'soft', className: 'shadow-soft', note: 'Resting' },
  { name: 'card', className: 'shadow-card', note: 'Raised' },
  { name: 'lift', className: 'shadow-lift', note: 'Interactive' },
  { name: 'overlay', className: 'shadow-overlay', note: 'Sheets and dialogs' },
  { name: 'focus', className: 'shadow-focus', note: 'Focus ring helper' },
  { name: 'glow', className: 'shadow-glow', note: 'Primary action' },
] as const;

export const Z_INDEX_TOKENS = [
  { name: 'base', token: '--z-base', value: 0 },
  { name: 'sticky', token: '--z-sticky', value: 30 },
  { name: 'overlay', token: '--z-overlay', value: 50 },
  { name: 'modal', token: '--z-modal', value: 60 },
  { name: 'toast', token: '--z-toast', value: 70 },
] as const;

export const MOTION_TOKENS = [
  { name: 'fast', token: '--motion-fast', value: '150ms', className: 'duration-fast' },
  { name: 'base', token: '--motion-base', value: '220ms', className: 'duration-base' },
  { name: 'slow', token: '--motion-slow', value: '420ms', className: 'duration-slow' },
] as const;

export function tokenHsl(value: string): string {
  const normalized = value.trim().replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(normalized)) return '0 0% 0%';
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

export function contrastRatio(first: string, second: string): number {
  const luminance = (hex: string) => {
    const raw = hex.replace('#', '');
    const channels = [0, 2, 4].map((offset) => Number.parseInt(raw.slice(offset, offset + 2), 16) / 255);
    return channels
      .map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4))
      .reduce((total, channel, index) => total + channel * [0.2126, 0.7152, 0.0722][index], 0);
  };
  const lighter = Math.max(luminance(first), luminance(second));
  const darker = Math.min(luminance(first), luminance(second));
  return (lighter + 0.05) / (darker + 0.05);
}

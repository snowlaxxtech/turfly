export type QaTemplateId = 'stadium' | 'fresh' | 'type' | 'pop' | 'minimal' | 'classic';
export type QaColorScheme = 'light' | 'dark';
export type QaThemeId = 'field-green' | 'midnight-arena' | 'clean-court';

export interface QaTemplateDefinition {
  id: QaTemplateId;
  name: string;
  tag: string;
  headline: string;
  defaultScheme: QaColorScheme;
  accent: string;
  themeId: QaThemeId;
}

/**
 * Canonical QA fixture for the six marketing template previews. The names and
 * headlines mirror `web/src/components/marketing/TemplateDemo.tsx`; the renderer
 * contract in `docs/qa/QA_INTEGRATION_EXPECTATIONS.md` uses the same IDs.
 */
export const QA_TEMPLATES: readonly QaTemplateDefinition[] = [
  {
    id: 'stadium',
    name: 'Stadium Night',
    tag: 'Football / box cricket',
    headline: 'Floodlit football',
    defaultScheme: 'dark',
    accent: '#c9f16c',
    themeId: 'midnight-arena',
  },
  {
    id: 'fresh',
    name: 'Fresh Pitch',
    tag: 'Multi-sport',
    headline: 'matchday.',
    defaultScheme: 'light',
    accent: '#1e5b43',
    themeId: 'field-green',
  },
  {
    id: 'type',
    name: 'Big Type',
    tag: 'Football / events',
    headline: 'PLAY',
    defaultScheme: 'light',
    accent: '#c9d9a6',
    themeId: 'clean-court',
  },
  {
    id: 'pop',
    name: 'Court Pop',
    tag: 'Basketball / badminton',
    headline: 'Basketball / Indoor court',
    defaultScheme: 'light',
    accent: '#f3b55f',
    themeId: 'field-green',
  },
  {
    id: 'minimal',
    name: 'Minimal Clean',
    tag: 'Indoor courts',
    headline: 'Badminton',
    defaultScheme: 'light',
    accent: '#1e5b43',
    themeId: 'clean-court',
  },
  {
    id: 'classic',
    name: 'Classic Cricket',
    tag: 'Cricket / heritage',
    headline: 'Est. 2026 / Chennai',
    defaultScheme: 'light',
    accent: '#7a3e2f',
    themeId: 'clean-court',
  },
];

export const QA_TEMPLATE_IDS: readonly QaTemplateId[] = QA_TEMPLATES.map((template) => template.id);

export const QA_VIEWPORT_WIDTHS = [360, 390, 768, 1280] as const;
export const QA_COLOR_SCHEMES: readonly QaColorScheme[] = ['light', 'dark'];

export const QA_REQUIRED_SECTIONS = [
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

export type QaSectionKey = (typeof QA_REQUIRED_SECTIONS)[number];

export function qaBaselineName(templateId: QaTemplateId, scheme: QaColorScheme, width: number): string {
  return `${templateId}-${scheme}-${width}.png`;
}

export function qaBaselineNames(): string[] {
  const names: string[] = [];
  for (const template of QA_TEMPLATES) {
    for (const width of QA_VIEWPORT_WIDTHS) {
      for (const scheme of QA_COLOR_SCHEMES) {
        names.push(qaBaselineName(template.id, scheme, width));
      }
    }
  }
  return names;
}

export function qaExpectedBaselineCount(): number {
  return QA_TEMPLATES.length * QA_VIEWPORT_WIDTHS.length * QA_COLOR_SCHEMES.length;
}

export function qaTemplateUrls(value: string | undefined): Record<string, string> | null {
  if (!value) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;
    const urls: Record<string, string> = {};
    for (const [key, url] of Object.entries(parsed)) {
      if (typeof url === 'string' && url.startsWith('/') && !url.startsWith('//')) urls[key] = url;
    }
    return Object.keys(urls).length > 0 ? urls : null;
  } catch {
    return null;
  }
}

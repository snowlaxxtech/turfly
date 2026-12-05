import { describe, expect, it } from 'vitest';
import { contrastRatio, resolveSiteTheme } from './registry';
import { createDefaultSiteConfig } from './templates';
import { SITE_TEMPLATE_IDS } from './types';

describe('template palette contrast', () => {
  it('keeps every template palette and mode above WCAG AA', () => {
    for (const templateId of SITE_TEMPLATE_IDS) {
      for (const mode of ['light', 'dark'] as const) {
        const theme = resolveSiteTheme({ ...createDefaultSiteConfig(templateId), mode });
        const pairs: [string, string, string][] = [
          ['background', theme.colors.background, theme.colors.foreground],
          ['surface', theme.colors.surface, theme.colors.surfaceForeground],
          ['accent', theme.accent, theme.accentForeground],
          ['hero', theme.colors.heroBackground, theme.colors.heroForeground],
          ['hero muted', theme.colors.heroBackground, theme.colors.heroMuted],
          ['muted', theme.colors.background, theme.colors.mutedForeground],
        ];
        for (const [label, background, foreground] of pairs) {
          expect(contrastRatio(background, foreground), `${templateId} ${mode} ${label}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });
});

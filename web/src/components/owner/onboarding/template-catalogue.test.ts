import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TEMPLATE_ID,
  ONBOARDING_TEMPLATES,
  applyTemplateToBranding,
  getOnboardingTemplate,
  templateIdFromBranding,
  templateSectionKey,
} from './template-catalogue';

describe('onboarding template catalogue', () => {
  it('ships six unique template directions', () => {
    expect(ONBOARDING_TEMPLATES).toHaveLength(6);
    expect(new Set(ONBOARDING_TEMPLATES.map((template) => template.id)).size).toBe(6);
    expect(new Set(ONBOARDING_TEMPLATES.map((template) => template.name)).size).toBe(6);
  });

  it('round-trips a selection through branding.sections and keeps owner sections', () => {
    const template = ONBOARDING_TEMPLATES[3];
    const patch = applyTemplateToBranding(
      { theme: 'field-green', accent: '#5c7a24', sections: { gallery: false, template__old: true } },
      template,
    );

    expect(patch.theme).toBe(template.themeId);
    expect(patch.accent).toBe(template.accent);
    expect(patch.sections.gallery).toBe(false);
    expect(patch.sections[templateSectionKey(template.id)]).toBe(true);
    expect(patch.sections.template__old).toBeUndefined();
    expect(templateIdFromBranding({ ...patch })).toBe(template.id);
  });

  it('falls back to the theme direction for older drafts without a stored template', () => {
    expect(templateIdFromBranding({ theme: 'midnight-arena' })).toBe('stadium-night');
    expect(templateIdFromBranding({ theme: 'clean-court' })).toBe('minimal-clean');
    expect(templateIdFromBranding({ theme: 'field-green' })).toBe(DEFAULT_TEMPLATE_ID);
    expect(templateIdFromBranding(null)).toBe(DEFAULT_TEMPLATE_ID);
  });

  it('returns a known template for unknown ids', () => {
    expect(getOnboardingTemplate('not-a-template').id).toBe(DEFAULT_TEMPLATE_ID);
  });
});

import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { VenueThemeScope } from '@/components/venue/VenueThemeScope';
import { getVenueTheme, parseVenueBranding } from '@/lib/venue-theme';
import {
  QA_REQUIRED_SECTIONS,
  QA_TEMPLATES,
  type QaSectionKey,
  type QaTemplateDefinition,
} from '../../../e2e/helpers/visual-contract';

(globalThis as { React?: typeof React }).React = React;

const ThemeScope = VenueThemeScope as unknown as React.ComponentType<{
  branding: unknown;
  children?: React.ReactNode;
}>;

function templateBranding(template: QaTemplateDefinition, hidden: readonly QaSectionKey[] = []) {
  const sections = Object.fromEntries(QA_REQUIRED_SECTIONS.map((key) => [key, !hidden.includes(key)]));
  return {
    theme: template.themeId,
    accent: template.accent,
    sections,
  };
}

function renderTemplate(template: QaTemplateDefinition, hidden: readonly QaSectionKey[] = []) {
  const branding = templateBranding(template, hidden);
  const parsed = parseVenueBranding(branding);
  const visibleSections = QA_REQUIRED_SECTIONS.filter((key) => parsed.sections[key]);

  const html = renderToStaticMarkup(
    React.createElement(
      ThemeScope,
      { branding },
      React.createElement(
        'div',
        { 'data-qa-section-harness': template.id },
        React.createElement('h1', null, template.name),
        visibleSections.map((key) =>
          React.createElement(
            'section',
            { key, 'data-section': key },
            React.createElement('h2', null, `${template.name} ${key}`),
          ),
        ),
      ),
    ),
  );

  return { html, parsed, visibleSections };
}

describe('section render harness for the six template directions', () => {
  it('renders theme scope attributes and every visible section', () => {
    for (const template of QA_TEMPLATES) {
      const { html, visibleSections } = renderTemplate(template);

      expect(html, template.id).toContain(`data-venue-theme="${template.themeId}"`);
      expect(html, template.id).toContain(`data-qa-section-harness="${template.id}"`);
      expect(html, template.id).toContain('--venue-theme');
      expect(html, template.id).toContain('--venue-accent');
      expect(html, template.id).toContain('data-venue-layout="classic"');
      expect(visibleSections, template.id).toEqual([...QA_REQUIRED_SECTIONS]);

      for (const key of QA_REQUIRED_SECTIONS) {
        expect(html, `${template.id} should render ${key}`).toContain(`data-section="${key}"`);
      }
    }
  });

  it('does not render hidden sections', () => {
    for (const template of QA_TEMPLATES) {
      const { html, visibleSections } = renderTemplate(template, ['gallery', 'reviews', 'contact']);
      expect(visibleSections, template.id).not.toContain('gallery');
      expect(visibleSections, template.id).not.toContain('reviews');
      expect(visibleSections, template.id).not.toContain('contact');
      expect(html, template.id).not.toContain('data-section="gallery"');
      expect(html, template.id).not.toContain('data-section="reviews"');
      expect(html, template.id).not.toContain('data-section="contact"');
      expect(html, template.id).toContain('data-section="hero"');
      expect(html, template.id).toContain('data-section="availability"');
    }
  });

  it('switches the dark scope class only for dark template modes', () => {
    for (const template of QA_TEMPLATES) {
      const { html } = renderTemplate(template);
      const mode = getVenueTheme({ theme: template.themeId, accent: template.accent }).mode;
      if (mode === 'dark') {
        expect(html, template.id).toMatch(/class="[^"]*\bdark\b/);
        expect(html, template.id).toContain('data-venue-mode="dark"');
        expect(html, template.id).toContain('color-scheme:dark');
      } else {
        expect(html, template.id).not.toMatch(/class="[^"]*\bdark\b/);
        expect(html, template.id).toContain('data-venue-mode="light"');
      }
    }
  });

  it('produces deterministic markup for the same template config', () => {
    for (const template of QA_TEMPLATES) {
      const first = renderTemplate(template).html;
      const second = renderTemplate(template).html;
      expect(second, template.id).toBe(first);
    }
  });
});

import { describe, expect, it } from 'vitest';
import {
  isCurrentOwnerTermsVersion,
  OWNER_TERMS_COOKIE,
  OWNER_TERMS_SECTIONS,
  OWNER_TERMS_VERSION,
} from './owner-terms';

describe('owner terms', () => {
  it('publishes a dated version', () => {
    expect(OWNER_TERMS_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('has a complete set of unique sections', () => {
    expect(OWNER_TERMS_SECTIONS.length).toBeGreaterThanOrEqual(12);
    const ids = OWNER_TERMS_SECTIONS.map((section) => section.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const section of OWNER_TERMS_SECTIONS) {
      expect(section.heading.trim().length).toBeGreaterThan(0);
      expect(section.body.length).toBeGreaterThan(0);
      for (const paragraph of section.body) {
        expect(paragraph.trim().length).toBeGreaterThan(20);
      }
    }
  });

  it('accepts only the current version string', () => {
    expect(isCurrentOwnerTermsVersion(OWNER_TERMS_VERSION)).toBe(true);
    expect(isCurrentOwnerTermsVersion(` ${OWNER_TERMS_VERSION} `)).toBe(true);
    expect(isCurrentOwnerTermsVersion('2020-01-01')).toBe(false);
    expect(isCurrentOwnerTermsVersion('')).toBe(false);
    expect(isCurrentOwnerTermsVersion(null)).toBe(false);
  });

  it('uses a scoped, non-sensitive cookie name', () => {
    expect(OWNER_TERMS_COOKIE).toBe('turfly_owner_terms');
    expect(OWNER_TERMS_COOKIE).not.toMatch(/token|secret|key/i);
  });
});

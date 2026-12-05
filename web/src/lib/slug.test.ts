import { describe, expect, it } from 'vitest';
import { isSlugValid, RESERVED_SLUGS } from './slug';

describe('tenant slug validation', () => {
  it('accepts normal slugs', () => {
    expect(isSlugValid('gamepoint-arena')).toBe(true);
    expect(isSlugValid('turf-42')).toBe(true);
  });
  it('rejects reserved system names', () => {
    for (const s of ['www', 'admin', 'api', 'auth', 'api']) {
      expect(RESERVED_SLUGS.has(s)).toBe(true);
      expect(isSlugValid(s)).toBe(false);
    }
  });
  it('rejects bad formats', () => {
    expect(isSlugValid('ab')).toBe(false);
    expect(isSlugValid('--x')).toBe(false);
    expect(isSlugValid('Gamepoint')).toBe(false);
    expect(isSlugValid('a--b')).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { isValidSportSlug, normalizeSportSlug, sportName, SPORTS } from './domain';

describe('domain sports catalog and custom sport normalization', () => {
  it('includes swimming pool and key multi-sport offerings without duplicates', () => {
    const slugs = SPORTS.map((s) => s.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs).toContain('swimming-pool');
    expect(slugs).toContain('pickleball');
    expect(slugs).toContain('padel');
    expect(slugs).toContain('cricket-nets');
    expect(slugs).toContain('table-tennis');
    expect(slugs).toContain('squash');
    expect(slugs).toContain('futsal');
  });

  it('normalizes custom sports into valid lowercase kebab-case slugs', () => {
    expect(normalizeSportSlug('Rifle Shooting 10m')).toBe('rifle-shooting-10m');
    expect(normalizeSportSlug('  Pool / Snooker! ')).toBe('pool-snooker');
    expect(isValidSportSlug(normalizeSportSlug('Carrom Board'))).toBe(true);
    expect(isValidSportSlug(normalizeSportSlug('   '))).toBe(false);
  });

  it('formats built-in, alias, and custom sport names cleanly', () => {
    expect(sportName('swimming-pool')).toBe('Swimming Pool');
    expect(sportName('swimming')).toBe('Swimming Pool');
    expect(sportName('cue-sports')).toBe('Cue Sports (Snooker / Pool)');
    expect(sportName('rifle-shooting')).toBe('Rifle Shooting');
  });
});

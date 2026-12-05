import { describe, expect, it } from 'vitest';
import {
  isOwnerTextSize,
  resolveStoredTextSize,
  textSizePx,
} from './owner-preferences';

describe('owner text size preferences', () => {
  it('accepts only the three supported sizes', () => {
    expect(isOwnerTextSize('sm')).toBe(true);
    expect(isOwnerTextSize('md')).toBe(true);
    expect(isOwnerTextSize('lg')).toBe(true);
    expect(isOwnerTextSize('xl')).toBe(false);
  });

  it('falls back to the default size for corrupt storage', () => {
    expect(resolveStoredTextSize('lg')).toBe('lg');
    expect(resolveStoredTextSize('')).toBe('md');
    expect(resolveStoredTextSize(null)).toBe('md');
    expect(resolveStoredTextSize('huge')).toBe('md');
  });

  it('maps each size to a root font size', () => {
    expect(textSizePx('sm')).toBe('14px');
    expect(textSizePx('md')).toBe('16px');
    expect(textSizePx('lg')).toBe('18px');
  });
});

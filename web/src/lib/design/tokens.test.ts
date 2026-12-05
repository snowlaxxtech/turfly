import { describe, expect, it } from 'vitest';
import {
  BRAND_COLORS,
  contrastRatio,
  SPACING_TOKENS,
  TYPE_SCALE_TOKENS,
  Z_INDEX_TOKENS,
} from './tokens';

describe('design token maps', () => {
  it('keeps spacing on the 4pt grid', () => {
    for (const token of SPACING_TOKENS) expect(token.px % 4, token.name).toBe(0);
  });

  it('orders z-index layers from base to toast', () => {
    const values = Z_INDEX_TOKENS.map((token) => token.value);
    expect(values).toEqual([...values].sort((first, second) => first - second));
  });

  it('keeps the fluid scale ordered', () => {
    const numeric = TYPE_SCALE_TOKENS.map((token) => (token.name === '2xs' ? 0 : Number.parseInt(token.name, 10)));
    expect(numeric).toEqual([...numeric].sort((first, second) => first - second));
  });

  it('keeps brand text pairs above WCAG AA', () => {
    expect(contrastRatio(BRAND_COLORS.pitch, BRAND_COLORS.paper)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(BRAND_COLORS.pitch, BRAND_COLORS.lime)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(BRAND_COLORS.ink, BRAND_COLORS.paper)).toBeGreaterThanOrEqual(7);
  });
});

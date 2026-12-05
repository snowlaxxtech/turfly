import { describe, expect, it } from 'vitest';
import { tenantSlugForHost } from './host';

describe('host tenant resolution', () => {
  it('extracts only one label below the root domain', () => {
    expect(tenantSlugForHost('alpha.turfly.in', 'turfly.in')).toBe('alpha');
    expect(tenantSlugForHost('ALPHA.TURFLY.IN', 'turfly.in')).toBe('alpha');
    expect(tenantSlugForHost('deep.alpha.turfly.in', 'turfly.in')).toBeNull();
  });

  it('does not treat app or reserved hosts as venues', () => {
    expect(tenantSlugForHost('turfly.in', 'turfly.in')).toBeNull();
    expect(tenantSlugForHost('www.turfly.in', 'turfly.in')).toBeNull();
    expect(tenantSlugForHost('admin.turfly.in', 'turfly.in')).toBeNull();
    expect(tenantSlugForHost('api.turfly.in', 'turfly.in')).toBeNull();
  });

  it('supports local subdomains with ports stripped by callers', () => {
    expect(tenantSlugForHost('alpha.localhost', 'localhost')).toBe('alpha');
    expect(tenantSlugForHost('alpha.turfly.in', '')).toBeNull();
  });
});

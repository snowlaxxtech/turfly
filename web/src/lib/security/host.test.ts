import { describe, expect, it } from 'vitest';
import {
  RESERVED_SUBDOMAINS,
  extractTenantSlug,
  isCustomDomainCandidate,
  isKnownPlatformHostname,
  isPreviewDeploymentHost,
  isReservedSubdomain,
  normalizeRootDomain,
  parseHostHeader,
  resolveTrustedHost,
} from './host';
import { RESERVED_SLUGS } from '@/lib/slug';

function trusted(raw: string) {
  const result = parseHostHeader(raw);
  if (!result.ok) throw new Error(`Expected valid host: ${raw} (${result.reason})`);
  return result.host;
}

describe('host header validation', () => {
  it('accepts normal domains, ports and absolute trailing dots', () => {
    expect(trusted('turfly.in').host).toBe('turfly.in');
    expect(trusted('ALPHA.Turfly.IN:443').host).toBe('alpha.turfly.in:443');
    expect(trusted('example.com.').hostname).toBe('example.com');
    expect(trusted('alpha.localhost:3000')).toMatchObject({
      hostname: 'alpha.localhost',
      port: 3000,
      isLocalhost: true,
    });
  });

  it('supports IPv4 and bracketed IPv6 hosts', () => {
    expect(trusted('127.0.0.1:3000')).toMatchObject({
      hostname: '127.0.0.1',
      port: 3000,
      isIp: true,
    });
    expect(trusted('[::1]:3000')).toMatchObject({
      hostname: '::1',
      port: 3000,
      host: '[::1]:3000',
      isIp: true,
      isLocalhost: true,
    });
  });

  it('rejects missing, comma-joined and injection-shaped values', () => {
    for (const value of [
      null,
      '',
      'alpha.turfly.in, evil.example',
      'alpha.turfly.in/path',
      'user@alpha.turfly.in',
      'alpha turfly.in',
      'alpha\tturfly.in',
      'alpha.turfly.in\\evil',
      'alpha.turfly.in?x=1',
      'alpha.turfly.in#x',
      '%61lpha.turfly.in',
    ]) {
      expect(parseHostHeader(value).ok, String(value)).toBe(false);
    }
  });

  it('rejects malformed labels, invalid IPs and IDN/punycode', () => {
    for (const value of [
      '-alpha.turfly.in',
      'alpha-.turfly.in',
      'a..turfly.in',
      '.alpha.turfly.in',
      'alpha..',
      'xn--bcher-kva.example',
      '999.1.1.1',
      '01.2.3.4',
      '[::1',
      '[zzzz]',
      'alpha.turfly.in:abc',
      'alpha.turfly.in:0',
      'alpha.turfly.in:70000',
      'alpha.turfly.in:80:90',
      'münchen.example',
      `${'a'.repeat(64)}.example`,
    ]) {
      expect(parseHostHeader(value).ok, String(value)).toBe(false);
    }
  });

  it('only trusts the Host header, never X-Forwarded-Host', () => {
    const headers = new Headers({
      host: 'alpha.turfly.in',
      'x-forwarded-host': 'evil.example',
    });
    const result = resolveTrustedHost(headers);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.host.hostname).toBe('alpha.turfly.in');
  });
});

describe('tenant slug extraction', () => {
  it('extracts only one label below the root', () => {
    expect(extractTenantSlug('alpha.turfly.in', 'turfly.in')).toBe('alpha');
    expect(extractTenantSlug('ALPHA.TURFLY.IN', 'turfly.in')).toBe('alpha');
    expect(extractTenantSlug('deep.alpha.turfly.in', 'turfly.in')).toBeNull();
    expect(extractTenantSlug('alpha.turfly.in', '')).toBeNull();
  });

  it('requires a dot boundary instead of a raw suffix match', () => {
    expect(extractTenantSlug('evilturfly.in', 'turfly.in')).toBeNull();
    expect(extractTenantSlug('turfly.in', 'turfly.in')).toBeNull();
  });

  it('keeps reserved labels visible to the caller and preserves the existing list', () => {
    expect(extractTenantSlug('www.turfly.in', 'turfly.in')).toBe('www');
    expect(isReservedSubdomain('www')).toBe(true);
    expect(isReservedSubdomain('admin')).toBe(true);
    expect(isReservedSubdomain('alpha')).toBe(false);
    expect(RESERVED_SUBDOMAINS.has('api')).toBe(true);
  });

  it('supports local subdomains', () => {
    expect(extractTenantSlug('alpha.localhost', 'localhost')).toBe('alpha');
    expect(extractTenantSlug('localhost', 'localhost')).toBeNull();
  });
});

describe('custom-domain candidates', () => {
  it('accepts dotted DNS names and rejects IPs/localhost', () => {
    expect(isCustomDomainCandidate('venue.example')).toBe(true);
    expect(isCustomDomainCandidate('deep.venue.example')).toBe(true);
    expect(isCustomDomainCandidate('localhost')).toBe(false);
    expect(isCustomDomainCandidate('alpha.localhost')).toBe(false);
    expect(isCustomDomainCandidate('127.0.0.1')).toBe(false);
    expect(isCustomDomainCandidate('::1')).toBe(false);
  });

  it('distinguishes platform hosts from unknown custom domains', () => {
    expect(
      isKnownPlatformHostname('turfly.in', { appHostname: 'turfly.in', rootDomain: 'turfly.in' })
    ).toBe(true);
    expect(
      isKnownPlatformHostname('www.turfly.in', { appHostname: 'turfly.in', rootDomain: 'turfly.in' })
    ).toBe(true);
    expect(
      isKnownPlatformHostname('evil.example', { appHostname: 'turfly.in', rootDomain: 'turfly.in' })
    ).toBe(false);
    expect(isPreviewDeploymentHost('turfly-git-main.vercel.app')).toBe(true);
  });

  it('keeps the slug and subdomain reserved lists identical', () => {
    expect([...RESERVED_SLUGS].sort()).toEqual([...RESERVED_SUBDOMAINS].sort());
    expect(RESERVED_SLUGS.has('owner')).toBe(true);
    expect(RESERVED_SUBDOMAINS.has('owner')).toBe(true);
    expect(RESERVED_SLUGS.has('staging')).toBe(true);
  });
});

describe('root-domain normalisation', () => {
  it('normalises configured roots', () => {
    expect(normalizeRootDomain(' Turfly.IN. ')).toBe('turfly.in');
    expect(normalizeRootDomain('turfly.in:443')).toBe('turfly.in');
  });
});

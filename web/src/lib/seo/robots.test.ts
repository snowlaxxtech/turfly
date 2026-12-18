import { describe, expect, it } from 'vitest';
import { buildRobotsTxt, ROBOTS_EXPLICIT_PUBLIC_PATHS } from './robots';
import { AI_CRAWLERS, PRIVATE_ROUTE_PREFIXES } from '@/lib/seo';

const SITE = 'https://turfly.in';

describe('robots.txt builder', () => {
  it('opens the root to all user agents and closes the private prefixes', () => {
    const txt = buildRobotsTxt({ siteUrl: SITE });
    const globalGroup = txt.slice(txt.indexOf('User-agent: *'), txt.indexOf('# Search and AI crawlers'));
    expect(globalGroup).toContain('Allow: /');
    for (const prefix of PRIVATE_ROUTE_PREFIXES) {
      expect(globalGroup).toContain(`Disallow: ${prefix}`);
    }
  });

  it('gives every AI crawler its own group with the identical disallow list', () => {
    const txt = buildRobotsTxt({ siteUrl: SITE });
    for (const crawler of AI_CRAWLERS) {
      const start = txt.indexOf(`User-agent: ${crawler}`);
      expect(start).toBeGreaterThan(0);
      const group = txt.slice(start, txt.indexOf('User-agent:', start + 1));
      expect(group).toContain('Allow: /');
      for (const prefix of PRIVATE_ROUTE_PREFIXES) {
        expect(group).toContain(`Disallow: ${prefix}`);
      }
    }
  });

  it('closes booking passes and internal admin/auth/api routes while opening public and demo paths', () => {
    const txt = buildRobotsTxt({ siteUrl: SITE });
    expect(txt).toContain('Disallow: /b/');
    expect(txt).toContain('Disallow: /admin/');
    expect(txt).toContain('Disallow: /auth/');
    expect(txt).not.toContain('Disallow: /demo/');
    expect(txt).not.toContain('Disallow: /demo-website');
    // /pricing and /legal do not exist as routes and must not be advertised.
    expect(ROBOTS_EXPLICIT_PUBLIC_PATHS).not.toContain('/pricing' as never);
    expect(ROBOTS_EXPLICIT_PUBLIC_PATHS).not.toContain('/legal' as never);
    expect(txt).toContain('Allow: /for-owners');
    expect(txt).toContain('Allow: /t/');
  });

  it('points at the canonical sitemap and index files', () => {
    const txt = buildRobotsTxt({ siteUrl: SITE });
    expect(txt).toContain(`Sitemap: ${SITE}/sitemap.xml`);
    expect(txt).toContain(`# LLM index: ${SITE}/llms.txt`);
    expect(txt).toContain(`# Full LLM index: ${SITE}/llms-full.txt`);
  });
});

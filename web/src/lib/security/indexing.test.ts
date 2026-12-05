import { describe, expect, it } from 'vitest';
import {
  isHostSearchIndexable,
  isSearchIndexingEnabled,
  isStagingHostname,
  SEARCH_INDEX_BLOCKER_HINTS,
  searchIndexingBlocker,
} from './indexing';

const PRODUCTION = {
  NODE_ENV: 'production',
  NEXT_PUBLIC_APP_URL: 'https://turfly.in',
  ROOT_DOMAIN: 'turfly.in',
};

describe('search indexing environment', () => {
  it('keeps the production main host indexable', () => {
    expect(isSearchIndexingEnabled(PRODUCTION)).toBe(true);
    expect(
      isSearchIndexingEnabled({ ...PRODUCTION, NEXT_PUBLIC_APP_URL: 'https://www.turfly.in' })
    ).toBe(true);
    expect(isHostSearchIndexable('turfly.in', PRODUCTION)).toBe(true);
    expect(isHostSearchIndexable('alpha.turfly.in', PRODUCTION)).toBe(true);
  });

  it('turns indexing off outside production', () => {
    expect(isSearchIndexingEnabled({ ...PRODUCTION, NODE_ENV: 'development' })).toBe(false);
    expect(isSearchIndexingEnabled({ ...PRODUCTION, VERCEL_ENV: 'preview' })).toBe(false);
    expect(
      isSearchIndexingEnabled({
        NODE_ENV: 'production',
        NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
      })
    ).toBe(false);
    expect(
      isSearchIndexingEnabled({
        NODE_ENV: 'production',
        NEXT_PUBLIC_APP_URL: 'https://turfly-git-main.vercel.app',
      })
    ).toBe(false);
  });

  it('treats staging hosts as non-indexable even in a production build', () => {
    expect(isStagingHostname('staging.turfly.in', 'turfly.in')).toBe(true);
    expect(isHostSearchIndexable('staging.turfly.in', PRODUCTION)).toBe(false);
    expect(
      isSearchIndexingEnabled({
        NODE_ENV: 'production',
        NEXT_PUBLIC_APP_URL: 'https://staging.turfly.in',
        ROOT_DOMAIN: 'turfly.in',
      })
    ).toBe(false);
  });

  it('explains exactly why a host is blocked from indexing', () => {
    expect(searchIndexingBlocker(PRODUCTION, 'turfly.in')).toBeNull();
    expect(searchIndexingBlocker(PRODUCTION, 'turfly-web-two.vercel.app')).toBe('preview-host');
    expect(
      SEARCH_INDEX_BLOCKER_HINTS[searchIndexingBlocker(PRODUCTION, 'x.vercel.app') ?? 'preview-host']
    ).toMatch(/production domain/i);
    expect(
      searchIndexingBlocker(
        { NODE_ENV: 'production', NEXT_PUBLIC_APP_URL: 'https://turfly-web-two.vercel.app' },
        'turfly.in'
      )
    ).toBe('app-url-not-production');
    expect(searchIndexingBlocker({ ...PRODUCTION, VERCEL_ENV: 'preview' })).toBe('not-production');
    expect(searchIndexingBlocker({ ...PRODUCTION, NODE_ENV: 'development' })).toBe('not-production');
    expect(searchIndexingBlocker(PRODUCTION, 'staging.turfly.in')).toBe('staging-host');
  });

  it('allows production indexing via fallback domain env vars and live production hosts', () => {
    expect(
      isSearchIndexingEnabled({
        NODE_ENV: 'production',
        VERCEL_PROJECT_PRODUCTION_URL: 'bookturfly.in',
      })
    ).toBe(true);
    expect(
      isSearchIndexingEnabled({
        NODE_ENV: 'production',
        ROOT_DOMAIN: 'bookturfly.in',
      })
    ).toBe(true);
    expect(
      isSearchIndexingEnabled({
        NODE_ENV: 'production',
        NEXT_PUBLIC_ROOT_DOMAIN: 'bookturfly.in',
      })
    ).toBe(true);
    expect(isHostSearchIndexable('bookturfly.in', { NODE_ENV: 'production' })).toBe(true);
    expect(
      isHostSearchIndexable('bookturfly.in', { NODE_ENV: 'production', VERCEL_ENV: 'production' })
    ).toBe(true);
    expect(
      isHostSearchIndexable('bookturfly.in', { NODE_ENV: 'production', VERCEL_ENV: 'preview' })
    ).toBe(false);
    expect(
      isHostSearchIndexable('bookturfly.in', { NODE_ENV: 'production', VERCEL_ENV: 'development' })
    ).toBe(false);
    expect(isHostSearchIndexable('bookturfly-git-main.vercel.app', { NODE_ENV: 'production' })).toBe(
      false
    );
    expect(isHostSearchIndexable('localhost', { NODE_ENV: 'production' })).toBe(false);
    expect(isHostSearchIndexable('staging.bookturfly.in', { NODE_ENV: 'production' })).toBe(false);
  });
});

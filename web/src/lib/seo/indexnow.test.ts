import { describe, expect, it, vi } from 'vitest';
import {
  buildAllIndexableSiteUrls,
  INDEXNOW_ENDPOINT,
  INDEXNOW_KEY,
  submitIndexNowUrls,
} from './indexnow';
import { PROGRAMMATIC_CITY_SLUGS } from '@/lib/seo';
import { BLOG_ARTICLES } from '@/lib/blog/articles';

describe('IndexNow helpers', () => {
  it('uses the configured 32-char hex IndexNow API key', () => {
    expect(INDEXNOW_KEY).toBe('d6363a94bae541099002922bbb7af704');
  });

  it('builds the full deduplicated list of static, city-hub, and blog URLs', () => {
    const urls = buildAllIndexableSiteUrls('https://bookturfly.in');
    expect(urls).toContain('https://bookturfly.in/');
    expect(urls).toContain('https://bookturfly.in/turf-booking-software');
    expect(urls).toContain('https://bookturfly.in/authors/bookturfly-team');
    for (const city of PROGRAMMATIC_CITY_SLUGS) {
      expect(urls).toContain(`https://bookturfly.in/turf-booking-software/${city}`);
    }
    for (const article of BLOG_ARTICLES) {
      expect(urls).toContain(`https://bookturfly.in/blog/${article.slug}`);
    }
    expect(new Set(urls).size).toBe(urls.length);
  });

  it('submits valid host-scoped JSON payload to api.indexnow.org/IndexNow', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('', { status: 200 }));

    const result = await submitIndexNowUrls(
      [
        'https://bookturfly.in/',
        '/blog',
        '/blog', // duplicate
        'https://evil.example.com/phish', // wrong host -> ignored
      ],
      'bookturfly.in',
      fetchMock as unknown as typeof fetch
    );

    expect(result).toEqual({
      ok: true,
      status: 200,
      host: 'bookturfly.in',
      keyLocation: `https://bookturfly.in/${INDEXNOW_KEY}.txt`,
      submittedCount: 2,
      error: undefined,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [endpoint, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(endpoint).toBe(INDEXNOW_ENDPOINT);
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({
      host: 'bookturfly.in',
      key: INDEXNOW_KEY,
      keyLocation: `https://bookturfly.in/${INDEXNOW_KEY}.txt`,
      urlList: ['https://bookturfly.in/', 'https://bookturfly.in/blog'],
    });
  });

  it('handles HTTP 202 Accepted and non-2xx error responses cleanly', async () => {
    const acceptedMock = vi.fn().mockResolvedValue(new Response('', { status: 202 }));
    const okRes = await submitIndexNowUrls(
      ['https://bookturfly.in/'],
      'bookturfly.in',
      acceptedMock as unknown as typeof fetch
    );
    expect(okRes.ok).toBe(true);
    expect(okRes.status).toBe(202);

    const forbiddenMock = vi.fn().mockResolvedValue(new Response('', { status: 403 }));
    const errRes = await submitIndexNowUrls(
      ['https://bookturfly.in/'],
      'bookturfly.in',
      forbiddenMock as unknown as typeof fetch
    );
    expect(errRes.ok).toBe(false);
    expect(errRes.status).toBe(403);
    expect(errRes.error).toBe('indexnow_http_403');
  });
});

import { describe, expect, it, vi } from 'vitest';
import {
  addDomainToVercelProject,
  isVercelDomainsConfigured,
  normalizeCustomDomain,
  removeDomainFromVercelProject,
  verifyDomainOnVercelProject,
} from './vercel-domains';

vi.mock('server-only', () => ({}));

const ENV = {
  VERCEL_API_TOKEN: 'vercel_tok_test_123',
  VERCEL_PROJECT_ID: 'prj_bookturfly_001',
  VERCEL_TEAM_ID: 'team_bookturfly',
};

describe('Vercel Domains API v10 automation', () => {
  it('normalizes valid venue custom domains and rejects localhost/IP/garbage inputs', () => {
    expect(normalizeCustomDomain('https://BOOK.GreenlaneTurf.in/path')).toBe('book.greenlaneturf.in');
    expect(normalizeCustomDomain('play.myarena.co.in.')).toBe('play.myarena.co.in');
    expect(normalizeCustomDomain('localhost')).toBeNull();
    expect(normalizeCustomDomain('127.0.0.1')).toBeNull();
    expect(normalizeCustomDomain('bad host name')).toBeNull();
  });

  it('gracefully reports unconfigured when Vercel credentials are absent', async () => {
    expect(isVercelDomainsConfigured({})).toBe(false);
    const res = await addDomainToVercelProject('book.turf.in', { env: {} });
    expect(res.configured).toBe(false);
    expect(res.ok).toBe(false);
  });

  it('registers a custom domain via POST /v10/projects/{id}/domains with Bearer auth', async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toBe(
        'https://api.vercel.com/v10/projects/prj_bookturfly_001/domains?teamId=team_bookturfly'
      );
      expect(init?.method).toBe('POST');
      expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer vercel_tok_test_123');
      expect(JSON.parse(String(init?.body))).toEqual({ name: 'book.greenlane.in' });
      return new Response(JSON.stringify({ name: 'book.greenlane.in', verified: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const res = await addDomainToVercelProject('book.greenlane.in', {
      env: ENV,
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(res.configured).toBe(true);
    expect(res.ok).toBe(true);
    expect(res.verified).toBe(true);
  });

  it('verifies and removes custom domains cleanly via Vercel API', async () => {
    const verifyFetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toContain('/v9/projects/prj_bookturfly_001/domains/book.greenlane.in/verify');
      expect(init?.method).toBe('POST');
      return new Response(JSON.stringify({ verified: true }), { status: 200 });
    });

    const verifyRes = await verifyDomainOnVercelProject('book.greenlane.in', {
      env: ENV,
      fetchImpl: verifyFetch as unknown as typeof fetch,
    });
    expect(verifyRes.ok).toBe(true);
    expect(verifyRes.verified).toBe(true);

    const deleteFetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toContain('/v9/projects/prj_bookturfly_001/domains/book.greenlane.in');
      expect(init?.method).toBe('DELETE');
      return new Response(null, { status: 204 });
    });

    const deleteRes = await removeDomainFromVercelProject('book.greenlane.in', {
      env: ENV,
      fetchImpl: deleteFetch as unknown as typeof fetch,
    });
    expect(deleteRes.ok).toBe(true);
  });
});

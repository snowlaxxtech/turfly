import { resolveAppUrl } from '@/lib/app-url';
import { structuredLog } from '@/lib/analytics/logger';
import { BLOG_ARTICLES } from '@/lib/blog/articles';
import { normalizeRootDomain } from '@/lib/security/host';
import {
  absoluteUrl,
  PROGRAMMATIC_CITY_SLUGS,
  STATIC_INDEXABLE_PATHS,
} from '@/lib/seo';

export const INDEXNOW_KEY = 'd6363a94bae541099002922bbb7af704';
export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/IndexNow';
const MAX_URLS_PER_SUBMISSION = 10_000;

export interface IndexNowSubmissionResult {
  ok: boolean;
  status: number;
  host: string;
  keyLocation: string;
  submittedCount: number;
  error?: string;
}

function resolveIndexNowHost(host?: string): string {
  const candidate = (host || '').trim();
  if (candidate) {
    try {
      const parsed = candidate.includes('://') ? new URL(candidate) : new URL(`https://${candidate}`);
      return normalizeRootDomain(parsed.hostname);
    } catch {
      return normalizeRootDomain(candidate);
    }
  }
  try {
    return normalizeRootDomain(new URL(resolveAppUrl()).hostname);
  } catch {
    return 'bookturfly.in';
  }
}

function normalizeUrlList(urls: string[], host: string): string[] {
  const base = `https://${host}`;
  const normalized: string[] = [];
  const seen = new Set<string>();

  for (const raw of urls) {
    if (normalized.length >= MAX_URLS_PER_SUBMISSION) break;
    const value = (raw || '').trim();
    if (!value) continue;
    try {
      const parsed = value.startsWith('/') ? new URL(value, base) : new URL(value);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') continue;
      if (normalizeRootDomain(parsed.hostname) !== host) continue;
      const href = parsed.toString();
      if (!seen.has(href)) {
        seen.add(href);
        normalized.push(href);
      }
    } catch {
      continue;
    }
  }

  return normalized;
}

/**
 * Build the full list of indexable BookTurfly URLs for bulk IndexNow pings:
 * static pages, all 12 programmatic city hubs, and all editorial blog playbooks.
 */
export function buildAllIndexableSiteUrls(appUrl: string = resolveAppUrl()): string[] {
  const seen = new Set<string>();
  const urls: string[] = [];

  const add = (path: string) => {
    const full = absoluteUrl(appUrl, path);
    if (!seen.has(full)) {
      seen.add(full);
      urls.push(full);
    }
  };

  for (const entry of STATIC_INDEXABLE_PATHS) add(entry.path);
  for (const city of PROGRAMMATIC_CITY_SLUGS) add(`/turf-booking-software/${city}`);
  for (const article of BLOG_ARTICLES) add(`/blog/${article.slug}`);

  return urls;
}

export async function submitIndexNowUrls(
  urls: string[],
  host?: string,
  fetchImpl: typeof fetch = fetch
): Promise<IndexNowSubmissionResult> {
  const resolvedHost = resolveIndexNowHost(host);
  const keyLocation = `https://${resolvedHost}/${INDEXNOW_KEY}.txt`;
  const urlList = normalizeUrlList(urls, resolvedHost);

  if (!resolvedHost || urlList.length === 0) {
    return {
      ok: false,
      status: 400,
      host: resolvedHost,
      keyLocation,
      submittedCount: 0,
      error: 'no_valid_urls',
    };
  }

  try {
    const response = await fetchImpl(INDEXNOW_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
      },
      body: JSON.stringify({
        host: resolvedHost,
        key: INDEXNOW_KEY,
        keyLocation,
        urlList,
      }),
      cache: 'no-store',
    });

    const ok = response.status === 200 || response.status === 202;
    return {
      ok,
      status: response.status,
      host: resolvedHost,
      keyLocation,
      submittedCount: urlList.length,
      error: ok ? undefined : `indexnow_http_${response.status}`,
    };
  } catch {
    return {
      ok: false,
      status: 502,
      host: resolvedHost,
      keyLocation,
      submittedCount: 0,
      error: 'indexnow_network_error',
    };
  }
}

/**
 * Non-blocking IndexNow ping invoked whenever a turf is published, approved,
 * or updated. Logs submission status safely and never throws.
 */
export async function notifyIndexNowForVenue(slug: string): Promise<IndexNowSubmissionResult | null> {
  const cleanSlug = (slug || '').trim().toLowerCase();
  if (!cleanSlug) return null;
  if (process.env.NODE_ENV !== 'production' && process.env.INDEXNOW_FORCE_ENABLE !== 'true') {
    return null;
  }
  const appUrl = resolveAppUrl();
  const urls = [absoluteUrl(appUrl, `/t/${cleanSlug}`), absoluteUrl(appUrl, '/venues')];
  const result = await submitIndexNowUrls(urls);
  structuredLog(result.ok ? 'info' : 'warn', 'seo.indexnow_venue_ping', {
    slug: cleanSlug,
    ok: result.ok,
    status: result.status,
    submitted_count: result.submittedCount,
    error: result.error ?? null,
  });
  return result;
}

import { resolveAppUrl } from '@/lib/app-url';
import { normalizeRootDomain } from '@/lib/security/host';

export const INDEXNOW_KEY = 'd0686924c3374d7a8b8ac79b809300c1';
export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/IndexNow';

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

export async function submitIndexNowUrls(
  urls: string[],
  host?: string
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
    const response = await fetch(INDEXNOW_ENDPOINT, {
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

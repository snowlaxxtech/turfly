import { BRAND_URL } from './brand';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]', '0.0.0.0']);

function isLocalHostname(hostname: string): boolean {
  return LOCAL_HOSTS.has(hostname) || hostname.endsWith('.localhost');
}

/**
 * Normalizes a configured app URL: trims trailing slashes and upgrades any
 * public HTTP origin to HTTPS so canonicals, sitemaps and structured data never
 * advertise an insecure origin. Local development keeps HTTP on purpose.
 */
export function normalizeAppUrl(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (!isLocalHostname(url.hostname) && url.protocol === 'http:') {
      url.protocol = 'https:';
    }
    return url.toString().replace(/\/$/, '');
  } catch {
    return null;
  }
}

/**
 * The canonical origin for this deployment. Production never falls back to a
 * localhost origin, which would leak an insecure canonical URL to crawlers.
 */
export function resolveAppUrl(env: NodeJS.ProcessEnv = process.env): string {
  const configured = normalizeAppUrl(env.NEXT_PUBLIC_APP_URL);
  if (configured) return configured;
  return env.NODE_ENV === 'production' ? BRAND_URL : 'http://localhost:3000';
}

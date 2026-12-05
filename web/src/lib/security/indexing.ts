import { isPreviewDeploymentHost, normalizeRootDomain } from './host';

export interface IndexingEnvironment {
  NODE_ENV?: string;
  VERCEL_ENV?: string;
  VERCEL_PROJECT_PRODUCTION_URL?: string;
  NEXT_PUBLIC_APP_URL?: string;
  ROOT_DOMAIN?: string;
  NEXT_PUBLIC_ROOT_DOMAIN?: string;
}

const STAGING_LABELS = new Set(['staging', 'stage', 'preview', 'dev', 'test']);
const STAGING_PREFIX = /^(?:staging|stage|preview|deploy|pr)[-.]/;
const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;

export function hostnameFromUrl(value: string | null | undefined): string {
  if (!value) return '';
  try {
    return new URL(value).hostname.toLowerCase();
  } catch {
    return '';
  }
}

function normalizeConfiguredHost(value: string | null | undefined): string {
  if (!value) return '';
  const fromUrl = hostnameFromUrl(value);
  if (fromUrl) return normalizeRootDomain(fromUrl);
  return normalizeRootDomain(value);
}

function isProductionBuildEnvironment(env: IndexingEnvironment = process.env): boolean {
  if (env.NODE_ENV !== 'production') return false;
  const vercelEnv = (env.VERCEL_ENV || '').trim().toLowerCase();
  if (vercelEnv && vercelEnv !== 'production') return false;
  return true;
}

function configuredProductionHost(env: IndexingEnvironment = process.env): string {
  const rawAppUrl = (env.NEXT_PUBLIC_APP_URL || '').trim();
  if (rawAppUrl) {
    return hostnameFromUrl(rawAppUrl);
  }
  return normalizeConfiguredHost(
    env.VERCEL_PROJECT_PRODUCTION_URL || env.ROOT_DOMAIN || env.NEXT_PUBLIC_ROOT_DOMAIN
  );
}

export function isLocalhostHostname(hostname: string | null | undefined): boolean {
  const host = normalizeRootDomain(hostname);
  return host === 'localhost' || host.endsWith('.localhost') || host === '127.0.0.1' || host === '::1';
}

export function rootDomainForEnvironment(env: IndexingEnvironment = process.env): string {
  const appHost = hostnameFromUrl(env.NEXT_PUBLIC_APP_URL);
  const vercelProdHost = normalizeConfiguredHost(env.VERCEL_PROJECT_PRODUCTION_URL);
  return normalizeRootDomain(
    env.ROOT_DOMAIN ||
      env.NEXT_PUBLIC_ROOT_DOMAIN ||
      appHost.replace(/^www\./, '') ||
      vercelProdHost.replace(/^www\./, '')
  );
}

export function isStagingHostname(
  hostname: string | null | undefined,
  rootDomain: string | null | undefined = rootDomainForEnvironment()
): boolean {
  const host = normalizeRootDomain(hostname);
  const root = normalizeRootDomain(rootDomain);
  if (!host) return false;
  let label = host.split('.')[0] || '';
  if (root) {
    const suffix = `.${root}`;
    if (host === root) label = host.split('.')[0] || '';
    else if (host.endsWith(suffix)) label = host.slice(0, -suffix.length).split('.')[0] || '';
  }
  return STAGING_LABELS.has(label) || STAGING_PREFIX.test(label);
}

export function isSearchIndexingEnabled(env: IndexingEnvironment = process.env): boolean {
  if (!isProductionBuildEnvironment(env)) return false;

  const configuredHost = configuredProductionHost(env);
  if (
    !configuredHost ||
    isLocalhostHostname(configuredHost) ||
    isPreviewDeploymentHost(configuredHost)
  ) {
    return false;
  }
  if (isStagingHostname(configuredHost, rootDomainForEnvironment(env))) return false;
  return true;
}

export function isHostSearchIndexable(
  hostname: string | null | undefined,
  env: IndexingEnvironment = process.env
): boolean {
  if (!isProductionBuildEnvironment(env)) return false;
  const host = normalizeRootDomain(hostname);
  if (
    !host ||
    !host.includes('.') ||
    IPV4_RE.test(host) ||
    host.includes(':') ||
    isLocalhostHostname(host) ||
    isPreviewDeploymentHost(host)
  ) {
    return false;
  }
  return !isStagingHostname(host, rootDomainForEnvironment(env));
}

export type SearchIndexingBlocker =
  | 'not-production'
  | 'preview-host'
  | 'staging-host'
  | 'app-url-not-production';

/**
 * Owner-facing explanation for why a host or deployment is kept out of search
 * and AI indexes. Returns null exactly when indexing is allowed.
 */
export const SEARCH_INDEX_BLOCKER_HINTS: Record<SearchIndexingBlocker, string> = {
  'not-production': 'This deployment is not a production build, so search indexing stays off.',
  'preview-host':
    'Preview deployment hosts are never indexable. Open the production domain for the full robots rules, AI index, sitemap and feed.',
  'staging-host': 'Staging hosts are never indexable.',
  'app-url-not-production':
    'Set NEXT_PUBLIC_APP_URL to the production domain and redeploy to enable indexing on that domain.',
};

export function searchIndexingBlocker(
  env: IndexingEnvironment = process.env,
  hostname?: string | null
): SearchIndexingBlocker | null {
  if (!isProductionBuildEnvironment(env)) return 'not-production';
  if (hostname && isPreviewDeploymentHost(hostname)) return 'preview-host';
  if (hostname && isStagingHostname(hostname, rootDomainForEnvironment(env))) return 'staging-host';
  const configuredHost = configuredProductionHost(env);
  if (
    !configuredHost ||
    isLocalhostHostname(configuredHost) ||
    isPreviewDeploymentHost(configuredHost)
  ) {
    return 'app-url-not-production';
  }
  if (isStagingHostname(configuredHost, rootDomainForEnvironment(env))) return 'staging-host';
  return null;
}

/**
 * Trusted application origin resolver for auth callbacks and email links.
 * Never trusts arbitrary external hosts in production while preserving
 * verified first-party subdomains (e.g. yourturf.bookturfly.in).
 */
function configuredBaseUrl(): URL | null {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!configured) return null;
  try {
    const parsed = new URL(configured);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed;
    }
  } catch {
    // Ignore malformed configured URL.
  }
  return null;
}

function isTrustedFirstPartyHost(candidateHost: string, baseUrl: URL | null): boolean {
  const host = candidateHost.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.localhost')) {
    return true;
  }
  const configuredRoot = (process.env.ROOT_DOMAIN || baseUrl?.hostname || '')
    .trim()
    .toLowerCase()
    .replace(/^www\./, '');
  if (!configuredRoot) return false;
  return host === configuredRoot || host.endsWith(`.${configuredRoot}`);
}

export function resolveTrustedAppOrigin(requestUrl?: string): string {
  const baseUrl = configuredBaseUrl();

  if (requestUrl) {
    try {
      const parsed = new URL(requestUrl);
      const isHttp = parsed.protocol === 'https:' || parsed.protocol === 'http:';
      if (isHttp && isTrustedFirstPartyHost(parsed.hostname, baseUrl)) {
        if (baseUrl && parsed.hostname === baseUrl.hostname) {
          return baseUrl.origin;
        }
        // In production/configured environments, allow subdomains of configured root domain
        if (baseUrl || process.env.NODE_ENV !== 'production') {
          return parsed.origin;
        }
      }
    } catch {
      // Fall through to safe default
    }
  }

  if (baseUrl) return baseUrl.origin;
  return 'http://localhost:3000';
}

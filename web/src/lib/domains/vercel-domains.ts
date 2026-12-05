import 'server-only';

const VERCEL_API_BASE = 'https://api.vercel.com';
const REQUEST_TIMEOUT_MS = 10_000;
const DOMAIN_RE = /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/i;

export interface VercelDomainsEnv {
  VERCEL_API_TOKEN?: string;
  VERCEL_PROJECT_ID?: string;
  VERCEL_TEAM_ID?: string;
}

export interface VercelDomainChallenge {
  type: string;
  domain: string;
  value: string;
  reason?: string;
}

export interface VercelDomainActionResult {
  configured: boolean;
  ok: boolean;
  domain: string;
  verified?: boolean;
  alreadyExists?: boolean;
  verification?: VercelDomainChallenge[];
  error?: string;
}

export function isVercelDomainsConfigured(
  env: VercelDomainsEnv = process.env as VercelDomainsEnv
): boolean {
  return Boolean(env.VERCEL_API_TOKEN?.trim() && env.VERCEL_PROJECT_ID?.trim());
}

export function normalizeCustomDomain(raw: string): string | null {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '')
    .replace(/\.$/, '');

  if (!cleaned || cleaned.length < 4 || cleaned.length > 253) return null;
  if (!DOMAIN_RE.test(cleaned)) return null;
  if (cleaned === 'localhost' || cleaned.endsWith('.localhost')) return null;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(cleaned)) return null;
  return cleaned;
}

function teamQuery(env: VercelDomainsEnv): string {
  const teamId = env.VERCEL_TEAM_ID?.trim();
  return teamId ? `?teamId=${encodeURIComponent(teamId)}` : '';
}

function authHeaders(env: VercelDomainsEnv): Record<string, string> {
  return {
    Authorization: `Bearer ${env.VERCEL_API_TOKEN?.trim() || ''}`,
    'Content-Type': 'application/json',
  };
}

/**
 * Registers a venue custom domain (e.g. `book.yourturf.in`) directly on the
 * Vercel project via `POST /v10/projects/{id}/domains` so TLS/SSL issuance and
 * routing happen automatically without manual Vercel dashboard clicks.
 */
export async function addDomainToVercelProject(
  rawDomain: string,
  options: { env?: VercelDomainsEnv; fetchImpl?: typeof fetch } = {}
): Promise<VercelDomainActionResult> {
  const env = options.env ?? (process.env as VercelDomainsEnv);
  const domain = normalizeCustomDomain(rawDomain);
  if (!domain) {
    return { configured: isVercelDomainsConfigured(env), ok: false, domain: rawDomain, error: 'Invalid domain hostname.' };
  }
  if (!isVercelDomainsConfigured(env)) {
    return { configured: false, ok: false, domain, error: 'Vercel Domains API credentials not configured.' };
  }

  const projectId = encodeURIComponent(env.VERCEL_PROJECT_ID!.trim());
  const fetchImpl = options.fetchImpl ?? fetch;

  try {
    const res = await fetchImpl(`${VERCEL_API_BASE}/v10/projects/${projectId}/domains${teamQuery(env)}`, {
      method: 'POST',
      headers: authHeaders(env),
      body: JSON.stringify({ name: domain }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    const data = (await res.json().catch(() => ({}))) as {
      verified?: boolean;
      verification?: VercelDomainChallenge[];
      error?: { code?: string; message?: string };
    };

    if (res.ok) {
      return {
        configured: true,
        ok: true,
        domain,
        verified: Boolean(data.verified),
        verification: Array.isArray(data.verification) ? data.verification : [],
      };
    }

    if (res.status === 409 && data.error?.code === 'domain_already_in_use') {
      return {
        configured: true,
        ok: true,
        domain,
        alreadyExists: true,
        verified: false,
      };
    }

    return {
      configured: true,
      ok: false,
      domain,
      error: data.error?.message || `Vercel rejected domain registration (${res.status}).`,
    };
  } catch (err) {
    return {
      configured: true,
      ok: false,
      domain,
      error: err instanceof Error ? err.message : 'Network error calling Vercel Domains API.',
    };
  }
}

/**
 * Triggers DNS/TLS verification on Vercel (`POST /v9/projects/{id}/domains/{domain}/verify`).
 */
export async function verifyDomainOnVercelProject(
  rawDomain: string,
  options: { env?: VercelDomainsEnv; fetchImpl?: typeof fetch } = {}
): Promise<VercelDomainActionResult> {
  const env = options.env ?? (process.env as VercelDomainsEnv);
  const domain = normalizeCustomDomain(rawDomain);
  if (!domain) {
    return { configured: isVercelDomainsConfigured(env), ok: false, domain: rawDomain, error: 'Invalid domain hostname.' };
  }
  if (!isVercelDomainsConfigured(env)) {
    return { configured: false, ok: false, domain, error: 'Vercel Domains API credentials not configured.' };
  }

  const projectId = encodeURIComponent(env.VERCEL_PROJECT_ID!.trim());
  const fetchImpl = options.fetchImpl ?? fetch;

  try {
    const res = await fetchImpl(
      `${VERCEL_API_BASE}/v9/projects/${projectId}/domains/${encodeURIComponent(domain)}/verify${teamQuery(env)}`,
      {
        method: 'POST',
        headers: authHeaders(env),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      }
    );

    const data = (await res.json().catch(() => ({}))) as {
      verified?: boolean;
      verification?: VercelDomainChallenge[];
      error?: { message?: string };
    };

    if (!res.ok) {
      return {
        configured: true,
        ok: false,
        domain,
        error: data.error?.message || `Vercel domain verification failed (${res.status}).`,
      };
    }

    return {
      configured: true,
      ok: true,
      domain,
      verified: Boolean(data.verified),
      verification: Array.isArray(data.verification) ? data.verification : [],
    };
  } catch (err) {
    return {
      configured: true,
      ok: false,
      domain,
      error: err instanceof Error ? err.message : 'Network error verifying domain on Vercel.',
    };
  }
}

/**
 * Removes a rejected or deleted custom domain from the Vercel project.
 */
export async function removeDomainFromVercelProject(
  rawDomain: string,
  options: { env?: VercelDomainsEnv; fetchImpl?: typeof fetch } = {}
): Promise<VercelDomainActionResult> {
  const env = options.env ?? (process.env as VercelDomainsEnv);
  const domain = normalizeCustomDomain(rawDomain);
  if (!domain) {
    return { configured: isVercelDomainsConfigured(env), ok: false, domain: rawDomain, error: 'Invalid domain hostname.' };
  }
  if (!isVercelDomainsConfigured(env)) {
    return { configured: false, ok: false, domain, error: 'Vercel Domains API credentials not configured.' };
  }

  const projectId = encodeURIComponent(env.VERCEL_PROJECT_ID!.trim());
  const fetchImpl = options.fetchImpl ?? fetch;

  try {
    const res = await fetchImpl(
      `${VERCEL_API_BASE}/v9/projects/${projectId}/domains/${encodeURIComponent(domain)}${teamQuery(env)}`,
      {
        method: 'DELETE',
        headers: authHeaders(env),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      }
    );
    if (res.ok || res.status === 404) {
      return { configured: true, ok: true, domain };
    }
    const data = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
    return {
      configured: true,
      ok: false,
      domain,
      error: data.error?.message || `Could not remove domain from Vercel (${res.status}).`,
    };
  } catch (err) {
    return {
      configured: true,
      ok: false,
      domain,
      error: err instanceof Error ? err.message : 'Network error removing domain on Vercel.',
    };
  }
}

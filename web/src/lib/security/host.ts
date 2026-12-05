/**
 * Host-header validation and tenant slug extraction.
 *
 * Security rules:
 * - Only the HTTP `Host` header is trusted. `X-Forwarded-Host` is deliberately
 *   ignored: a client can set it on most proxies, and host-based tenant routing
 *   must never be driven by a value the caller controls.
 * - The platform edge/proxy must preserve the original public `Host` header.
 * - Malformed values, userinfo, paths, commas, control characters, IDN/punycode
 *   labels and invalid ports are rejected rather than normalised into a host.
 */

export const MAX_HOST_HEADER_LENGTH = 320;
export const MAX_HOSTNAME_LENGTH = 253;
const MAX_LABEL_LENGTH = 63;

/**
 * Mirrors the reserved list used by the middleware. Kept in a Set so host
 * routing and tests share the exact same behaviour.
 */
export const RESERVED_SUBDOMAINS: ReadonlySet<string> = new Set([
  'www', 'admin', 'api', 'auth', 'app', 'mail', 'ftp', 'localhost',
  'staging', 'stage', 'preview', 'dev', 'test', 'dashboard', 'static', 'cdn', 'status', 'docs',
  'turfly', 'support', 'help', 'login', 'signup', 'account', 'owner',
]);

const PREVIEW_DEPLOYMENT_SUFFIXES = ['.vercel.app', '.vercel.sh', '.now.sh'];

export function isPreviewDeploymentHost(hostname: string | null | undefined): boolean {
  const host = normalizeRootDomain(hostname);
  if (!host) return false;
  return PREVIEW_DEPLOYMENT_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

export function isKnownPlatformHostname(
  hostname: string | null | undefined,
  options: { appHostname?: string | null; rootDomain?: string | null }
): boolean {
  const host = normalizeRootDomain(hostname);
  if (!host) return false;
  const app = normalizeRootDomain(options.appHostname);
  const root = normalizeRootDomain(options.rootDomain);
  if (app && (host === app || host === `www.${app}`)) return true;
  if (root && (host === root || host === `www.${root}`)) return true;
  return false;
}

export interface TrustedHost {
  /** Lowercase hostname without a port or brackets (IPv6 is returned without `[]`). */
  hostname: string;
  port: number | null;
  /** Canonical `host[:port]` value suitable for a URL authority. */
  host: string;
  isIp: boolean;
  isLocalhost: boolean;
}

export type HostRejectionReason =
  | 'missing'
  | 'malformed'
  | 'too_long'
  | 'invalid_port'
  | 'invalid_hostname'
  | 'punycode';

export type HostParseResult =
  | { ok: true; host: TrustedHost }
  | { ok: false; reason: HostRejectionReason };

const LABEL_RE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
const IPV4_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const IPV4_LIKE_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;
// Deliberately conservative: accepts standard IPv6 characters, then validates
// the shape (one `::`, groups of 1-4 hex digits) in isValidIpv6.
const IPV6_CHARS_RE = /^[0-9a-f:]+$/;
const PRINTABLE_ASCII_RE = /^[\x21-\x7e]+$/;

function fail(reason: HostRejectionReason): HostParseResult {
  return { ok: false, reason };
}

function stripBrackets(value: string): string {
  return value.startsWith('[') && value.endsWith(']') ? value.slice(1, -1) : value;
}

function isValidIpv4(value: string): boolean {
  const match = IPV4_RE.exec(value);
  if (!match) return false;
  return match.slice(1).every((part) => {
    // Reject leading zeros: `010.0.0.1` is ambiguous across parsers.
    if (part.length > 1 && part.startsWith('0')) return false;
    const octet = Number(part);
    return Number.isInteger(octet) && octet >= 0 && octet <= 255;
  });
}

function isValidIpv6(value: string): boolean {
  const host = stripBrackets(value).toLowerCase();
  if (!host || host.length > 45 || !IPV6_CHARS_RE.test(host)) return false;
  const doubleColon = host.indexOf('::');
  if (doubleColon !== -1 && host.indexOf('::', doubleColon + 2) !== -1) return false;
  const groups = host.split(':');
  if (doubleColon === -1 && groups.length !== 8) return false;

  const filled = doubleColon !== -1 ? groups.filter((group) => group.length > 0) : groups;
  if (doubleColon !== -1 && filled.length >= 8) return false;
  return filled.every((group) => /^[0-9a-f]{1,4}$/.test(group));
}

function parsePort(rawPort: string): number | null {
  if (!/^\d{1,5}$/.test(rawPort)) return null;
  const port = Number(rawPort);
  return Number.isInteger(port) && port >= 1 && port <= 65535 ? port : null;
}

/**
 * Parse and validate a `Host` header.
 *
 * The raw value must not be comma-joined. HTTP/1.1 allows exactly one Host and
 * Node/Next already reject duplicate Host headers; a comma here is malformed.
 */
export function parseHostHeader(rawHost: string | null | undefined): HostParseResult {
  if (rawHost == null || rawHost === '') return fail('missing');
  if (rawHost.length > MAX_HOST_HEADER_LENGTH) return fail('too_long');

  const value = rawHost.trim();
  if (!value || value.length > MAX_HOST_HEADER_LENGTH) return fail('malformed');
  if (!PRINTABLE_ASCII_RE.test(value)) return fail('malformed');
  if (/[,/\\@?#%]/.test(value)) return fail('malformed');

  // Bracketed IPv6 literal, with an optional port.
  if (value.startsWith('[')) {
    const end = value.indexOf(']');
    if (end < 2) return fail('malformed');
    const address = value.slice(1, end).toLowerCase();
    if (!isValidIpv6(address)) return fail('malformed');

    const rest = value.slice(end + 1);
    let port: number | null = null;
    if (rest) {
      if (!rest.startsWith(':')) return fail('malformed');
      port = parsePort(rest.slice(1));
      if (port == null) return fail('invalid_port');
    }

    return {
      ok: true,
      host: {
        hostname: address,
        port,
        host: `[${address}]${port == null ? '' : `:${port}`}`,
        isIp: true,
        isLocalhost: address === '::1',
      },
    };
  }

  // Unbracketed IPv6 is invalid in a Host header.
  if ((value.match(/:/g) || []).length > 1) return fail('malformed');

  let hostname = value;
  let port: number | null = null;
  const colon = value.lastIndexOf(':');
  if (colon !== -1) {
    hostname = value.slice(0, colon);
    const rawPort = value.slice(colon + 1);
    if (!hostname || !rawPort) return fail('invalid_port');
    port = parsePort(rawPort);
    if (port == null) return fail('invalid_port');
  }

  // A single trailing dot is a valid absolute DNS name; multiple dots are not.
  if (hostname.endsWith('.')) hostname = hostname.slice(0, -1);
  if (!hostname || hostname.endsWith('.') || hostname.includes('..')) {
    return fail('invalid_hostname');
  }

  hostname = hostname.toLowerCase();
  if (hostname.length > MAX_HOSTNAME_LENGTH) return fail('too_long');

  if (IPV4_LIKE_RE.test(hostname)) {
    if (!isValidIpv4(hostname)) return fail('invalid_hostname');
    return {
      ok: true,
      host: {
        hostname,
        port,
        host: `${hostname}${port == null ? '' : `:${port}`}`,
        isIp: true,
        isLocalhost: hostname === '127.0.0.1',
      },
    };
  }

  const labels = hostname.split('.');
  for (const label of labels) {
    if (!label || label.length > MAX_LABEL_LENGTH || !LABEL_RE.test(label)) {
      return fail('invalid_hostname');
    }
    // Reject IDN/punycode to prevent homograph and confusable-name attacks.
    if (label.startsWith('xn--')) return fail('punycode');
  }

  return {
    ok: true,
    host: {
      hostname,
      port,
      host: `${hostname}${port == null ? '' : `:${port}`}`,
      isIp: false,
      isLocalhost: hostname === 'localhost' || hostname.endsWith('.localhost'),
    },
  };
}

/**
 * Resolve the trusted host from request headers. Only `Host` is read.
 */
export function resolveTrustedHost(headers: Pick<Headers, 'get'>): HostParseResult {
  return parseHostHeader(headers.get('host'));
}

/**
 * Normalise a configured root domain (`ROOT_DOMAIN`) for comparison.
 * This is intentionally permissive for configuration, not for request input.
 */
export function normalizeRootDomain(value: string | null | undefined): string {
  let host = (value || '').trim().toLowerCase();
  if (!host) return '';

  // Strip a port only from a hostname with at most one colon. Unbracketed IPv6
  // roots are not valid configuration, but do not corrupt them in passing.
  const colonCount = (host.match(/:/g) || []).length;
  if (colonCount === 1) host = host.replace(/:\d+$/, '');
  if (host.startsWith('[') && host.endsWith(']')) host = host.slice(1, -1);
  return host.replace(/\.$/, '');
}

/**
 * Extract one label below the configured root domain.
 *
 * This tightens the previous suffix check so `evilturfly.in` is not treated as
 * tenant `evil` for root `turfly.in`. Reserved labels are returned as-is; the
 * caller decides whether to rewrite or 404. This preserves the existing
 * reserved-subdomain behaviour.
 */
export function extractTenantSlug(hostname: string, rootDomain: string): string | null {
  const host = normalizeRootDomain(hostname);
  const root = normalizeRootDomain(rootDomain);
  if (!host || !root || host === root) return null;
  const suffix = `.${root}`;
  if (!host.endsWith(suffix)) return null;

  const label = host.slice(0, -suffix.length);
  if (!label || label.includes('.')) return null;
  return label;
}

export function isReservedSubdomain(label: string | null | undefined): boolean {
  return Boolean(label && RESERVED_SUBDOMAINS.has(label.toLowerCase()));
}

/**
 * A host that is neither the app/root domain nor a reserved subdomain may be a
 * verified custom venue domain. The database still decides whether it resolves.
 */
export function isCustomDomainCandidate(hostname: string): boolean {
  const host = normalizeRootDomain(hostname);
  if (!host) return false;
  if (host === 'localhost' || host.endsWith('.localhost')) return false;
  if (host === '::1' || host.includes(':')) return false;
  if (IPV4_LIKE_RE.test(host) || IPV4_RE.test(host)) return false;
  return host.includes('.');
}

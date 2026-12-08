/**
 * Multi-tenant Supabase SSR cookie configuration.
 *
 * In production on the primary domain and its venue subdomains (e.g.
 * `bookturfly.in` and `greenlaneturf.bookturfly.in`), sets
 * `domain: '.bookturfly.in'` so players and venue owners stay signed in across
 * subdomains.
 *
 * On localhost, Vercel preview deployments (`*.vercel.app`), and verified
 * external custom venue domains, omits `domain` so host-only cookies keep
 * working without being rejected by the browser.
 */

export interface SupabaseCookieOptions {
  path: '/';
  sameSite: 'lax';
  secure: boolean;
  httpOnly: boolean;
  domain?: string;
}

export interface CookieOptionsInput {
  hostname?: string | null;
  env?: Record<string, string | undefined>;
  /** Server/middleware cookies default to true so tokens are unreadable from document.cookie. */
  httpOnly?: boolean;
}

const IP_LITERAL = /^(?:\d{1,3}\.){3}\d{1,3}$/;
const BLOCKED_SHARED_SUFFIXES = ['localhost', 'vercel.app', 'netlify.app', 'onrender.com'];

function normalizeHost(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw
    .split(',')[0]
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/', 1)[0]
    .replace(/:\d+$/, '')
    .replace(/^\.+|\.+$/g, '');
}

function resolveConfiguredRootDomain(env: Record<string, string | undefined>): string {
  const explicit = normalizeHost(env.NEXT_PUBLIC_ROOT_DOMAIN || env.ROOT_DOMAIN);
  if (explicit) return explicit.replace(/^www\./, '');

  const appHost = normalizeHost(env.NEXT_PUBLIC_APP_URL);
  if (appHost) return appHost.replace(/^www\./, '');

  return '';
}

function isShareableRootDomain(domain: string): boolean {
  if (!domain || !domain.includes('.')) return false;
  if (IP_LITERAL.test(domain) || domain.includes(':')) return false;
  return !BLOCKED_SHARED_SUFFIXES.some(
    (blocked) => domain === blocked || domain.endsWith(`.${blocked}`)
  );
}

/**
 * Compute `@supabase/ssr` `cookieOptions` for browser, server, and middleware
 * clients.
 */
export function resolveSupabaseCookieOptions(
  input: CookieOptionsInput = {}
): SupabaseCookieOptions {
  const env = input.env ?? (process.env as Record<string, string | undefined>);
  const isProduction = env.NODE_ENV === 'production';
  const base: SupabaseCookieOptions = {
    path: '/',
    sameSite: 'lax',
    secure: isProduction,
    httpOnly: input.httpOnly ?? true,
  };

  if (!isProduction) return base;

  const host = normalizeHost(input.hostname);
  let rootDomain = resolveConfiguredRootDomain(env);

  // Fallback for production hosts when NEXT_PUBLIC_ROOT_DOMAIN isn't set.
  if (!rootDomain && (host === 'bookturfly.in' || host.endsWith('.bookturfly.in'))) {
    rootDomain = 'bookturfly.in';
  }

  if (!isShareableRootDomain(rootDomain)) return base;

  if (host) {
    const matchesRoot = host === rootDomain || host.endsWith(`.${rootDomain}`);
    if (!matchesRoot) return base;
  }

  return {
    ...base,
    domain: `.${rootDomain}`,
  };
}

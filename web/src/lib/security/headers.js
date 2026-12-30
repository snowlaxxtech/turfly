/**
 * Browser security headers shared by `next.config.mjs` and the Edge middleware.
 *
 * This file is intentionally framework-free (plain ESM) so Next's config loader
 * and the Edge middleware can both import it without pulling in app code.
 *
 * Content Security Policy is strictly ENFORCED (`Content-Security-Policy`):
 * - Dynamic / authenticated / checkout routes receive a fresh cryptographic
 *   per-request nonce (`'nonce-<value>' 'strict-dynamic'`) with ZERO
 *   `'unsafe-inline'` in `script-src`.
 * - Purely static cookie-free editorial/SEO routes (e.g. prerendered blog posts)
 *   receive an enforced policy scoped to trusted origins so SSG HTML stays fast
 *   and cacheable while private/auth/payment routes stay strictly nonce-gated.
 */

const DEFAULT_PERMISSIONS_POLICY =
  'camera=(self), microphone=(), geolocation=(self), payment=(self)';

const RAZORPAY_SCRIPT = 'https://checkout.razorpay.com';
// Exact SHA-256 of next-themes ThemeProvider initialization script
// (attribute="class", storageKey="theme", defaultTheme="light", enableSystem=false, enableColorScheme=true).
const NEXT_THEMES_INIT_HASH = "'sha256-VolhIWfTGUlijFm0GZ6JH4CyuurssqGdgLlS5+ws1bE='";
const RAZORPAY_API = 'https://api.razorpay.com';
const RAZORPAY_LUMBERJACK = 'https://lumberjack.razorpay.com';
const PHONEPE_CHECKOUT_PROD = 'https://mercury.phonepe.com';
const PHONEPE_CHECKOUT_UAT = 'https://mercury-uat.phonepe.com';
const PHONEPE_API_PROD = 'https://api.phonepe.com';
const PHONEPE_API_PREPROD = 'https://api-preprod.phonepe.com';
const PHONEPE_WILDCARD = 'https://*.phonepe.com';
const PHONEPE_IMG_WILDCARD = 'https://*.phonepe.com';
const VERCEL_SCRIPTS = 'https://va.vercel-scripts.com';
const VERCEL_VITALS = 'https://vitals.vercel-insights.com';
const GTM_ORIGIN = 'https://www.googletagmanager.com';
const GA_ORIGIN = 'https://www.google-analytics.com';
const CLARITY_ORIGIN = 'https://www.clarity.ms';
const CLARITY_SCRIPTS = 'https://scripts.clarity.ms';
const CLARITY_WILDCARD = 'https://*.clarity.ms';
const R2_PUBLIC_WILDCARD = 'https://*.r2.dev';
const R2_MEDIA_HOST = 'https://media.bookturfly.in';
const R2_STORAGE_API = 'https://*.r2.cloudflarestorage.com';
const GOOGLE_MAPS_EMBED = 'https://www.google.com';
const GOOGLE_MAPS_ALT = 'https://maps.google.com';
const OPENFREEMAP_ORIGIN = 'https://tiles.openfreemap.org';
const GOOGLE_FONTS_CSS = 'https://fonts.googleapis.com';
const GOOGLE_FONTS_STATIC = 'https://fonts.gstatic.com';
const CLARITY_BING_PIXEL = 'https://c.bing.com';
const BOOKTURFLY_PRIMARY = 'https://bookturfly.in';
const BOOKTURFLY_SUBDOMAINS = 'https://*.bookturfly.in';

const SAFE_NONCE_RE = /^[A-Za-z0-9+/_=-]{16,128}$/;

/**
 * @param {string | null | undefined} value
 * @returns {string | null}
 */
function safeNonce(value) {
  if (!value) return null;
  const trimmed = String(value).trim();
  return SAFE_NONCE_RE.test(trimmed) ? trimmed : null;
}

/**
 * @param {string | null | undefined} value
 * @returns {string | null}
 */
function safeReportUri(value) {
  if (!value) return null;
  const reportUri = String(value).trim();
  // Keep the directive unambiguous: only an absolute https URL or a local path.
  if (!/^(?:https:\/\/[^\s;]+|\/[^\s;]*)$/.test(reportUri)) return null;
  return reportUri;
}

/**
 * @param {string | null | undefined} value
 * @returns {string | null}
 */
function supabaseOrigin(value) {
  if (!value) return null;
  try {
    const url = new URL(String(value));
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return url.origin;
  } catch {
    return null;
  }
}

/**
 * @param {string} origin
 * @returns {string | null}
 */
function websocketOrigin(origin) {
  try {
    const url = new URL(origin);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    return url.origin;
  } catch {
    return null;
  }
}

/**
 * @param {Record<string, string | undefined>} [env]
 * @param {{ nonce?: string | null; allowStaticInline?: boolean }} [options]
 * @returns {string}
 */
export function buildContentSecurityPolicy(env = process.env, options = {}) {
  const isDev = env.NODE_ENV !== 'production';
  const supabase = supabaseOrigin(env.NEXT_PUBLIC_SUPABASE_URL);
  const supabaseSocket = supabase ? websocketOrigin(supabase) : null;
  const r2PublicOrigin = supabaseOrigin(env.NEXT_PUBLIC_R2_PUBLIC_URL);
  const reportUri = safeReportUri(env.CSP_REPORT_URI);
  const nonce = safeNonce(options?.nonce);
  const allowStaticInline = Boolean(options?.allowStaticInline) && !nonce;

  /** @type {string[]} */
  const connectSrc = [
    "'self'",
    BOOKTURFLY_PRIMARY,
    BOOKTURFLY_SUBDOMAINS,
    'https://*.supabase.co',
    'wss://*.supabase.co',
    R2_STORAGE_API,
    R2_PUBLIC_WILDCARD,
    R2_MEDIA_HOST,
    RAZORPAY_API,
    RAZORPAY_LUMBERJACK,
    RAZORPAY_SCRIPT,
    PHONEPE_CHECKOUT_PROD,
    PHONEPE_CHECKOUT_UAT,
    PHONEPE_API_PROD,
    PHONEPE_API_PREPROD,
    PHONEPE_WILDCARD,
    VERCEL_VITALS,
    GTM_ORIGIN,
    GA_ORIGIN,
    'https://*.google-analytics.com',
    CLARITY_ORIGIN,
    CLARITY_WILDCARD,
    CLARITY_BING_PIXEL,
    OPENFREEMAP_ORIGIN,
  ];
  if (supabase) connectSrc.push(supabase);
  if (supabaseSocket) connectSrc.push(supabaseSocket);
  if (r2PublicOrigin) connectSrc.push(r2PublicOrigin);
  if (isDev) {
    // Next's HMR socket and local dev API endpoints.
    connectSrc.push('ws:', 'wss:', 'http://localhost:*', 'http://127.0.0.1:*');
  }

  /** @type {string[]} */
  const imgSrc = [
    "'self'",
    'data:',
    'blob:',
    'https://*.supabase.co',
    R2_PUBLIC_WILDCARD,
    R2_MEDIA_HOST,
    'https://images.unsplash.com',
    'https://*.tile.openstreetmap.org',
    OPENFREEMAP_ORIGIN,
    'https://*.razorpay.com',
    'https://rzp.io',
    PHONEPE_IMG_WILDCARD,
    GTM_ORIGIN,
    GA_ORIGIN,
    CLARITY_ORIGIN,
    CLARITY_WILDCARD,
    CLARITY_BING_PIXEL,
    OPENFREEMAP_ORIGIN,
  ];
  if (r2PublicOrigin) imgSrc.push(r2PublicOrigin);

  /** @type {string[]} */
  const scriptSrc = ["'self'"];
  if (nonce) {
    scriptSrc.push(`'nonce-${nonce}'`, "'strict-dynamic'", NEXT_THEMES_INIT_HASH);
  } else if (allowStaticInline) {
    // Only for prerendered cookie-free static editorial pages.
    scriptSrc.push("'unsafe-inline'");
  }
  scriptSrc.push(
    RAZORPAY_SCRIPT,
    PHONEPE_CHECKOUT_PROD,
    PHONEPE_CHECKOUT_UAT,
    PHONEPE_WILDCARD,
    VERCEL_SCRIPTS,
    GTM_ORIGIN,
    CLARITY_ORIGIN,
    CLARITY_SCRIPTS
  );
  if (isDev) {
    scriptSrc.push("'unsafe-eval'");
  }

  /** @type {string[]} */
  const directives = [
    "default-src 'self'",
    `script-src ${scriptSrc.join(' ')}`,
    // Tailwind and venue template Google Fonts remain compatible.
    `style-src 'self' 'unsafe-inline' ${GOOGLE_FONTS_CSS}`,
    `img-src ${Array.from(new Set(imgSrc)).join(' ')}`,
    `font-src 'self' data: ${GOOGLE_FONTS_STATIC}`,
    `connect-src ${Array.from(new Set(connectSrc)).join(' ')}`,
    "media-src 'self'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    `frame-src ${RAZORPAY_API} ${RAZORPAY_SCRIPT} ${PHONEPE_CHECKOUT_PROD} ${PHONEPE_CHECKOUT_UAT} ${PHONEPE_WILDCARD} ${GOOGLE_MAPS_EMBED} ${GOOGLE_MAPS_ALT}`,
    "object-src 'none'",
    "base-uri 'self'",
    `form-action 'self' ${RAZORPAY_API} ${RAZORPAY_SCRIPT} ${PHONEPE_CHECKOUT_PROD} ${PHONEPE_CHECKOUT_UAT} ${PHONEPE_WILDCARD}`,
    "frame-ancestors 'none'",
  ];

  if (!isDev) directives.push('upgrade-insecure-requests');
  if (reportUri) directives.push(`report-uri ${reportUri}`);

  return directives.join('; ');
}

/**
 * @param {Record<string, string | undefined>} [env]
 * @param {{ nonce?: string | null; allowStaticInline?: boolean }} [options]
 * @returns {{ key: string, value: string }[]}
 */
export function buildSecurityHeaders(env = process.env, options = {}) {
  const isProduction = env.NODE_ENV === 'production';
  /** @type {{ key: string, value: string }[]} */
  const headers = [];

  if (isProduction) {
    headers.push({
      key: 'Strict-Transport-Security',
      value: 'max-age=63072000; includeSubDomains; preload',
    });
  }

  headers.push(
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: DEFAULT_PERMISSIONS_POLICY },
    // Legacy clickjacking protection; CSP frame-ancestors is the primary control.
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
    { key: 'Cross-Origin-Resource-Policy', value: 'same-site' },
    {
      key: 'Content-Security-Policy',
      value: buildContentSecurityPolicy(env, options),
    }
  );

  return headers;
}

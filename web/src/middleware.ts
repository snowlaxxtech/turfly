import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { resolveSupabaseCookieOptions } from '@/lib/supabase/cookie-options';
import {
  RESERVED_SUBDOMAINS,
  extractTenantSlug,
  isCustomDomainCandidate,
  isKnownPlatformHostname,
  isPreviewDeploymentHost,
  normalizeRootDomain,
  resolveTrustedHost,
} from '@/lib/security/host';
import { isHostSearchIndexable } from '@/lib/security/indexing';
import { REQUEST_ID_HEADER, resolveRequestId } from '@/lib/security/request-id';
import { applyNoStore, shouldApplyNoStore } from '@/lib/security/cache';
import {
  buildRequestOrigin,
  checkApiOrigin,
  isWebhookPath,
  shouldEnforceApiOrigin,
} from '@/lib/security/origin';
import { buildSecurityHeaders } from '@/lib/security/headers.js';

const SECURITY_ENV = {
  NODE_ENV: process.env.NODE_ENV,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_R2_PUBLIC_URL: process.env.NEXT_PUBLIC_R2_PUBLIC_URL,
  CSP_REPORT_URI: process.env.CSP_REPORT_URI,
};

function generateCspNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Purely static cookie-free editorial & comparison routes prerendered at build
 * time (no user session or auth cookies). All interactive, auth, checkout,
 * owner, account, venue, and API routes receive per-request CSP nonces with
 * zero `'unsafe-inline'` in `script-src`.
 */
function isStaticEditorialPath(pathname: string, isVenueOrigin: boolean): boolean {
  if (!isVenueOrigin && pathname === '/') return true;
  return (
    pathname === '/for-owners' ||
    pathname === '/for-players' ||
    pathname === '/how-it-works' ||
    pathname === '/venues' ||
    pathname === '/privacy' ||
    pathname === '/terms' ||
    pathname === '/refund' ||
    pathname === '/cookies' ||
    pathname === '/grievance' ||
    pathname === '/blog' ||
    pathname.startsWith('/blog/') ||
    pathname.startsWith('/vs/') ||
    pathname === '/playo-pricing' ||
    pathname === '/hudle-pricing' ||
    pathname === '/district-play-pricing' ||
    pathname === '/compare/commission-vs-flat-fee' ||
    pathname === '/box-cricket-booking-software' ||
    pathname === '/turf-booking-software' ||
    pathname.startsWith('/turf-booking-software/') ||
    pathname === '/about' ||
    pathname === '/faq' ||
    pathname === '/contact' ||
    pathname === '/tools' ||
    pathname.startsWith('/tools/')
  );
}

function applySecurityHeaders(
  response: NextResponse,
  options: { nonce?: string | null; allowStaticInline?: boolean }
): NextResponse {
  const headers = buildSecurityHeaders(SECURITY_ENV, options);
  for (const header of headers) {
    response.headers.set(header.key, header.value);
  }
  return response;
}

function finalize(
  response: NextResponse,
  requestId: string,
  noStore: boolean,
  noindex = false,
  cspOptions: { nonce?: string | null; allowStaticInline?: boolean } = {}
): NextResponse {
  applySecurityHeaders(response, cspOptions);
  response.headers.set(REQUEST_ID_HEADER, requestId);
  if (noStore) {
    applyNoStore(response.headers);
  } else if (cspOptions.allowStaticInline) {
    response.headers.set('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  }
  if (noindex) response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return response;
}

function requestProtocol(req: NextRequest): 'http' | 'https' {
  const forwarded = (req.headers.get('x-forwarded-proto') || '')
    .split(',')[0]
    ?.trim()
    .toLowerCase();
  // Never downgrade an HTTPS request based on a client-supplied header.
  if (forwarded === 'https') return 'https';
  if (req.nextUrl.protocol === 'http:') return 'http';
  return 'https';
}

function configuredAppOrigin(): string | null {
  try {
    return new URL(process.env.NEXT_PUBLIC_APP_URL || '').origin;
  } catch {
    return null;
  }
}

function configuredAppHostname(): string {
  try {
    return new URL(process.env.NEXT_PUBLIC_APP_URL || '').hostname.toLowerCase();
  } catch {
    return '';
  }
}

function getRootDomain(hostname: string): string {
  const configured = process.env.ROOT_DOMAIN || process.env.NEXT_PUBLIC_ROOT_DOMAIN;
  if (configured) return normalizeRootDomain(configured);
  const appHost = configuredAppHostname().replace(/^www\./, '');
  if (appHost && appHost !== 'localhost' && !appHost.endsWith('.localhost')) {
    return normalizeRootDomain(appHost);
  }
  // Dev fallback: the request host is the root, so no subdomain is inferred.
  return hostname;
}

async function resolveCustomDomainSlug(hostname: string): Promise<string | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  try {
    const res = await fetch(`${url}/rest/v1/rpc/resolve_venue_domain`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ p_host: hostname.toLowerCase() }),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const slug = await res.json();
    return typeof slug === 'string' && slug.length > 0 ? slug : null;
  } catch {
    return null;
  }
}

function hostErrorResponse(requestId: string, isApi: boolean): NextResponse {
  const response = isApi
    ? NextResponse.json(
        { data: null, error: { code: 'invalid_host' }, request_id: requestId },
        { status: 400 }
      )
    : new NextResponse('Bad Request', {
        status: 400,
        headers: { 'content-type': 'text/plain; charset=utf-8' },
      });
  // Never reflect the rejected value; it may contain control characters or PII.
  return finalize(response, requestId, true, true);
}

function csrfErrorResponse(requestId: string): NextResponse {
  const response = NextResponse.json(
    { data: null, error: { code: 'csrf_origin_mismatch' }, request_id: requestId },
    { status: 403, headers: { Vary: 'Origin' } }
  );
  return finalize(response, requestId, true, true);
}

export async function middleware(req: NextRequest) {
  const requestId = resolveRequestId(req.headers);

  // Bind tenant routing to a validated Host header only. X-Forwarded-Host is
  // intentionally ignored so a caller cannot rewrite the tenant or origin.
  const hostResult = resolveTrustedHost(req.headers);
  if (!hostResult.ok) {
    return hostErrorResponse(requestId, req.nextUrl.pathname.startsWith('/api/'));
  }

  const trustedHost = hostResult.host;
  const hostname = trustedHost.hostname;
  const pathname = req.nextUrl.pathname;
  const root = getRootDomain(hostname);
  const tenantSlug = extractTenantSlug(hostname, root);
  const appHostname = configuredAppHostname();
  const isVenueOrigin =
    Boolean(tenantSlug && !RESERVED_SUBDOMAINS.has(tenantSlug)) ||
    (hostname !== appHostname && hostname !== root && isCustomDomainCandidate(hostname));
  const staticEditorial = isStaticEditorialPath(pathname, isVenueOrigin);
  const cspNonce = staticEditorial ? null : generateCspNonce();
  const cspOptions = staticEditorial ? { allowStaticInline: true } : { nonce: cspNonce };
  const cspHeaderValue = buildSecurityHeaders(SECURITY_ENV, cspOptions).find(
    (h) => h.key === 'Content-Security-Policy'
  )?.value;
  const forceNoindex =
    !isHostSearchIndexable(hostname) ||
    pathname === '/offline' ||
    pathname.startsWith('/offline/');
  const protocol = requestProtocol(req);
  const requestOrigin = buildRequestOrigin(protocol, trustedHost.host);
  const noStore = shouldApplyNoStore(pathname);

  const buildRequestHeaders = (extra?: (headers: Headers) => void): Headers => {
    // Clone at call time: after the Supabase refresh, the rotated Cookie header
    // must travel to the route alongside the request ID and CSP nonce.
    const headers = new Headers(req.headers);
    headers.set(REQUEST_ID_HEADER, requestId);
    if (cspNonce) headers.set('x-nonce', cspNonce);
    if (cspHeaderValue) headers.set('content-security-policy', cspHeaderValue);
    extra?.(headers);
    return headers;
  };

  // Cookie-authenticated mutations below /api must be same-origin. Webhooks are
  // exempt because their route verifies a provider signature over the raw body.
  if (shouldEnforceApiOrigin(req.method, pathname)) {
    const guard = checkApiOrigin({
      method: req.method,
      pathname,
      origin: req.headers.get('origin'),
      referer: req.headers.get('referer'),
      secFetchSite: req.headers.get('sec-fetch-site'),
      authorization: req.headers.get('authorization'),
      hasCookies: Boolean(req.headers.get('cookie')),
      allowedOrigins: [requestOrigin, configuredAppOrigin()],
    });
    if (!guard.ok) return csrfErrorResponse(requestId);
  }

  // Webhooks authenticate with a provider signature, not a session. Do not run
  // Supabase auth or tenant rewrites, but still attach the correlation ID and
  // hardening headers. The route remains responsible for the signature check.
  if (isWebhookPath(pathname)) {
    const response = NextResponse.next({ request: { headers: buildRequestHeaders() } });
    return finalize(response, requestId, true, forceNoindex, cspOptions);
  }

  const privateAppPrefixes = [
    '/owner', '/account', '/login', '/signup', '/platform-admin', '/staff', '/tenant-admin', '/admin',
  ];
  if (
    isVenueOrigin &&
    privateAppPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
  ) {
    const appOrigin = configuredAppOrigin();
    if (appOrigin) {
      // Keep owner/admin sessions off tenant-controlled origins. The app origin
      // owns the authenticated console; venue hosts only serve public pages.
      const target = pathname.startsWith('/admin') ? '/owner/dashboard' : pathname;
      const redirectUrl = new URL(`${target}${req.nextUrl.search}`, appOrigin);
      return finalize(NextResponse.redirect(redirectUrl), requestId, true, forceNoindex, cspOptions);
    }
  }

  // Cookie jar used by the Supabase session refresh. The actual response is
  // built later so refreshed cookies and the request ID header travel together.
  const res = NextResponse.next();
  const refreshedCookies: {
    name: string;
    value: string;
    options?: Record<string, unknown>;
  }[] = [];
  let urlToRedirect: URL | null = null;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  const isAccount = pathname.startsWith('/account');
  const isAdmin = pathname.startsWith('/admin') || pathname.startsWith('/platform-admin');
  const isOwnerAuthPage =
    pathname === '/owner/login' ||
    pathname === '/owner/register' ||
    pathname === '/owner/signup' ||
    pathname === '/owner/forgot-password' ||
    pathname === '/owner/reset-password' ||
    pathname === '/owner/verify-email' ||
    pathname === '/owner/verify-mobile' ||
    pathname.startsWith('/owner/auth/');
  const isOwnerProtected = pathname.startsWith('/owner/') && !isOwnerAuthPage;
  const requiresAuth = isAccount || isAdmin || isOwnerProtected;
  const hasSupabaseAuthCookie = req.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith('sb-'));
  const isApiRoute = pathname.startsWith('/api/');
  const isRouterPrefetch =
    req.headers.get('next-router-prefetch') === '1' ||
    req.headers.get('purpose') === 'prefetch';

  // Never run auth checks or redirect anonymous/bot requests on public routes
  // such as `/`, `/privacy`, `/terms`, `/blog`, or public venue pages. Also skip
  // redundant middleware auth roundtrips on API routes (each route validates its
  // own auth/tokens) and non-protected router prefetches.
  if (
    supabaseUrl &&
    supabaseKey &&
    (requiresAuth || (hasSupabaseAuthCookie && !isApiRoute && !isRouterPrefetch))
  ) {
    if (!hasSupabaseAuthCookie) {
      const loginPath = isAccount ? '/login' : '/owner/login';
      const returnTarget = `${pathname}${req.nextUrl.search}`;
      // Build from the validated host, not req.url/X-Forwarded-Host, to prevent
      // an attacker-controlled redirect target.
      urlToRedirect = new URL(
        `${loginPath}?next=${encodeURIComponent(returnTarget)}`,
        requestOrigin || req.url
      );
    } else {
      const cookieOpts = resolveSupabaseCookieOptions({ hostname });
      const supabase = createServerClient(supabaseUrl, supabaseKey, {
        cookieOptions: cookieOpts,
        cookies: {
          getAll() {
            return req.cookies.getAll();
          },
          setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
            for (const { name, value, options } of cookiesToSet) {
              const hardenedOptions = {
                ...options,
                httpOnly: true,
                secure: cookieOpts.secure,
                sameSite: cookieOpts.sameSite,
                path: cookieOpts.path,
                ...(cookieOpts.domain ? { domain: cookieOpts.domain } : {}),
              };
              req.cookies.set(name, value);
              res.cookies.set(name, value, hardenedOptions as any);
              refreshedCookies.push({ name, value, options: hardenedOptions });
            }
          },
        },
      });
      // Replaces the previous getUser/getSession split; getUser validates the JWT server-side.
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        if (requiresAuth) {
          const loginPath = isAccount ? '/login' : '/owner/login';
          const returnTarget = `${pathname}${req.nextUrl.search}`;
          urlToRedirect = new URL(
            `${loginPath}?next=${encodeURIComponent(returnTarget)}`,
            requestOrigin || req.url
          );
        }
      } else if (
        (pathname.startsWith('/platform-admin') || pathname.startsWith('/admin')) &&
        !pathname.startsWith('/platform-admin/security')
      ) {
        // MFA is a server-side gate, not only a client-side visual gate.
        const { data: assurance, error: assuranceError } =
          await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (assuranceError || assurance?.currentLevel !== 'aal2') {
          urlToRedirect = new URL(
            `/platform-admin/security?required=1&next=${encodeURIComponent(pathname)}`,
            requestOrigin || req.url
          );
        }
      }
    }
  }

  const attachSessionCookies = (response: NextResponse) => {
    // Replay with the original options (secure/httpOnly/path/maxAge). Copying
    // only name/value would silently downgrade Supabase session cookies.
    for (const cookie of refreshedCookies) {
      response.cookies.set(cookie.name, cookie.value, cookie.options as any);
    }
    return response;
  };

  const internalUrl = (targetPathname: string): URL => {
    const base = requestOrigin || req.url;
    return new URL(`${targetPathname}${req.nextUrl.search}`, base);
  };

  const isVenueManifestPath =
    pathname.startsWith('/t/') && pathname.endsWith('/manifest.webmanifest');

  const rewrite = (
    targetPathname: string,
    extra?: (headers: Headers) => void
  ): NextResponse => {
    const response = NextResponse.rewrite(internalUrl(targetPathname), {
      request: { headers: buildRequestHeaders(extra) },
    });
    return finalize(attachSessionCookies(response), requestId, noStore, forceNoindex, cspOptions);
  };

  const passThrough = (): NextResponse => {
    const response = NextResponse.next({
      request: {
        headers: buildRequestHeaders((headers) => {
          if (pathname.startsWith('/t/')) {
            const directSlug = pathname.slice(3).split('/')[0];
            if (directSlug) headers.set('x-turfly-venue-slug', directSlug);
          }
        }),
      },
    });
    return finalize(attachSessionCookies(response), requestId, noStore, forceNoindex, cspOptions);
  };

  // Venue-scoped admin on tenant hosts maps onto the existing owner workspace.
  if (
    tenantSlug &&
    !RESERVED_SUBDOMAINS.has(tenantSlug) &&
    pathname.startsWith('/admin')
  ) {
    return rewrite(
      `/tenant-admin${pathname.slice('/admin'.length)}`,
      (headers) => headers.set('x-turfly-venue-slug', tenantSlug)
    );
  }

  // Custom domains (verified only) resolve to the same venue template.
  if (!tenantSlug && isCustomDomainCandidate(hostname)) {
    const appHostname = configuredAppHostname();
    const isPlatformHost = isKnownPlatformHostname(hostname, {
      appHostname,
      rootDomain: root,
    });
    if (!isPlatformHost && !isPreviewDeploymentHost(hostname)) {
      const customSlug = await resolveCustomDomainSlug(hostname);
      if (customSlug) {
        if (pathname.startsWith('/admin')) {
          return rewrite(
            `/tenant-admin${pathname.slice('/admin'.length)}`,
            (headers) => headers.set('x-turfly-venue-slug', customSlug)
          );
        }
        const publicPrefixes = [
          '/_vercel',
          '/fonts',
          '/icons',
          '/brand',
          '/images',
          '/demo',
          '/owner',
          '/account',
          '/login',
          '/signup',
          '/api',
          '/auth',
          '/staff',
          '/platform-admin',
          '/booking',
          '/checkout',
          '/tenant-admin',
          '/b',
          '/pass',
          '/demo-website',
        ];
        const isStaticAsset =
          /\.(?:woff2?|ttf|otf|js|mjs|css|json|txt|xml|map|webmanifest|png|jpe?g|svg|webp|avif|gif|ico|mp4)$/i.test(pathname);
        const isSeoPath =
          ['/sitemap.xml', '/robots.txt', '/llms.txt', '/llms-full.txt', '/d6363a94bae541099002922bbb7af704.txt', '/manifest.webmanifest', '/manifest.json', '/sw.js', '/gtm-init.js'].includes(pathname) ||
          pathname.startsWith('/sitemaps/');
        const isPublicAppPath =
          isStaticAsset ||
          isSeoPath ||
          isVenueManifestPath ||
          publicPrefixes.some(
            (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
          );
        if (!isPublicAppPath) {
          return rewrite(
            `/t/${customSlug}${pathname === '/' ? '' : pathname}`,
            (headers) => headers.set('x-turfly-venue-slug', customSlug)
          );
        }
      } else {
        // Unknown hosts must not fall through to the main site. Vercel preview
        // hosts and localhost are handled above and stay usable.
        return finalize(
          new NextResponse('Not Found', {
            status: 404,
            headers: { 'content-type': 'text/plain; charset=utf-8' },
          }),
          requestId,
          true,
          true
        );
      }
    }
  }

  // Tenant resolution: shortest-path route both production subdomains and /t/[slug]
  if (tenantSlug && !RESERVED_SUBDOMAINS.has(tenantSlug)) {
    const appPrefixes = [
      '/_vercel',
      '/fonts',
      '/icons',
      '/brand',
      '/images',
      '/demo',
      '/owner',
      '/account',
      '/login',
      '/signup',
      '/api',
      '/auth',
      '/staff',
      '/platform-admin',
      '/booking',
      '/checkout',
      '/tenant-admin',
      '/b',
      '/pass',
      '/demo-website',
    ];
    const isStaticAsset =
      /\.(?:woff2?|ttf|otf|js|mjs|css|json|txt|xml|map|webmanifest|png|jpe?g|svg|webp|avif|gif|ico|mp4)$/i.test(pathname);
    const isSeoPath =
      ['/sitemap.xml', '/robots.txt', '/llms.txt', '/llms-full.txt', '/d6363a94bae541099002922bbb7af704.txt', '/manifest.webmanifest', '/manifest.json', '/sw.js', '/gtm-init.js'].includes(pathname) ||
      pathname.startsWith('/sitemaps/');
    const isAppPath =
      isStaticAsset ||
      isSeoPath ||
      isVenueManifestPath ||
      appPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
    if (!isAppPath) {
      return rewrite(
        `/t/${tenantSlug}${pathname === '/' ? '' : pathname}`,
        (headers) => headers.set('x-turfly-venue-slug', tenantSlug)
      );
    }
  } else if (tenantSlug && RESERVED_SUBDOMAINS.has(tenantSlug)) {
    // Reserved slug, show 404 page. Preserve the existing root-only behaviour.
    if (pathname === '/') {
      return finalize(new NextResponse(null, { status: 404 }), requestId, true, true);
    }
  }

  if (urlToRedirect) {
    return finalize(attachSessionCookies(NextResponse.redirect(urlToRedirect)), requestId, true, forceNoindex, cspOptions);
  }

  return passThrough();
}

export const config = {
  // Webhook routes now pass through only to receive the request ID/security
  // headers; the webhook itself still verifies the provider signature.
  matcher: ['/((?!_next|_vercel|favicon.ico|assets|fonts/|icons/|brand/|images/|demo/|gtm-init\\.js|sw\\.js|google[a-z0-9]+\\.html|d6363a94bae541099002922bbb7af704\\.txt|.*\\.(?:png|jpg|jpeg|svg|webp|avif|gif|ico|woff2?|ttf|otf|css|js|map)).*)'],
};

import { headers } from 'next/headers';
import { resolveAppUrl } from '@/lib/app-url';
import { RESERVED_SLUGS } from '@/lib/slug';
import { normalizeRootDomain, resolveTrustedHost } from '@/lib/security/host';

export interface RequestHostContext {
  hostname: string;
  rootDomain: string;
  appHostname: string;
  appUrl: string;
  origin: string;
  baseUrl: string;
  isMainHost: boolean;
  isLocalhost: boolean;
  tenantSlug: string | null;
  isCustomDomain: boolean;
}

function normalizeHostname(value: string | null | undefined): string {
  return (value || '').split(',')[0].trim().toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '');
}

function parseAppUrl(): URL {
  try {
    return new URL(resolveAppUrl());
  } catch {
    return new URL('http://localhost:3000');
  }
}

export function tenantSlugForHost(hostname: string, rootDomain: string): string | null {
  const host = normalizeHostname(hostname);
  const root = normalizeHostname(rootDomain);
  if (!host || !root || host === root) return null;
  if (root === 'localhost') {
    if (!host.endsWith('.localhost')) return null;
    const label = host.slice(0, -'.localhost'.length);
    return label && !label.includes('.') && !RESERVED_SLUGS.has(label) ? label : null;
  }
  if (!host.endsWith(`.${root}`)) return null;
  const label = host.slice(0, -(root.length + 1));
  if (!label || label.includes('.')) return null;
  return RESERVED_SLUGS.has(label) ? null : label;
}

export async function getRequestHostContext(): Promise<RequestHostContext> {
  const h = await headers();
  const app = parseAppUrl();
  const appHostname = app.hostname.toLowerCase();
  const rootDomain = normalizeRootDomain(
    process.env.ROOT_DOMAIN ||
      process.env.NEXT_PUBLIC_ROOT_DOMAIN ||
      appHostname.replace(/^www\./, '')
  );
  const trusted = resolveTrustedHost(h);
  const hostname = trusted.ok ? trusted.host.hostname : appHostname;
  const forwardedProto = (h.get('x-forwarded-proto') || '').split(',')[0].trim();
  const protocol = forwardedProto === 'http' || forwardedProto === 'https'
    ? forwardedProto
    : app.protocol.replace(':', '');
  const isLocalhost = hostname === 'localhost' || hostname.endsWith('.localhost');
  const origin = `${protocol}://${hostname}`;
  const appOrigin = app.origin;
  const isMainHost =
    hostname === appHostname ||
    hostname === `www.${appHostname}` ||
    hostname === rootDomain ||
    hostname === `www.${rootDomain}` ||
    (isLocalhost && hostname === 'localhost');

  let tenantSlug = tenantSlugForHost(hostname, rootDomain);
  let isCustomDomain = false;

  // A host that is neither the app/root domain nor a reserved subdomain may be
  // a verified custom venue domain. This is a server-only lookup.
  if (!isMainHost && !tenantSlug && !isLocalhost && hostname.includes('.')) {
    try {
      const { supabaseServerReadClient } = await import('@/lib/supabase/clients');
      const supabase = await supabaseServerReadClient();
      const { data } = await supabase.rpc('resolve_venue_domain', { p_host: hostname });
      if (typeof data === 'string' && data.length > 0) {
        tenantSlug = data;
        isCustomDomain = true;
      }
    } catch {
      tenantSlug = null;
    }
  }

  return {
    hostname,
    rootDomain,
    appHostname,
    appUrl: appOrigin,
    origin,
    baseUrl: isMainHost ? appOrigin : origin,
    isMainHost,
    isLocalhost,
    tenantSlug,
    isCustomDomain,
  };
}

export function canonicalVenueBase(context: RequestHostContext, slug: string): string {
  return context.isMainHost ? `${context.appUrl}/t/${slug}` : context.baseUrl;
}

/**
 * URL safety helpers shared by server actions, public rendering and image
 * fetchers. These are deliberately allow-list based: owner-supplied links are
 * an untrusted input surface.
 */

const MAX_URL_LENGTH = 2048;
const SAFE_PROTOCOLS = new Set(['https:']);

const GOOGLE_MAPS_HOSTS = [
  'google.com',
  'www.google.com',
  'maps.google.com',
  'maps.google.co.in',
  'www.google.co.in',
  'google.co.in',
  'maps.app.goo.gl',
  'goo.gl',
  'g.page',
  'share.google',
];

const SOCIAL_HOSTS = [
  'instagram.com',
  'www.instagram.com',
  'facebook.com',
  'www.facebook.com',
  'm.facebook.com',
  'youtube.com',
  'www.youtube.com',
  'youtu.be',
  'x.com',
  'www.x.com',
  'twitter.com',
  'www.twitter.com',
  'linkedin.com',
  'www.linkedin.com',
];

const IMAGE_HOSTS = [
  'images.unsplash.com',
  'res.cloudinary.com',
  'lh3.googleusercontent.com',
  'images.pexels.com',
  'cdn.pixabay.com',
  'r2.dev',
  'media.bookturfly.in',
];

const GOOGLE_MAPS_EMBED_HOSTS = [
  'www.google.com',
  'google.com',
  'maps.google.com',
  'maps.google.co.in',
  'www.google.co.in',
];

function hostnameMatches(hostname: string, allowed: string): boolean {
  return hostname === allowed || hostname.endsWith(`.${allowed}`);
}

function isPrivateIpv4(hostname: string): boolean {
  const parts = hostname.split('.').map((part) => Number(part));
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return false;
  const [a, b] = parts;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    a >= 224
  );
}

function isPrivateIpv6(hostname: string): boolean {
  const h = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!h.includes(':')) return false;
  return (
    h === '::1' ||
    h === '::' ||
    h.startsWith('fc') ||
    h.startsWith('fd') ||
    h.startsWith('fe8') ||
    h.startsWith('fe9') ||
    h.startsWith('fea') ||
    h.startsWith('feb') ||
    h.startsWith('::ffff:')
  );
}

function isBlockedHostname(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (!h || h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) {
    return true;
  }
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) return isPrivateIpv4(h);
  return isPrivateIpv6(h);
}

function parseSafeUrl(raw: string | null | undefined, allowedHosts?: string[]): URL | null {
  const value = (raw || '').trim();
  if (!value || value.length > MAX_URL_LENGTH) return null;
  if (/[\u0000-\u001F\u007F\\]/.test(value)) return null;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }

  if (!SAFE_PROTOCOLS.has(url.protocol)) return null;
  if (url.username || url.password) return null;
  if (url.port && url.port !== '443') return null;
  if (!url.hostname || isBlockedHostname(url.hostname)) return null;
  if (allowedHosts && !allowedHosts.some((allowed) => hostnameMatches(url.hostname.toLowerCase(), allowed))) {
    return null;
  }
  return url;
}

export function safeExternalUrl(raw: string | null | undefined): string | null {
  return parseSafeUrl(raw)?.toString() || null;
}

export function safeGoogleMapsUrl(raw: string | null | undefined): string | null {
  return parseSafeUrl(raw, GOOGLE_MAPS_HOSTS)?.toString() || null;
}

/**
 * Accepts either a raw Google Maps Embed HTTPS URL or a pasted Google Maps
 * `<iframe src="https://www.google.com/maps/embed?...">` snippet. Strips all
 * HTML and strictly validates Google Maps embed hosts and paths.
 */
export function safeGoogleMapsEmbedUrl(raw: string | null | undefined): string | null {
  const input = (raw || '').trim();
  if (!input) return null;
  let candidate = input;
  const iframeSrcMatch = /<iframe\b[^>]*\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)')/i.exec(input);
  if (iframeSrcMatch) {
    candidate = (iframeSrcMatch[1] || iframeSrcMatch[2] || '').trim();
  }
  const url = parseSafeUrl(candidate, GOOGLE_MAPS_EMBED_HOSTS);
  if (!url) return null;
  const path = url.pathname.toLowerCase();
  const isEmbedPath = path.startsWith('/maps/embed');
  const isLegacyEmbed = path.startsWith('/maps') && url.searchParams.get('output') === 'embed';
  if (!isEmbedPath && !isLegacyEmbed) return null;
  return url.toString();
}

/**
 * Builds a zero-API-cost Google Maps iframe embed URL from an explicit embed
 * URL, coordinates, or venue address/locality query.
 */
export function buildFreeGoogleMapsEmbedUrl(input: {
  embedUrl?: string | null;
  lat?: number | null;
  lng?: number | null;
  query?: string | null;
}): string | null {
  const explicit = safeGoogleMapsEmbedUrl(input.embedUrl);
  if (explicit) return explicit;
  if (
    typeof input.lat === 'number' &&
    typeof input.lng === 'number' &&
    Number.isFinite(input.lat) &&
    Number.isFinite(input.lng) &&
    !(input.lat === 0 && input.lng === 0) &&
    input.lat >= -90 &&
    input.lat <= 90 &&
    input.lng >= -180 &&
    input.lng <= 180
  ) {
    return `https://maps.google.com/maps?q=${input.lat},${input.lng}&z=16&output=embed`;
  }
  const cleanQuery = (input.query || '').replace(/\s+/g, ' ').trim();
  if (cleanQuery.length >= 3) {
    return `https://maps.google.com/maps?q=${encodeURIComponent(cleanQuery)}&z=15&output=embed`;
  }
  return null;
}

export function safeSocialUrl(raw: string | null | undefined): string | null {
  return parseSafeUrl(raw, SOCIAL_HOSTS)?.toString() || null;
}

function configuredR2PublicHost(): string | null {
  const raw = process.env.NEXT_PUBLIC_R2_PUBLIC_URL;
  if (!raw) return null;
  try {
    return new URL(raw).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function isSafePublicImageUrl(raw: string | null | undefined): boolean {
  const value = (raw || '').trim();
  if (!value) return false;
  const url = parseSafeUrl(value);
  if (!url) return false;
  const host = url.hostname.toLowerCase();
  const r2Host = configuredR2PublicHost();
  return (
    host.endsWith('.supabase.co') ||
    (Boolean(r2Host) && hostnameMatches(host, r2Host!)) ||
    IMAGE_HOSTS.some((allowed) => hostnameMatches(host, allowed))
  );
}

/**
 * Returns only a same-origin path. Backslashes and double-slash variants are
 * rejected because browsers may treat them as protocol-relative navigation.
 */
export function safeRedirectPath(raw: string | null | undefined, fallback = '/'): string {
  const value = (raw || '').trim();
  if (!value || value.length > MAX_URL_LENGTH) return fallback;
  if (/[\u0000-\u001F\u007F\\]/.test(value)) return fallback;

  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return fallback;
  }
  if (decoded.includes('\\') || decoded.startsWith('//')) return fallback;

  const base = 'https://turfly.invalid';
  let url: URL;
  try {
    url = new URL(value, base);
    if (new URL(decoded, base).origin !== base) return fallback;
  } catch {
    return fallback;
  }
  if (url.origin !== base || !url.pathname.startsWith('/')) return fallback;
  return `${url.pathname}${url.search}${url.hash}` || fallback;
}

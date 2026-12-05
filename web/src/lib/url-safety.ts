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

export function safeSocialUrl(raw: string | null | undefined): string | null {
  return parseSafeUrl(raw, SOCIAL_HOSTS)?.toString() || null;
}

export function isSafePublicImageUrl(raw: string | null | undefined): boolean {
  const value = (raw || '').trim();
  if (!value) return false;
  const url = parseSafeUrl(value);
  if (!url) return false;
  return (
    url.hostname.toLowerCase().endsWith('.supabase.co') ||
    IMAGE_HOSTS.some((host) => hostnameMatches(url.hostname.toLowerCase(), host))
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

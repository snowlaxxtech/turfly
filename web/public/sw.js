/*
 * Turfly service worker.
 *
 * Policy:
 * - Precache only the public offline shell, manifest and icons.
 * - Navigation: network-first, fall back to /offline. Navigation HTML is never stored.
 * - Same-origin static assets (/_next/static, /icons, /fonts, asset extensions): cache-first.
 * - Never handle POST, cross-origin, API, auth, dashboard, booking or payment traffic.
 * - Versioned cache; stale Turfly caches are removed on activate.
 */
const CACHE_VERSION = 'v3';
const CACHE_NAME = `turfly-pwa-${CACHE_VERSION}`;
const OFFLINE_URL = '/offline';
const NAVIGATION_TIMEOUT_MS = 8000;

const PRECACHE_URLS = [
  OFFLINE_URL,
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/icons/apple-touch-icon.png',
  '/icons/favicon-32.png',
  '/favicon.ico',
  '/brand/turfly-lockup.svg',
  '/brand/turfly-mark.svg',
  '/icons/favicon-48.png',
];

const STATIC_PREFIXES = ['/_next/static/', '/icons/', '/fonts/'];
const STATIC_EXTENSIONS = /\.(?:css|js|mjs|png|svg|jpe?g|webp|avif|gif|ico|woff2?|ttf|otf|webmanifest)$/i;

const PRIVATE_PREFIXES = [
  '/api/',
  '/auth/',
  '/account/',
  '/admin/',
  '/owner/',
  '/platform-admin/',
  '/staff/',
  '/booking/',
  '/login',
  '/signup',
];

function isPrivatePath(pathname) {
  return PRIVATE_PREFIXES.some(
    (prefix) => pathname === prefix.replace(/\/$/, '') || pathname.startsWith(prefix),
  );
}

function isRscRequest(request) {
  const url = new URL(request.url);
  return (
    url.searchParams.has('_rsc') ||
    request.headers.get('RSC') === '1' ||
    request.headers.get('Next-Router-Prefetch') === '1' ||
    request.headers.has('Next-Router-State-Tree')
  );
}

function isCacheableStaticAsset(url) {
  if (url.origin !== self.location.origin) return false;
  if (isPrivatePath(url.pathname)) return false;
  if (STATIC_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return true;
  return STATIC_EXTENSIONS.test(url.pathname);
}

async function precacheOfflineShell() {
  const cache = await caches.open(CACHE_NAME);

  await Promise.allSettled(
    PRECACHE_URLS.map(async (url) => {
      const response = await fetch(new Request(url, { cache: 'reload', credentials: 'same-origin' }));
      if (response.ok) await cache.put(url, response);
    }),
  );

  const offline = await cache.match(OFFLINE_URL);
  if (!offline) return;

  const html = await offline.clone().text();
  const discovered = new Set();
  for (const match of html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)) {
    discovered.add(match[1]);
  }
  for (const match of html.matchAll(/(?:src|href)="(\/icons\/[^"]+)"/g)) {
    discovered.add(match[1]);
  }

  const cacheAsset = async (url) => {
    if (await cache.match(url)) return;
    const response = await fetch(new Request(url, { cache: 'reload', credentials: 'same-origin' }));
    if (response.ok) await cache.put(url, response);
  };

  await Promise.allSettled([...discovered].map(cacheAsset));

  const stylesheetUrls = [...discovered].filter((url) => url.endsWith('.css'));
  await Promise.allSettled(
    stylesheetUrls.map(async (url) => {
      const cached = await cache.match(url);
      if (!cached) return;
      const css = await cached.clone().text();
      const mediaUrls = new Set();
      for (const match of css.matchAll(/\/_next\/static\/media\/[^"'\s)]+/g)) {
        mediaUrls.add(match[0]);
      }
      await Promise.allSettled([...mediaUrls].map(cacheAsset));
    }),
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      try {
        await precacheOfflineShell();
      } catch (error) {
        console.warn('[turfly] Offline shell precache failed.', error);
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith('turfly-pwa-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

async function offlineFallback() {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(OFFLINE_URL);
  if (cached) return cached;

  return new Response(
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Offline - Turfly</title></head><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#F6F8F3;color:#0B241A;font-family:system-ui,sans-serif;text-align:center;padding:24px"><main><h1 style="font-size:20px">You are offline</h1><p style="color:#52635b;font-size:14px;line-height:1.5">Turfly needs a connection for live availability, prices, bookings and payments.</p><p><a href="/" style="color:#047857;font-weight:700">Try again</a></p></main></body></html>',
    {
      status: 503,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    },
  );
}

async function networkFirstNavigation(request) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), NAVIGATION_TIMEOUT_MS);
  try {
    return await fetch(request, { signal: controller.signal });
  } catch {
    return offlineFallback();
  } finally {
    clearTimeout(timeout);
  }
}

async function cacheFirstStaticAsset(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response.ok && response.type === 'basic' && !response.headers.has('set-cookie')) {
    const cacheControl = response.headers.get('cache-control') || '';
    if (!cacheControl.includes('no-store')) {
      try {
        await cache.put(request, response.clone());
      } catch {
        /* Ignore storage failures (quota, opaque variants); the network response still wins. */
      }
    }
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  if (isRscRequest(request)) return;

  if (request.mode === 'navigate') {
    /* Private HTML is never cached, but an honest public fallback is still useful offline. */
    event.respondWith(networkFirstNavigation(request));
    return;
  }

  if (isPrivatePath(url.pathname)) return;

  if (isCacheableStaticAsset(url) && !request.headers.has('range')) {
    event.respondWith(cacheFirstStaticAsset(request));
  }
});

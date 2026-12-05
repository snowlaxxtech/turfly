/**
 * Cache policy helpers.
 *
 * Authenticated dashboards and APIs must never be stored by browsers, CDNs or
 * shared proxies. Public marketplace/availability routes are deliberately left
 * alone so their existing caching behaviour is preserved.
 */

const PRIVATE_PREFIXES = [
  // Role dashboards and auth/session surfaces.
  '/owner',
  '/account',
  '/admin',
  '/platform-admin',
  '/tenant-admin',
  '/staff',
  '/auth',
  // Authenticated or personal API responses.
  '/api/owner',
  '/api/v1/owner',
  '/api/v1/customer',
  '/api/admin',
  '/api/platform-admin',
  '/api/staff',
  '/api/auth',
  // Guest booking responses contain booking/contact data; never cache them.
  '/api/bookings',
  '/api/v1/bookings',
  '/api/v1/booking-holds',
  // Webhook responses are operational and should not be cached.
  '/api/webhooks',
  '/api/v1/webhooks',
] as const;

export const NO_STORE_VALUE = 'no-store, max-age=0';

export function shouldApplyNoStore(pathname: string): boolean {
  return PRIVATE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function applyNoStore(headers: Headers): void {
  headers.set('Cache-Control', NO_STORE_VALUE);
  // Legacy HTTP/1.0 caches.
  headers.set('Pragma', 'no-cache');
  headers.set('Expires', '0');
}

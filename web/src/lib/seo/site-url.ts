/**
 * Canonical origin for SEO surfaces (robots, sitemap, feed). Follows the
 * layout.tsx convention so every generated URL shares one base, and never
 * hardcodes a host at module scope.
 */
export function siteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

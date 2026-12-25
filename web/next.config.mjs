import { withSentryConfig } from '@sentry/nextjs/config';
import { buildSecurityHeaders } from './src/lib/security/headers.js';

/**
 * Browser hardening headers. The CSP is report-only until the App Router has a
 * nonce pipeline; HSTS is production-only so local HTTP development keeps
 * working. Keep this shared with middleware via `src/lib/security/headers.js`.
 */
const securityHeaders = buildSecurityHeaders(process.env);

const hasSentryDsn = Boolean(process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN);
const canUploadSourceMaps = Boolean(
  hasSentryDsn &&
  process.env.SENTRY_AUTH_TOKEN &&
  process.env.SENTRY_ORG &&
  process.env.SENTRY_PROJECT
);

/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: process.env.NEXT_DIST_DIR || '.next',
  outputFileTracingRoot: process.cwd(),
  poweredByHeader: false,
  productionBrowserSourceMaps: canUploadSourceMaps,
  htmlLimitedBots: /.*/,
  images: {
    // Cache optimized venue photos for 31 days at the CDN/edge to minimize Supabase Storage egress.
    minimumCacheTTL: 2678400,
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      { protocol: 'https', hostname: '**.supabase.co' },
      { protocol: 'https', hostname: '**.r2.dev' },
      { protocol: 'https', hostname: 'media.bookturfly.in' },
      { protocol: 'https', hostname: 'images.unsplash.com' },
    ],
  },
  transpilePackages: [],
  async redirects() {
    return [
      { source: '/blogs', destination: '/blog', permanent: true },
      { source: '/blogs/:slug', destination: '/blog/:slug', permanent: true },
      { source: '/cities', destination: '/turf-booking-software', permanent: true },
      { source: '/turfs', destination: '/venues', permanent: true },
      { source: '/turf-software', destination: '/turf-booking-software', permanent: true },
      { source: '/pricing', destination: '/for-owners', permanent: true },
      { source: '/vs-playo', destination: '/vs/playo', permanent: true },
      { source: '/vs-hudle', destination: '/vs/hudle', permanent: true },
      { source: '/vs-district-play', destination: '/vs/district-play', permanent: true },
      { source: '/vs-turftown', destination: '/vs/turftown', permanent: true },
      { source: '/vs-turf-captain', destination: '/vs/turf-captain', permanent: true },
      { source: '/vs-playzo', destination: '/vs/playzo', permanent: true },
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: '/venues/:path*',
          has: [{ type: 'host', value: 'media.bookturfly.in' }],
          destination: '/api/media/venues/:path*',
        },
      ],
    };
  },
  async headers() {
    const publicEditorialCache = [
      {
        key: 'Cache-Control',
        value: 'public, s-maxage=3600, stale-while-revalidate=86400',
      },
    ];
    return [
      {
        // All routes, including static assets and webhook endpoints that the
        // middleware matcher intentionally skips.
        source: '/:path*',
        headers: securityHeaders,
      },
      {
        // Purely public, non-authenticated editorial & comparison routes stay
        // edge-cacheable so search crawlers and readers receive fast 200 HTML.
        source: '/blog/:slug',
        headers: publicEditorialCache,
      },
      {
        source: '/vs/:competitor',
        headers: publicEditorialCache,
      },
      {
        source: '/playo-pricing',
        headers: publicEditorialCache,
      },
      {
        source: '/hudle-pricing',
        headers: publicEditorialCache,
      },
      {
        source: '/district-play-pricing',
        headers: publicEditorialCache,
      },
      {
        source: '/compare/commission-vs-flat-fee',
        headers: publicEditorialCache,
      },
      {
        source: '/turf-booking-software',
        headers: publicEditorialCache,
      },
      {
        source: '/turf-booking-software/:city',
        headers: publicEditorialCache,
      },
      {
        source: '/box-cricket-booking-software',
        headers: publicEditorialCache,
      },
    ];
  },
};

/**
 * Build-time Sentry integration is opt-in: without a DSN the config is left
 * untouched so local and unconfigured deployments keep working. Source-map
 * upload additionally requires an auth token, org and project; without them the
 * plugin only injects debug IDs and never performs a network request.
 */
const sentryBuildOptions = {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: true,
  telemetry: false,
  widenClientFileUpload: false,
  sourcemaps: {
    disable: !canUploadSourceMaps,
    deleteSourcemapsAfterUpload: canUploadSourceMaps,
  },
  errorHandler: (error) => {
    // Source-map upload is best-effort and must never fail the build.
    console.warn(`[sentry] ${error.message}`);
  },
  webpack: {
    autoInstrumentServerFunctions: true,
    autoInstrumentMiddleware: true,
    autoInstrumentAppDirectory: true,
  },
};

export default hasSentryDsn
  ? withSentryConfig(nextConfig, sentryBuildOptions)
  : nextConfig;

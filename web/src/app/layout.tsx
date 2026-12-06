import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { VercelAnalytics } from '@/components/analytics/VercelAnalytics';
import { MicrosoftClarity } from '@/components/analytics/MicrosoftClarity';
import './globals.css';
import { Providers } from '@/components/providers';
import { DeferredBrowserChrome } from '@/components/shell/DeferredBrowserChrome';
import { ConsentProvider } from '@/components/consent/ConsentProvider';
import { CookieConsentBanner } from '@/components/consent/CookieConsentBanner';
import { WebVitalsReporter } from '@/components/analytics/WebVitalsReporter';
import { AttributionCapture } from '@/components/analytics/AttributionCapture';
import { DESIGN_SYSTEM_VERSION, isDesignSystemEnabled } from '@/lib/design/config';
import { designFontVariables } from '@/lib/design/fonts';
import {
  buildItemListJsonLd,
  buildOrganizationJsonLd,
  buildSoftwareApplicationJsonLd,
  buildWebsiteJsonLd,
  SITE_DESCRIPTION,
} from '@/lib/seo';
import { resolveAppUrl } from '@/lib/app-url';
import { getRequestHostContext } from '@/lib/host';
import { isHostSearchIndexable } from '@/lib/security/indexing';

const appUrl = resolveAppUrl();
const designSystem = isDesignSystemEnabled() ? DESIGN_SYSTEM_VERSION : undefined;

function metadataBaseUrl(baseUrl?: string): URL {
  try {
    return new URL(baseUrl || appUrl);
  } catch {
    return new URL(appUrl);
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const ctx = await getRequestHostContext();
  const indexingEnabled = isHostSearchIndexable(ctx.hostname);

  return {
    metadataBase: metadataBaseUrl(ctx.baseUrl),
    title: {
      default: 'BookTurfly - Your turf booking website',
      template: '%s | BookTurfly',
    },
    description: SITE_DESCRIPTION,
    applicationName: 'BookTurfly',
    manifest: '/manifest.webmanifest',
    alternates: { types: { 'application/xml': '/sitemap.xml', 'application/rss+xml': '/feed.xml' } },
    appleWebApp: {
      capable: true,
      title: 'BookTurfly',
      statusBarStyle: 'default',
    },
    icons: {
      icon: [
        { url: '/favicon.ico', sizes: 'any' },
        { url: '/icons/favicon-32.png', sizes: '32x32', type: 'image/png' },
        { url: '/icons/favicon-48.png', sizes: '48x48', type: 'image/png' },
        { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
        { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      ],
      apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
      shortcut: '/favicon.ico',
    },
    openGraph: {
      type: 'website',
      locale: 'en_IN',
      url: '/',
      siteName: 'BookTurfly',
      title: 'BookTurfly - Your turf booking website',
      description: 'A branded booking website, live calendar, 10-minute UPI slot holds, and owner-controlled payments for Indian turf owners.',
      images: [
        {
          url: '/opengraph-image',
          width: 1200,
          height: 630,
          type: 'image/png',
          alt: 'BookTurfly: 0% commission direct turf booking website for Indian sports venues',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'BookTurfly - Your turf booking website',
      description: '0% booking commission. Branded turf website, live calendar, and direct UPI settlement in 48 hours.',
      images: ['/opengraph-image'],
    },
    robots: indexingEnabled
      ? {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            'max-image-preview': 'large',
            'max-snippet': -1,
            'max-video-preview': -1,
          },
        }
      : { index: false, follow: false, nocache: true },
    verification: {
      google: 'u3J1BdpHOoE_kh1TTQz16ncj3Exxoc6Oa_hMpEOVal8',
    },
    category: 'sports',
    formatDetection: { telephone: false, address: false, email: false },
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F8FAFC' },
    { media: '(prefers-color-scheme: dark)', color: '#0A101B' },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-design-system={designSystem}
      className={designSystem ? designFontVariables : undefined}
      suppressHydrationWarning
    >
      <head>
        <Script id="gtm-init" strategy="afterInteractive">
          {`window.dataLayer = window.dataLayer || []; window.dataLayer.push({'gtm.start': new Date().getTime(), event: 'gtm.js'}); function gtag(){window.dataLayer.push(arguments);} window.gtag = gtag; gtag('js', new Date());`}
        </Script>
        <Script
          id="gtm-loader"
          src="https://www.googletagmanager.com/gtm.js?id=GTM-5XNKLHMG"
          strategy="afterInteractive"
        />
        <link rel="alternate" type="text/markdown" href="/llms.txt" title="LLM-readable index" />
        <link rel="alternate" type="text/markdown" href="/llms-full.txt" title="LLM-readable full index" />
        <link rel="preload" href="/fonts/hanken-grotesk-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/tinos-latin-400-italic.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body className="min-h-screen font-sans">
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-5XNKLHMG"
            height="0"
            width="0"
            style={{ display: 'none', visibility: 'hidden' }}
            title="Google Tag Manager"
          />
        </noscript>
        <Providers>
          <ConsentProvider>
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: JSON.stringify(buildOrganizationJsonLd(appUrl)).replace(/</g, '\\u003c') }}
            />
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: JSON.stringify(buildWebsiteJsonLd(appUrl)).replace(/</g, '\\u003c') }}
            />
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: JSON.stringify(buildItemListJsonLd(appUrl)).replace(/</g, '\\u003c') }}
            />
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: JSON.stringify(buildSoftwareApplicationJsonLd(appUrl)).replace(/</g, '\\u003c') }}
            />
            {children}
            <DeferredBrowserChrome />
            <AttributionCapture />
            <WebVitalsReporter />
            <CookieConsentBanner />
            <VercelAnalytics />
            <MicrosoftClarity />
          </ConsentProvider>
        </Providers>
      </body>
    </html>
  );
}

import type { Metadata } from 'next';
import { CompetitorPricingView } from '@/components/marketing/CompetitorPricingView';
import { SITE_NAME } from '@/lib/seo';
import { COMPETITOR_PROFILES } from '@/lib/seo/competitors';

export const revalidate = 3600;

const profile = COMPETITOR_PROFILES['district-play'];

export const metadata: Metadata = {
  title: profile.pricingTitle,
  description: profile.pricingDescription,
  keywords: [...profile.pricingKeywords],
  alternates: { canonical: profile.pricingPath },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  openGraph: {
    type: 'website',
    url: profile.pricingPath,
    title: `${profile.pricingTitle} | ${SITE_NAME}`,
    description: profile.pricingDescription,
    images: [
      {
        url: '/opengraph-image',
        width: 1200,
        height: 630,
        alt: 'District Play pricing for Indian turf owners vs BookTurfly flat-fee software',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${profile.pricingTitle} | ${SITE_NAME}`,
    description: profile.pricingDescription,
    images: ['/opengraph-image'],
  },
};

export default function DistrictPlayPricingPage() {
  return <CompetitorPricingView profile={profile} />;
}

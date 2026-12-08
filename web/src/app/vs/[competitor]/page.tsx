import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CompetitorComparisonView } from '@/components/marketing/CompetitorComparisonView';
import { SITE_NAME } from '@/lib/seo';
import { COMPETITOR_SLUGS, getCompetitorProfile } from '@/lib/seo/competitors';

export const dynamicParams = false;
export const revalidate = 3600;

export function generateStaticParams() {
  return COMPETITOR_SLUGS.map((competitor) => ({ competitor }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ competitor: string }>;
}): Promise<Metadata> {
  const { competitor } = await params;
  const profile = getCompetitorProfile(competitor);
  if (!profile) {
    return {
      title: 'Comparison not found',
      robots: { index: false, follow: false },
    };
  }

  return {
    title: profile.vsTitle,
    description: profile.vsDescription,
    keywords: [...profile.vsKeywords],
    alternates: { canonical: profile.vsPath },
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
      url: profile.vsPath,
      title: `${profile.vsTitle} | ${SITE_NAME}`,
      description: profile.vsDescription,
      images: [
        {
          url: '/opengraph-image',
          width: 1200,
          height: 630,
          alt: `BookTurfly vs ${profile.name} for Indian turf owners`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${profile.vsTitle} | ${SITE_NAME}`,
      description: profile.vsDescription,
      images: ['/opengraph-image'],
    },
  };
}

export default async function CompetitorComparisonPage({
  params,
}: {
  params: Promise<{ competitor: string }>;
}) {
  const { competitor } = await params;
  const profile = getCompetitorProfile(competitor);
  if (!profile) notFound();

  return <CompetitorComparisonView profile={profile} />;
}

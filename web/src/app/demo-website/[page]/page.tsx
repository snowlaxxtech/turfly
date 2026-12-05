import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DemoWebsiteStudio } from '@/components/demo-website/DemoWebsiteStudio';
import {
  DEMO_SUBPAGE_IDS,
  DEMO_SUBPAGE_META,
  isDemoSubPageId,
} from '@/components/demo-website/demo-presets';

export function generateStaticParams() {
  return DEMO_SUBPAGE_IDS.map((page) => ({ page }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ page: string }>;
}): Promise<Metadata> {
  const { page } = await params;
  if (!isDemoSubPageId(page) || page === 'home') {
    return {
      title: 'Page not found | BookTurfly Demo',
      robots: { index: false, follow: false },
    };
  }
  const meta = DEMO_SUBPAGE_META[page];
  return {
    title: `${meta.label} - Interactive Venue Website Demo | BookTurfly`,
    description: meta.description,
    robots: { index: false, follow: false },
  };
}

export default async function DemoWebsiteSubPage({
  params,
}: {
  params: Promise<{ page: string }>;
}) {
  const { page } = await params;
  if (!isDemoSubPageId(page) || page === 'home') {
    notFound();
  }
  return <DemoWebsiteStudio initialPage={page} />;
}

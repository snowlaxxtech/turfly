import type { Metadata } from 'next';
import { DemoWebsiteStudio } from '@/components/demo-website/DemoWebsiteStudio';
import { isVenueArchetypeId } from '@/lib/venue-templates/archetypes';

export const metadata: Metadata = {
  title: 'Interactive 8-Template Venue Demo | BookTurfly',
  description:
    'Customize a sample turf website with your venue name, switch between all 8 structural venue templates and accent colors, test mobile/desktop views, and preview bookings.',
  robots: { index: false, follow: false },
};

export default async function DemoWebsitePage({
  searchParams,
}: {
  searchParams: Promise<{ archetype?: string; template?: string }>;
}) {
  const params = await searchParams;
  const candidate = params.archetype || params.template || null;
  const initialArchetype = isVenueArchetypeId(candidate) ? candidate : undefined;
  return <DemoWebsiteStudio initialArchetype={initialArchetype} />;
}

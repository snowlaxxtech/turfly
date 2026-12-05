import { redirect } from 'next/navigation';

export default async function VenueIndex({ params }: { params: Promise<{ venueId: string }> }) {
  const { venueId } = await params;
  redirect(`/owner/venues/${venueId}/calendar`);
}

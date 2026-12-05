import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import PhotoManager from '@/components/owner/PhotoManager';

export const dynamic = 'force-dynamic';

export default async function PhotosPage({ params }: { params: Promise<{ venueId: string }> }) {
  const { venueId } = await params;
  await requireVenueAccess(venueId, `/owner/venues/${venueId}/photos`);
  const supabase = await supabaseServerReadClient();
  const { data: venue } = await supabase.from('venues').select('cover_image, gallery_images, slug').eq('id', venueId).maybeSingle();
  if (!venue) return <p className="text-sm text-muted-foreground">Venue not found.</p>;

  return <PhotoManager venueId={venueId} venue={venue as any} />;
}

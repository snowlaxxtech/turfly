import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import OwnerCalendar from '@/components/owner/OwnerCalendar';

export const dynamic = 'force-dynamic';

export default async function VenueCalendarPage({ params }: { params: Promise<{ venueId: string }> }) {
  const { venueId } = await params;
  await requireVenueAccess(venueId, `/owner/venues/${venueId}/calendar`);
  const supabase = await supabaseServerReadClient();

  const [courtsRes, hoursRes] = await Promise.all([
    supabase.from('courts').select('*').eq('venue_id', venueId).eq('is_active', true).order('name'),
    supabase.from('operating_hours').select('*').eq('venue_id', venueId),
  ]);

  return (
    <OwnerCalendar
      venueId={venueId}
      courts={(courtsRes.data as any[]) || []}
      hours={(hoursRes.data as any[]) || []}
    />
  );
}

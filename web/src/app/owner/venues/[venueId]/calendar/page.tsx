import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import OwnerCalendar from '@/components/owner/OwnerCalendar';

export const dynamic = 'force-dynamic';

export default async function VenueCalendarPage({ params }: { params: Promise<{ venueId: string }> }) {
  const { venueId } = await params;
  await requireVenueAccess(venueId, `/owner/venues/${venueId}/calendar`);
  const supabase = await supabaseServerReadClient();

  const windowStartIso = new Date(Date.now() - 14 * 86_400_000).toISOString();
  const [courtsRes, hoursRes, bookingsRes] = await Promise.all([
    supabase.from('courts').select('*').eq('venue_id', venueId).eq('is_active', true).order('name'),
    supabase.from('operating_hours').select('*').eq('venue_id', venueId),
    supabase
      .from('bookings')
      .select('id, court_id, starts_at, ends_at, status, booking_source, public_code, customer_name')
      .eq('venue_id', venueId)
      .gte('starts_at', windowStartIso)
      .in('status', ['confirmed', 'checked_in', 'completed', 'pending_payment', 'held'])
      .order('starts_at', { ascending: true })
      .limit(400),
  ]);

  return (
    <OwnerCalendar
      venueId={venueId}
      courts={(courtsRes.data as any[]) || []}
      hours={(hoursRes.data as any[]) || []}
      initialBookings={(bookingsRes.data as any[]) || []}
    />
  );
}

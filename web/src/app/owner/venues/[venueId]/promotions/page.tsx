import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import PromotionManager from '@/components/owner/PromotionManager';

export const metadata = { title: 'Promotions' };
export const dynamic = 'force-dynamic';

export default async function VenuePromotionsPage({ params }: { params: Promise<{ venueId: string }> }) {
  const { venueId } = await params;
  await requireVenueAccess(venueId, `/owner/venues/${venueId}/promotions`);
  const supabase = await supabaseServerReadClient();
  const [courtsRes, promosRes, venueRes] = await Promise.all([
    supabase.from('courts').select('id, name').eq('venue_id', venueId).eq('is_active', true).order('name'),
    supabase.from('promotions').select('*').eq('venue_id', venueId).order('created_at', { ascending: false }),
    supabase.from('venues').select('starting_price_paise').eq('id', venueId).maybeSingle(),
  ]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">Promotions</h2>
        <p className="mt-1 text-xs text-muted-foreground">Promotional slots are server-authoritative. Booked or blocked slots cannot be discounted.</p>
      </div>
      <PromotionManager
        venueId={venueId}
        courts={(courtsRes.data as any[]) || []}
        promotions={(promosRes.data as any[]) || []}
        basePricePaise={Number((venueRes.data as any)?.starting_price_paise || 80000)}
      />
    </div>
  );
}

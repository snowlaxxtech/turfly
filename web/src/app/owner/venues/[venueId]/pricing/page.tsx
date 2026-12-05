import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import PriceRuleManager from '@/components/owner/PriceRuleManager';

export const dynamic = 'force-dynamic';

export default async function PricingPage({ params }: { params: Promise<{ venueId: string }> }) {
  const { venueId } = await params;
  await requireVenueAccess(venueId, `/owner/venues/${venueId}/pricing`);
  const supabase = await supabaseServerReadClient();
  const [rules, courts, venue] = await Promise.all([
    supabase.from('price_rules').select('*').eq('venue_id', venueId).order('priority', { ascending: false }),
    supabase.from('courts').select('id, name').eq('venue_id', venueId),
    supabase.from('venues').select('starting_price_paise').eq('id', venueId).maybeSingle(),
  ]);

  return (
    <PriceRuleManager
      venueId={venueId}
      basePricePaise={(venue.data as any)?.starting_price_paise ?? 0}
      rules={(rules.data as any[]) || []}
      courts={(courts.data as any[]) || []}
    />
  );
}

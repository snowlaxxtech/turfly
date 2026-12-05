import Link from 'next/link';
import { requireUser } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { VenueCard } from '@/components/venue/VenueCard';
import { Heart } from 'lucide-react';

export const metadata = { title: 'Saved venues' };
export const dynamic = 'force-dynamic';

export default async function SavedVenuesPage() {
  const user = await requireUser('/account/saved');
  const supabase = await supabaseServerReadClient();
  const { data: favorites } = await supabase.from('venue_favorites').select('venue_id').eq('user_id', user.id);
  const ids = ((favorites as any[]) || []).map((f) => f.venue_id);
  const { data: venues } = ids.length ? await supabase.from('public_venues').select('*').in('id', ids) : { data: [] as any[] };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">Saved venues</h1>
        <p className="mt-1 text-xs text-muted-foreground">Venues you saved. Hidden venues (unpublished/lapsed plan) disappear from this list automatically.</p>
      </div>
      {((venues as any[]) || []).length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {((venues as any[]) || []).map((v) => <VenueCard key={v.id} venue={v} />)}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-border py-14 text-center">
          <Heart className="mx-auto size-5 text-muted-foreground/50" />
          <p className="mt-2 text-xs font-semibold text-muted-foreground">No saved venues yet.</p>
          <p className="mx-auto mt-1 max-w-sm text-[11px] text-muted-foreground">
            Venue links come from the venue itself. Save one when you open its booking page.
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <Link href="/for-players" className="inline-flex h-9 items-center rounded-xl border border-border px-4 text-xs font-bold hover:text-primary">How venue links work</Link>
            <Link href="/booking/lookup" className="inline-flex h-9 items-center rounded-xl border border-border px-4 text-xs font-bold hover:text-primary">Find my booking</Link>
          </div>
        </div>
      )}
    </div>
  );
}

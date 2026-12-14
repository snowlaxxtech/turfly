import Link from 'next/link';
import { Plus } from 'lucide-react';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import AdminVenueRow from '@/components/admin/AdminVenueRow';

export const metadata = { title: 'Platform venues' };
export const dynamic = 'force-dynamic';

export default async function AdminVenuesPage() {
  const supabase = await supabaseServerReadClient();
  const [venues, subs] = await Promise.all([
    supabase.from('venues').select('id, name, slug, status, city, locality, created_at').order('created_at', { ascending: false }).limit(100),
    supabase.from('subscriptions').select('venue_id, plan, status, monthly_price_paise'),
  ]);
  const subsByVenue: Record<string, any> = {};
  ((subs.data as any[]) || []).forEach((s) => { subsByVenue[s.venue_id] = s; });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">Approval, suspension, pre-built turf demos, and billing state.</p>
        <div className="flex items-center gap-3">
          <span className="text-[10px] font-black uppercase tracking-[0.14em] text-muted-foreground">{venues.data?.length ?? 0} total</span>
          <Link
            href="/platform-admin/venues/prebuilt"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary px-3.5 text-xs font-bold text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="size-3.5" aria-hidden /> Pre-Build Turf
          </Link>
        </div>
      </div>
      <div className="space-y-2.5">
        {((venues.data as any[]) || []).map((v) => <AdminVenueRow key={v.id} venue={v} subscription={subsByVenue[v.id]} />)}
        {venues.data?.length === 0 && <p className="rounded-2xl border border-dashed border-border py-14 text-center text-xs text-muted-foreground">No venues yet.</p>}
      </div>
    </div>
  );
}

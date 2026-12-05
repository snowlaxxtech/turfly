import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { PartnerForm } from '@/components/owner/OwnerExtras';
import { Badge } from '@/components/ui/badge';
import { formatPaiseToRupees } from '@/lib/booking/pricing';

export const metadata = { title: 'Partners' };
export const dynamic = 'force-dynamic';

export default async function VenuePartnersPage({ params }: { params: Promise<{ venueId: string }> }) {
  const { venueId } = await params;
  await requireVenueAccess(venueId, `/owner/venues/${venueId}/partners`);
  const supabase = await supabaseServerReadClient();

  const [{ data: partners }, { data: allocations }] = await Promise.all([
    supabase.from('partners').select('id, name, email, phone, share_bps, is_active, created_at').eq('venue_id', venueId).order('created_at'),
    supabase.from('partner_allocations').select('partner_id, amount_paise, status'),
  ]);

  const allocByPartner: Record<string, { total: number; settled: number; count: number }> = {};
  ((allocations as any[]) || []).forEach((a) => {
    if (a.status === 'void') return;
    const row = (allocByPartner[a.partner_id] ||= { total: 0, settled: 0, count: 0 });
    row.total += Number(a.amount_paise);
    row.count += 1;
    if (a.status === 'settled_manually') row.settled += Number(a.amount_paise);
  });

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">Partners</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Shares are <strong>calculated allocations</strong> from confirmed bookings. BookTurfly does not move money or claim a bank transfer here; settle manually outside the app.
        </p>
      </div>
      <PartnerForm venueId={venueId} />
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="hidden grid-cols-[1.3fr_repeat(3,0.7fr)] gap-2 border-b border-border px-4 py-2 text-[9px] font-black uppercase tracking-[0.14em] text-muted-foreground sm:grid">
          <span>Partner</span><span>Share</span><span>Bookings</span><span>Allocated</span>
        </div>
        <ul className="divide-y divide-border">
          {((partners as any[]) || []).map((p) => {
            const agg = allocByPartner[p.id] || { total: 0, settled: 0, count: 0 };
            return (
              <li key={p.id} className="grid gap-1 px-4 py-3 text-xs sm:grid-cols-[1.3fr_repeat(3,0.7fr)] sm:items-center sm:gap-2">
                <span>
                  <span className="block font-bold text-foreground">{p.name}</span>
                  <span className="block text-[10px] text-muted-foreground">{p.email || p.phone || 'No contact'}</span>
                </span>
                <span className="font-bold text-foreground">{(p.share_bps / 100).toFixed(1)}%</span>
                <span className="text-muted-foreground">{agg.count}</span>
                <span className="tabular-nums font-bold text-foreground">{formatPaiseToRupees(agg.total)}</span>
              </li>
            );
          })}
          {partners?.length === 0 && <li className="px-4 py-10 text-center text-xs text-muted-foreground">No partners configured.</li>}
        </ul>
      </div>
      <p className="flex items-center gap-2 text-[10px] text-muted-foreground">
        <Badge variant="secondary">Accounting note</Badge>
        Allocations become void automatically when a booking is cancelled/expired. Marking a manual settlement is not enabled to prevent accidental real-payment claims.
      </p>
    </div>
  );
}

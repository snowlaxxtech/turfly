import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { CouponForm, CouponRow } from '@/components/owner/OwnerExtras';

export const metadata = { title: 'Coupons' };
export const dynamic = 'force-dynamic';

export default async function VenueCouponsPage({ params }: { params: Promise<{ venueId: string }> }) {
  const { venueId } = await params;
  await requireVenueAccess(venueId, `/owner/venues/${venueId}/coupons`);
  const supabase = await supabaseServerReadClient();
  const { data: coupons } = await supabase
    .from('coupons')
    .select('id, code, label, discount_percent, max_discount_paise, max_redemptions, redemption_count, starts_at, ends_at, is_active')
    .eq('venue_id', venueId)
    .order('created_at', { ascending: false });

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">Coupons</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Discounts are validated and applied inside the booking transaction; the client never sets the amount.
        </p>
      </div>
      <CouponForm venueId={venueId} />
      <div className="space-y-2">
        {((coupons as any[]) || []).map((c) => <CouponRow key={c.id} coupon={c} venueId={venueId} />)}
        {coupons?.length === 0 && <p className="rounded-2xl border border-dashed border-border py-10 text-center text-xs text-muted-foreground">No coupons yet.</p>}
      </div>
    </div>
  );
}

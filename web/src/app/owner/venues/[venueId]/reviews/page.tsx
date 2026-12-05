import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { ReviewReplyForm } from '@/components/owner/OwnerForms';
import { Badge } from '@/components/ui/badge';

export const metadata = { title: 'Reviews' };
export const dynamic = 'force-dynamic';

export default async function VenueReviewsPage({ params }: { params: Promise<{ venueId: string }> }) {
  const { venueId } = await params;
  await requireVenueAccess(venueId, `/owner/venues/${venueId}/reviews`);
  const supabase = await supabaseServerReadClient();
  const { data: reviews } = await supabase
    .from('reviews')
    .select('id, customer_name, rating, comment, verified_booking, owner_reply, created_at, is_public')
    .eq('venue_id', venueId)
    .order('created_at', { ascending: false })
    .limit(100);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">Reviews</h2>
        <p className="mt-1 text-xs text-muted-foreground">Only completed-booking reviews enter this list. Replies are public.</p>
      </div>
      <div className="space-y-3">
        {((reviews as any[]) || []).map((r) => (
          <div key={r.id} className="rounded-2xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-foreground">{r.customer_name}</p>
                <p className="text-[10px] text-muted-foreground">{new Date(r.created_at).toLocaleString('en-IN')}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-black text-lime-500">{'★'.repeat(r.rating)}</span>
                <Badge variant={r.is_public ? 'default' : 'secondary'}>{r.is_public ? 'public' : 'hidden'}</Badge>
              </div>
            </div>
            {r.comment && <p className="mt-2 text-xs text-muted-foreground">{r.comment}</p>}
            <ReviewReplyForm reviewId={r.id} venueId={venueId} existing={r.owner_reply} />
          </div>
        ))}
        {reviews?.length === 0 && <p className="rounded-2xl border border-dashed border-border py-10 text-center text-xs text-muted-foreground">No reviews yet.</p>}
      </div>
    </div>
  );
}

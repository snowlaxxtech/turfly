import { requireUser } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { ReviewForm } from '@/components/account/AccountForms';

export const metadata = { title: 'My reviews' };
export const dynamic = 'force-dynamic';

export default async function MyReviewsPage() {
  const user = await requireUser('/account/reviews');
  const supabase = await supabaseServerReadClient();

  const [{ data: reviews }, { data: completed }] = await Promise.all([
    supabase.from('reviews').select('id, booking_id, rating, comment, created_at, owner_reply, venues(name, slug)').eq('customer_id', user.id).order('created_at', { ascending: false }),
    supabase.from('bookings').select('id, public_code, starts_at, venues(name)').eq('user_id', user.id).eq('status', 'completed').order('starts_at', { ascending: false }).limit(20),
  ]);

  const reviewedBookingIds = new Set(((reviews as any[]) || []).filter((r) => r.booking_id).map((r) => r.booking_id));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">My reviews</h1>
        <p className="mt-1 text-xs text-muted-foreground">Verified reviews only. One review per completed booking.</p>
      </div>

      <section>
        <h2 className="mb-2 font-display text-sm font-bold text-foreground">Published</h2>
        <div className="space-y-2.5">
          {((reviews as any[]) || []).map((r) => (
            <div key={r.id} className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-foreground">{r.venues?.name}</p>
                <span className="text-[11px] font-black text-lime-500">{'*'.repeat(r.rating)}</span>
              </div>
              <p className="mt-1 text-[10px] text-muted-foreground">{new Date(r.created_at).toLocaleDateString('en-IN')}</p>
              {r.comment && <p className="mt-2 text-xs text-muted-foreground">{r.comment}</p>}
              {r.owner_reply && <p className="mt-2 rounded-lg bg-muted px-2.5 py-1.5 text-[11px] text-muted-foreground">Owner: {r.owner_reply}</p>}
            </div>
          ))}
          {reviews?.length === 0 && <p className="rounded-2xl border border-dashed border-border py-8 text-center text-xs text-muted-foreground">No reviews yet.</p>}
        </div>
      </section>

      <section>
        <h2 className="mb-2 font-display text-sm font-bold text-foreground">Awaiting your review</h2>
        <div className="space-y-2.5">
          {((completed as any[]) || []).filter((b) => !reviewedBookingIds.has(b.id)).map((b) => (
            <div key={b.id} className="rounded-2xl border border-border bg-card p-4">
              <p className="text-xs font-bold text-foreground">{b.venues?.name} - <span className="font-mono text-primary">{b.public_code}</span></p>
              <ReviewForm bookingId={b.id} />
            </div>
          ))}
          {((completed as any[]) || []).filter((b) => !reviewedBookingIds.has(b.id)).length === 0 && (
            <p className="rounded-2xl border border-dashed border-border py-8 text-center text-xs text-muted-foreground">
              Nothing waiting. Completed matches that you have not reviewed will appear here.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

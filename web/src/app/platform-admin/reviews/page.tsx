import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { StatusBadge } from '@/components/shell/StatusBadge';
import { ReviewModerationForm } from '@/components/admin/AdminForms';

export const metadata = { title: 'Reviews' };
export const dynamic = 'force-dynamic';

export default async function AdminReviewsPage() {
  const supabase = await supabaseServerReadClient();
  const { data } = await supabase
    .from('reviews')
    .select('id, rating, comment, customer_name, verified_booking, is_public, created_at, owner_reply, venues(name, slug)')
    .order('created_at', { ascending: false })
    .limit(100);

  return (
    <div className="space-y-5">
      <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">Only completed-booking reviews can be submitted. Hide abusive content; ratings recompute automatically.</p>
      <div className="space-y-2.5">
        {((data as any[]) || []).map((r) => (
          <div key={r.id} className="rounded-2xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-foreground">{r.venues?.name || 'Venue'} · {r.customer_name}</p>
                <p className="text-[10px] text-muted-foreground">{new Date(r.created_at).toLocaleString('en-IN')} · {r.verified_booking ? 'verified booking' : 'unverified'}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-black text-lime-500">{'★'.repeat(r.rating)}</span>
                <StatusBadge status={r.is_public ? 'public' : 'hidden'} />
                <ReviewModerationForm reviewId={r.id} isPublic={r.is_public} />
              </div>
            </div>
            {r.comment && <p className="mt-2 text-xs text-muted-foreground">{r.comment}</p>}
            {r.owner_reply && <p className="mt-2 rounded-lg bg-muted px-2.5 py-1.5 text-[11px] text-muted-foreground">Owner: {r.owner_reply}</p>}
          </div>
        ))}
        {data?.length === 0 && <p className="rounded-2xl border border-dashed border-border py-10 text-center text-xs text-muted-foreground">No reviews yet.</p>}
      </div>
    </div>
  );
}

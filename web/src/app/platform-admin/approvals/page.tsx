import { supabaseServerReadClient } from '@/lib/supabase/clients';
import AdminVenueRow from '@/components/admin/AdminVenueRow';
import { ButtonLink } from '@/components/ui/Button';
import { RefreshCw } from 'lucide-react';

export const metadata = { title: 'Approval queue' };
export const dynamic = 'force-dynamic';

export default async function AdminApprovalsPage() {
  const supabase = await supabaseServerReadClient();
  const [{ data: venues, error }, { data: subscriptions }] = await Promise.all([
    supabase
      .from('venues')
      .select('id, name, slug, status, city, locality, created_at, review_notes')
      .eq('status', 'pending_review')
      .order('created_at'),
    supabase.from('subscriptions').select('venue_id, plan, status'),
  ]);
  const subByVenue = Object.fromEntries(
    ((subscriptions as { venue_id: string; plan: string; status: string }[] | null) || []).map((s) => [s.venue_id, s])
  );

  return (
    <div className="space-y-5">
      <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">
        Approval makes a venue eligible; it only becomes public with an active subscription and within its court limit.
      </p>
      {error ? (
        <div role="alert" className="rounded-lg border border-destructive/25 bg-destructive/[0.06] px-5 py-8 text-center">
          <h2 className="font-display text-base font-semibold text-foreground">Approval queue could not load</h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
            The queue is hidden rather than shown as empty. Check the connection and try again.
          </p>
          <div className="mt-4">
            <ButtonLink href="/platform-admin/approvals" variant="outline" className="h-11">
              <RefreshCw /> Try again
            </ButtonLink>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {((venues as any[]) || []).map((v) => (
            <AdminVenueRow key={v.id} venue={v} subscription={subByVenue[v.id]} />
          ))}
          {venues?.length === 0 && (
            <p className="rounded-lg border border-dashed border-border py-14 text-center text-xs text-muted-foreground">
              Nothing waiting for review.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

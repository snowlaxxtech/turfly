import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { StatusBadge } from '@/components/shell/StatusBadge';
import { SubscriptionForm } from '@/components/admin/AdminForms';

export const metadata = { title: 'Subscriptions' };
export const dynamic = 'force-dynamic';

export default async function AdminSubscriptionsPage() {
  const supabase = await supabaseServerReadClient();
  const [venues, subs, plans] = await Promise.all([
    supabase.from('venues').select('id, name, slug, status').order('name').limit(200),
    supabase.from('subscriptions').select('*'),
    supabase.from('subscription_plans').select('code, name, monthly_price_paise').eq('is_active', true).order('sort_order'),
  ]);
  const subByVenue: Record<string, any> = {};
  ((subs.data as any[]) || []).forEach((s) => { subByVenue[s.venue_id] = s; });
  const planOptions = ((plans.data as any[]) || []).map((p) => ({ code: p.code, name: p.name }));

  const rows = ((venues.data as any[]) || []).filter((v) => ['approved', 'pending_review', 'suspended'].includes(v.status));

  return (
    <div className="space-y-5">
      <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">
        Activation/expiry controls public visibility. Historical bookings are never deleted. Billing collection is manual during beta.
      </p>

      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <ul className="divide-y divide-border">
          {rows.map((v) => {
            const s = subByVenue[v.id];
            return (
              <li key={v.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-foreground">{v.name}</p>
                  <p className="font-mono text-[10px] text-muted-foreground">/t/{v.slug} · venue {v.status.replace(/_/g, ' ')}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                    {s?.plan || 'No plan'}
                  </span>
                  <StatusBadge status={s?.status} label={s ? undefined : 'No plan'} />
                  <SubscriptionForm venueId={v.id} plan={s?.plan || 'starter'} status={s?.status || 'trialing'} plans={planOptions} />
                </div>
              </li>
            );
          })}
          {rows.length === 0 && <li className="px-4 py-10 text-center text-xs text-muted-foreground">No venues to manage yet.</li>}
        </ul>
      </div>
      <p className="text-[10px] text-muted-foreground">
        Period end is set to one month from update. Trial/grace automation and automated recurring billing are not configured.
      </p>
    </div>
  );
}

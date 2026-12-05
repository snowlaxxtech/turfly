import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { StatusBadge } from '@/components/shell/StatusBadge';
import { OwnerStatusForm } from '@/components/admin/AdminForms';

export const metadata = { title: 'Owners' };
export const dynamic = 'force-dynamic';

export default async function AdminOwnersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const supabase = await supabaseServerReadClient();

  const [accounts, profiles, venues] = await Promise.all([
    supabase.from('owner_accounts').select('user_id, business_name, status, billing_email, created_at').order('created_at', { ascending: false }).limit(200),
    supabase.from('profiles').select('id, full_name, phone'),
    supabase.from('venues').select('owner_user_id, id, status'),
  ]);

  const profileById: Record<string, any> = {};
  ((profiles.data as any[]) || []).forEach((p) => { profileById[p.id] = p; });
  const venuesByOwner: Record<string, any[]> = {};
  ((venues.data as any[]) || []).forEach((v) => { (venuesByOwner[v.owner_user_id] ||= []).push(v); });

  let rows = ((accounts.data as any[]) || []).map((a) => ({
    ...a,
    full_name: profileById[a.user_id]?.full_name || 'Owner',
    phone: profileById[a.user_id]?.phone || '',
    venueCount: (venuesByOwner[a.user_id] || []).length,
    publicCount: (venuesByOwner[a.user_id] || []).filter((v) => v.status === 'approved').length,
  }));
  if (q) rows = rows.filter((r) => `${r.business_name} ${r.full_name} ${r.billing_email}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="space-y-5">
      <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">Business identities, venue counts and account status.</p>

      <form method="get" className="max-w-sm">
        <input name="q" defaultValue={q || ''} placeholder="Search owner or email" aria-label="Search owners" className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm" />
      </form>

      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <ul className="divide-y divide-border">
          {rows.map((r) => (
            <li key={r.user_id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-foreground">{r.business_name || r.full_name}</p>
                <p className="text-[10px] text-muted-foreground">{r.full_name} · {r.billing_email || ' - '} · {r.venueCount} venue{r.venueCount === 1 ? '' : 's'} ({r.publicCount} approved)</p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={r.status} />
                <OwnerStatusForm userId={r.user_id} status={r.status} />
              </div>
            </li>
          ))}
          {rows.length === 0 && <li className="px-4 py-10 text-center text-xs text-muted-foreground">No owner accounts yet.</li>}
        </ul>
      </div>
    </div>
  );
}

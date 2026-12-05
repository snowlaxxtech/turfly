import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { Badge } from '@/components/ui/badge';

export const metadata = { title: 'Audit logs' };
export const dynamic = 'force-dynamic';

export default async function AdminAuditPage() {
  const supabase = await supabaseServerReadClient();
  const { data } = await supabase
    .from('audit_logs')
    .select('id, action, entity, entity_id, venue_id, metadata, created_at')
    .order('created_at', { ascending: false })
    .limit(200);

  return (
    <div className="space-y-5">
      <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">Security-sensitive owner and admin actions. Immutable from the app; written by audited RPCs.</p>
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <ul className="divide-y divide-border">
          {((data as any[]) || []).map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-[11px]">
              <span className="font-mono text-muted-foreground/70">{new Date(a.created_at).toLocaleString('en-IN')}</span>
              <Badge variant="secondary" className="normal-case tracking-normal">{String(a.action).replace(/_/g, ' ')}</Badge>
              <span className="text-muted-foreground">audited action</span>
              <span className="font-mono text-muted-foreground/70">{a.entity} {String(a.entity_id || '').slice(0, 12)}</span>
            </li>
          ))}
          {data?.length === 0 && <li className="px-4 py-10 text-center text-xs text-muted-foreground">No audit entries yet.</li>}
        </ul>
      </div>
    </div>
  );
}

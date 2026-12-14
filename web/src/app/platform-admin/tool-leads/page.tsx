import { MessageCircle } from 'lucide-react';
import { supabaseServerReadClient } from '@/lib/supabase/clients';

export const metadata = { title: 'Tool Leads' };
export const dynamic = 'force-dynamic';

interface ToolLeadRow {
  id: string;
  tool_slug: string;
  turf_name: string | null;
  whatsapp_phone: string;
  action_kind: string;
  created_at: string;
}

export default async function PlatformToolLeadsPage() {
  const supabase = await supabaseServerReadClient();
  const { data, error } = await supabase
    .from('tool_leads')
    .select('id, tool_slug, turf_name, whatsapp_phone, action_kind, created_at')
    .order('created_at', { ascending: false })
    .limit(200);

  const rows = (data as ToolLeadRow[] | null) || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-foreground">Free Tool WhatsApp Leads</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Turf owners who entered their WhatsApp number to download PDFs or export from Free Tools.
          </p>
        </div>
        <span className="rounded-full border border-border bg-card px-3 py-1 text-xs font-bold tabular-nums text-foreground">
          {rows.length} leads
        </span>
      </div>

      {error ? (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-200">
          Apply migration <code className="font-mono">20260408000000_tool_leads_and_admin_access.sql</code> to enable tool lead tracking.
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border py-14 text-center text-xs text-muted-foreground">
          No tool leads captured yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead className="border-b border-border bg-muted/40 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Turf Name</th>
                <th className="px-4 py-3">WhatsApp</th>
                <th className="px-4 py-3">Tool</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Captured</th>
                <th className="px-4 py-3 text-right">Follow Up</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((lead) => {
                const digits = lead.whatsapp_phone.replace(/\D/g, '');
                const waText = encodeURIComponent(
                  `Hi${lead.turf_name ? ` ${lead.turf_name} team` : ''}, thanks for using BookTurfly's free ${lead.tool_slug.replace(/-/g, ' ')} tool! Want us to set up your 0% commission booking website & live calendar?`
                );
                return (
                  <tr key={lead.id} className="hover:bg-muted/20">
                    <td className="px-4 py-3 font-semibold text-foreground">
                      {lead.turf_name || 'Not provided'}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-foreground">
                      {lead.whatsapp_phone}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{lead.tool_slug}</td>
                    <td className="px-4 py-3 text-muted-foreground">{lead.action_kind}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {new Date(lead.created_at).toLocaleString('en-IN', {
                        timeZone: 'Asia/Kolkata',
                        day: 'numeric',
                        month: 'short',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <a
                        href={`https://wa.me/${digits}?text=${waText}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-[11px] font-bold text-primary-foreground hover:bg-primary/90"
                      >
                        <MessageCircle className="size-3.5" aria-hidden /> WhatsApp
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

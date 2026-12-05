import { requireUser } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { SupportForm } from '@/components/account/AccountForms';
import { Badge } from '@/components/ui/badge';

export const metadata = { title: 'Support' };
export const dynamic = 'force-dynamic';

export default async function SupportPage() {
  const user = await requireUser('/account/support');
  const supabase = await supabaseServerReadClient();
  const [{ data: tickets }, { data: venues }] = await Promise.all([
    supabase.from('support_tickets').select('id, subject, message, status, admin_reply, created_at').eq('opened_by', user.id).order('created_at', { ascending: false }),
    supabase.from('public_venues').select('id, name').limit(50),
  ]);

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">Support</h1>
        <p className="mt-1 text-xs text-muted-foreground">Tickets are visible to you and the platform team. Replies appear here.</p>
      </div>
      <SupportForm venues={((venues as any[]) || []).map((v) => ({ id: v.id, name: v.name }))} />
      <section>
        <h2 className="mb-2 font-display text-sm font-bold text-foreground">Your tickets</h2>
        <div className="space-y-2.5">
          {((tickets as any[]) || []).map((t) => (
            <div key={t.id} className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-foreground">{t.subject}</p>
                <Badge variant={t.status === 'open' ? 'warn' : t.status === 'resolved' ? 'default' : 'secondary'}>{t.status}</Badge>
              </div>
              <p className="mt-1 whitespace-pre-line text-[11px] text-muted-foreground">{t.message}</p>
              {t.admin_reply && <p className="mt-2 rounded-lg bg-primary/[0.06] px-2.5 py-1.5 text-[11px] text-foreground">BookTurfly: {t.admin_reply}</p>}
            </div>
          ))}
          {tickets?.length === 0 && <p className="rounded-2xl border border-dashed border-border py-8 text-center text-xs text-muted-foreground">No tickets yet.</p>}
        </div>
      </section>
    </div>
  );
}

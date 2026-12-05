import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { ButtonLink } from '@/components/ui/Button';
import { StatusBadge } from '@/components/shell/StatusBadge';
import { SupportReplyForm } from '@/components/admin/AdminForms';
import { RefreshCw } from 'lucide-react';

export const metadata = { title: 'Support' };
export const dynamic = 'force-dynamic';

export default async function AdminSupportPage() {
  const supabase = await supabaseServerReadClient();
  const { data, error } = await supabase
    .from('support_tickets')
    .select('id, subject, message, status, admin_reply, created_at, venue_id, venues(name)')
    .order('created_at', { ascending: false })
    .limit(100);

  return (
    <div className="space-y-5">
      <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">
        Owner, customer and plan-change requests. Replies are visible to the ticket opener.
      </p>
      {error ? (
        <div role="alert" className="rounded-lg border border-destructive/25 bg-destructive/[0.06] px-5 py-8 text-center">
          <h2 className="font-display text-base font-semibold text-foreground">Support queue could not load</h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
            The queue is hidden rather than shown as empty. Check the connection and try again.
          </p>
          <div className="mt-4">
            <ButtonLink href="/platform-admin/support" variant="outline" className="h-11">
              <RefreshCw /> Try again
            </ButtonLink>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {((data as any[]) || []).map((t) => (
            <div key={t.id} className="rounded-lg border border-border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-foreground">{t.subject}</p>
                  <p className="text-[10px] text-muted-foreground">
                    Account · {t.venues?.name || 'Platform'} · {new Date(t.created_at).toLocaleString('en-IN')}
                  </p>
                </div>
                <StatusBadge status={t.status} />
              </div>
              <p className="mt-2 whitespace-pre-line text-xs text-muted-foreground">{t.message}</p>
              {t.admin_reply && <p className="mt-2 rounded-lg bg-primary/[0.06] px-2.5 py-1.5 text-[11px] text-foreground">Reply: {t.admin_reply}</p>}
              <SupportReplyForm ticketId={t.id} status={t.status} />
            </div>
          ))}
          {data?.length === 0 && <p className="rounded-lg border border-dashed border-border py-10 text-center text-xs text-muted-foreground">No support tickets.</p>}
        </div>
      )}
    </div>
  );
}

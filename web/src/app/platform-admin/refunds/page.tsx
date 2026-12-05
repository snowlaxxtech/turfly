import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { StatusBadge } from '@/components/shell/StatusBadge';
import { formatPaiseToRupees } from '@/lib/booking/pricing';

export const metadata = { title: 'Refunds' };
export const dynamic = 'force-dynamic';

export default async function AdminRefundsPage() {
  const supabase = await supabaseServerReadClient();
  const { data } = await supabase
    .from('refunds')
    .select('id, amount_paise, status, reason, created_at, provider_refund_id, payments(id, provider, booking_id, bookings(public_code, venues(name)))')
    .order('created_at', { ascending: false })
    .limit(100);

  return (
    <div className="space-y-5">
      <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">
        Initiated refunds are recorded here. Provider refund execution requires configured credentials  -  nothing is marked completed without a provider reference.
      </p>
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <ul className="divide-y divide-border">
          {((data as any[]) || []).map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
              <div>
                <p className="font-mono text-[11px] font-bold text-foreground">{r.payments?.bookings?.public_code || ' - '}</p>
                <p className="text-[10px] text-muted-foreground">{r.payments?.bookings?.venues?.name || 'Venue'} · {r.reason || 'no reason'} · {r.provider_refund_id || 'no provider ref'}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold tabular-nums text-foreground">{formatPaiseToRupees(Number(r.amount_paise))}</span>
                <StatusBadge status={r.status} />
              </div>
            </li>
          ))}
          {data?.length === 0 && <li className="px-4 py-10 text-center text-xs text-muted-foreground">No refunds recorded.</li>}
        </ul>
      </div>
    </div>
  );
}

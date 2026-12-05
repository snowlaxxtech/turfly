import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { PlanForm } from '@/components/admin/AdminForms';

export const metadata = { title: 'Plans' };
export const dynamic = 'force-dynamic';

export default async function AdminPlansPage() {
  const supabase = await supabaseServerReadClient();
  const { data: plans } = await supabase.from('subscription_plans').select('*').order('sort_order');

  return (
    <div className="space-y-5">
      <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">Prices and limits are database data  -  no hardcoded pricing in the app.</p>

      <div className="grid gap-4 lg:grid-cols-2">
        {((plans as any[]) || []).map((plan) => (
          <div key={plan.code} className="rounded-2xl border border-border bg-card p-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="font-display text-sm font-bold text-foreground">{plan.name}</p>
                <p className="text-[10px] text-muted-foreground">₹{(plan.monthly_price_paise / 100).toFixed(0)}/venue/mo · {plan.max_courts} courts · {plan.max_active_venues} active venues</p>
              </div>
              <span className="font-mono text-[10px] text-muted-foreground">{plan.code}</span>
            </div>
            <details>
              <summary className="cursor-pointer text-[11px] font-bold text-primary">Edit plan</summary>
              <div className="mt-3">
                <PlanForm plan={plan} />
              </div>
            </details>
          </div>
        ))}
      </div>

      <div>
        <h2 className="mb-2 font-display text-sm font-bold text-foreground">Add plan</h2>
        <div className="max-w-md"><PlanForm /></div>
      </div>
    </div>
  );
}

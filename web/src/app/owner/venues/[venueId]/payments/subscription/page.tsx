import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { Badge } from '@/components/ui/badge';
import { UpgradeRequestForm } from '@/components/owner/OwnerForms';
import { SubscriptionCheckoutCard } from '@/components/owner/SubscriptionCheckoutCard';
import { getPlatformSubscriptionRazorpayConfig } from '@/lib/payments/platform-subscription';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import { AlertTriangle, Check, Clock, ShieldCheck } from 'lucide-react';
import Link from 'next/link';

export const metadata = { title: 'Subscription' };
export const dynamic = 'force-dynamic';

function subscriptionStatusLabel(status: string | null | undefined): string {
  if (!status || status === 'none') return 'No plan';
  if (status === 'trialing') return 'Active';
  return status.replace(/_/g, ' ');
}

export default async function VenueSubscriptionPage({
  params,
}: {
  params: Promise<{ venueId: string }>;
}) {
  const { venueId } = await params;
  await requireVenueAccess(venueId, `/owner/venues/${venueId}/payments/subscription`);
  const supabase = await supabaseServerReadClient();
  const platformRazorpay = getPlatformSubscriptionRazorpayConfig();

  const [{ data: plans }, { data: venue }, { data: subscription }, entRes] = await Promise.all([
    supabase
      .from('subscription_plans')
      .select('code, name, monthly_price_paise, max_courts, max_active_venues, features')
      .eq('is_active', true)
      .order('sort_order'),
    supabase.from('venues').select('id, name, status').eq('id', venueId).maybeSingle(),
    supabase
      .from('subscriptions')
      .select('venue_id, plan, status, billing_cycle, current_period_end, monthly_price_paise, annual_price_paise')
      .eq('venue_id', venueId)
      .maybeSingle(),
    supabase.rpc('owner_entitlements', { p_venue_id: venueId }),
  ]);

  const v = venue as { id: string; name: string; status: string } | null;
  if (!v) return <p className="text-sm text-muted-foreground">Venue not found.</p>;

  const ent = (Array.isArray(entRes.data) ? entRes.data[0] : entRes.data) as any;
  const sub = subscription as any;
  const planOptions = ((plans as any[]) || []).map((p) => ({ code: p.code, name: p.name }));
  const planByCode: Record<string, string> = {};
  ((plans as any[]) || []).forEach((p) => {
    planByCode[p.code] = p.name;
  });

  const needsFix = !ent?.can_publish;
  const billingCycle = sub?.billing_cycle === 'annual' ? 'Annual' : 'Monthly';
  const subPrice =
    sub?.billing_cycle === 'annual'
      ? Number(sub?.annual_price_paise) || 0
      : Number(sub?.monthly_price_paise) || 0;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
          Subscription &amp; entitlements
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Manage the BookTurfly plan for {v.name} with zero booking commissions.
        </p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-foreground">{v.name}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {sub
                ? `${planByCode[sub.plan] || sub.plan} · ${billingCycle} · ${formatPaiseToRupees(subPrice)}${sub.billing_cycle === 'annual' ? '/year' : '/month'}`
                : 'No subscription record'}
              {sub?.current_period_end
                ? ` · renews ${new Date(sub.current_period_end).toLocaleDateString('en-IN')}`
                : ''}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {ent
                ? `${ent.plan_name} · ${subscriptionStatusLabel(ent.status)} · ${ent.active_courts}/${ent.max_courts} courts`
                : 'No entitlement record'}
              {ent?.period_end ? ` · renews ${new Date(ent.period_end).toLocaleDateString('en-IN')}` : ''}
            </p>
          </div>

          <div className="w-full space-y-2 sm:w-auto sm:text-right">
            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              <Badge variant={ent?.is_public ? 'default' : needsFix ? 'warn' : 'secondary'}>
                {ent?.is_public
                  ? 'public'
                  : v.status === 'approved'
                    ? 'hidden - entitlement'
                    : v.status.replace(/_/g, ' ')}
              </Badge>
            </div>
            <details className="sm:text-right">
              <summary className="cursor-pointer list-none text-xs font-semibold text-muted-foreground hover:text-foreground">
                Need 4+ venues or custom billing?
              </summary>
              <div className="mt-2">
                <UpgradeRequestForm venueId={v.id} plans={planOptions} />
              </div>
            </details>
          </div>
        </div>

        <SubscriptionCheckoutCard
          venueId={v.id}
          venueName={v.name}
          venueStatus={v.status}
          currentStatus={sub?.status ?? ent?.status ?? null}
          currentCycle={sub?.billing_cycle === 'annual' ? 'annual' : 'monthly'}
          checkoutConfigured={platformRazorpay.configured}
          isTestMode={platformRazorpay.isTestMode}
        />

        {v.status === 'pending_review' && (
          <p className="mt-3 flex items-start gap-2 rounded-xl border border-primary/25 bg-primary/[0.06] px-3 py-2.5 text-xs font-medium text-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <span>
              <strong>Venue under review:</strong> Your venue has been submitted and will be accepted by the
              BookTurfly team shortly.
            </span>
          </p>
        )}

        {v.status === 'draft' && (
          <p className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2.5 text-xs text-muted-foreground">
            <span>Finish your venue setup and submit for review so our team can publish your booking link.</span>
            <Link href={`/owner/venues/${v.id}/settings`} className="font-bold text-primary hover:underline">
              Open My Turf
            </Link>
          </p>
        )}

        {needsFix ? (
          <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-400">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            This venue is not publicly bookable until its subscription is active and its active courts are within the plan limit.
          </p>
        ) : (
          <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
            {ent?.status === 'trialing' ? (
              <Clock className="size-3.5 text-primary" aria-hidden />
            ) : (
              <Check className="size-3.5 text-primary" aria-hidden />
            )}
            Subscription active: public listing and direct bookings enabled.
          </p>
        )}
      </div>
    </div>
  );
}

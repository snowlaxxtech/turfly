import { requireOwner } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { DashboardShell, type ShellNavItem } from '@/components/shell/DashboardShell';
import { Badge } from '@/components/ui/badge';
import { UpgradeRequestForm } from '@/components/owner/OwnerForms';
import { SubscriptionCheckoutCard } from '@/components/owner/SubscriptionCheckoutCard';
import { getPlatformSubscriptionRazorpayConfig } from '@/lib/payments/platform-subscription';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import { SITE_CONFIG, formatInr } from '@/lib/site-config';
import { AlertTriangle, Check, Clock, ShieldCheck } from 'lucide-react';
import Link from 'next/link';

export const metadata = { title: 'Subscription' };
export const dynamic = 'force-dynamic';

const NAV: ShellNavItem[] = [
  { label: 'Overview', href: '/owner/dashboard', icon: 'overview', exact: true },
  { label: 'My venues', href: '/owner/venues', icon: 'venues' },
  { label: 'Add venue', href: '/owner/onboarding?new=1', icon: 'add' },
  { label: 'Subscription', href: '/owner/subscription', icon: 'payments' },
];

function subscriptionStatusLabel(status: string | null | undefined): string {
  if (!status || status === 'none') return 'No plan';
  if (status === 'trialing') return 'Active';
  return status.replace(/_/g, ' ');
}

export default async function OwnerSubscriptionPage() {
  const { user, memberships } = await requireOwner('/owner/subscription');
  const supabase = await supabaseServerReadClient();
  const ids = memberships.map((m) => m.venue_id);
  const platformRazorpay = getPlatformSubscriptionRazorpayConfig();

  const [{ data: plans }, { data: venues }, { data: subscriptions }, entitlements] = await Promise.all([
    supabase.from('subscription_plans').select('code, name, monthly_price_paise, max_courts, max_active_venues, features').eq('is_active', true).order('sort_order'),
    ids.length ? supabase.from('venues').select('id, name, status').in('id', ids) : Promise.resolve({ data: [] as any[] }),
    ids.length
      ? supabase
          .from('subscriptions')
          .select('venue_id, plan, status, billing_cycle, current_period_end, monthly_price_paise, annual_price_paise')
          .in('venue_id', ids)
      : Promise.resolve({ data: [] as any[] }),
    Promise.all(ids.map((id) => supabase.rpc('owner_entitlements', { p_venue_id: id }).then((r) => ({ venueId: id, data: (Array.isArray(r.data) ? r.data[0] : r.data) as any, error: r.error })))),
  ]);

  const entByVenue: Record<string, any> = {};
  entitlements.forEach((e) => { if (e.data) entByVenue[e.venueId] = e.data; });
  const planOptions = ((plans as any[]) || []).map((p) => ({ code: p.code, name: p.name }));
  const planByCode: Record<string, string> = {};
  ((plans as any[]) || []).forEach((p) => { planByCode[p.code] = p.name; });
  const subByVenue: Record<string, any> = {};
  ((subscriptions as any[]) || []).forEach((s) => { subByVenue[s.venue_id] = s; });

  return (
    <DashboardShell user={{ full_name: user.full_name, email: user.email }} nav={NAV} eyebrow="Owner console" title="Subscription">
      <div className="space-y-6">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">Subscription &amp; entitlements</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Flat per-venue software pricing with 0% BookTurfly booking commission. Activate immediately via Razorpay; once your venue is submitted, our team reviews and approves your public booking page.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <article className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-foreground">Monthly</h2>
                <p className="text-[11px] text-muted-foreground">Per venue</p>
              </div>
              <Badge variant="secondary">Monthly</Badge>
            </div>
            <p className="mt-3 font-display text-3xl font-bold tabular-nums text-foreground">
              {formatInr(SITE_CONFIG.pricePerMonth)}
              <span className="text-xs font-semibold text-muted-foreground"> / venue / month</span>
            </p>
            <ul className="mt-3 space-y-1.5 text-[11px] text-muted-foreground">
              <li className="flex items-center gap-1.5"><Check className="size-3 text-primary" /> Booking website and calendar</li>
              <li className="flex items-center gap-1.5"><Check className="size-3 text-primary" /> Live availability from Postgres</li>
              <li className="flex items-center gap-1.5"><Check className="size-3 text-primary" /> Pay-at-venue and manual bookings</li>
              <li className="flex items-center gap-1.5"><Check className="size-3 text-primary" /> Owner console and reports</li>
            </ul>
          </article>

          <article className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-foreground">Annual</h2>
                <p className="text-[11px] text-muted-foreground">Per venue</p>
              </div>
              <Badge>{SITE_CONFIG.annualFreeMonths} months free</Badge>
            </div>
            <p className="mt-3 font-display text-3xl font-bold tabular-nums text-foreground">
              {formatInr(SITE_CONFIG.annualPrice)}
              <span className="text-xs font-semibold text-muted-foreground"> / venue / year</span>
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              <span className="line-through">{formatInr(SITE_CONFIG.annualListPrice)}</span> list price
            </p>
            <ul className="mt-3 space-y-1.5 text-[11px] text-muted-foreground">
              <li className="flex items-center gap-1.5"><Check className="size-3 text-primary" /> Everything in Monthly</li>
              <li className="flex items-center gap-1.5"><Check className="size-3 text-primary" /> 12 months for the price of {12 - SITE_CONFIG.annualFreeMonths}</li>
              <li className="flex items-center gap-1.5"><Check className="size-3 text-primary" /> One payment per year</li>
            </ul>
          </article>
        </div>

        <section className="space-y-3">
          <div>
            <h2 className="font-display text-sm font-bold text-foreground">Your venues</h2>
            <p className="mt-1 text-[10px] text-muted-foreground">Legacy trial subscriptions keep their existing end date.</p>
          </div>
          {((venues as any[]) || []).map((v) => {
            const ent = entByVenue[v.id];
            const sub = subByVenue[v.id];
            const needsFix = !ent?.can_publish;
            const billingCycle = sub?.billing_cycle === 'annual' ? 'Annual' : 'Monthly';
            const subPrice =
              sub?.billing_cycle === 'annual'
                ? Number(sub?.annual_price_paise) || 0
                : Number(sub?.monthly_price_paise) || 0;
            return (
              <div key={v.id} className="rounded-2xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-foreground">{v.name}</p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      {sub
                        ? `${planByCode[sub.plan] || sub.plan} · ${billingCycle} · ${formatPaiseToRupees(subPrice)}${sub.billing_cycle === 'annual' ? '/year' : '/month'}`
                        : 'No subscription record'}
                      {sub?.current_period_end ? ` · renews ${new Date(sub.current_period_end).toLocaleDateString('en-IN')}` : ''}
                    </p>
                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                      {ent ? `${ent.plan_name} · ${subscriptionStatusLabel(ent.status)} · ${ent.active_courts}/${ent.max_courts} courts` : 'No entitlement record'}
                      {ent?.period_end ? ` · renews ${new Date(ent.period_end).toLocaleDateString('en-IN')}` : ''}
                    </p>
                  </div>
                  <div className="w-full space-y-1 sm:w-auto">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={ent?.is_public ? 'default' : needsFix ? 'warn' : 'secondary'}>
                        {ent?.is_public ? 'public' : v.status === 'approved' ? 'hidden  -  entitlement' : v.status.replace(/_/g, ' ')}
                      </Badge>
                    </div>
                    <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Need a custom plan?</p>
                    <UpgradeRequestForm venueId={v.id} plans={planOptions} />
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
                  <p className="mt-2.5 flex items-start gap-2 rounded-xl border border-primary/25 bg-primary/[0.06] px-3 py-2.5 text-xs font-medium text-foreground">
                    <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                    <span>
                      <strong>Venue under review:</strong> Your venue has been submitted and will be accepted by the BookTurfly team shortly. You can continue configuring courts, pricing, photos, and Razorpay payouts right now.
                    </span>
                  </p>
                )}
                {v.status === 'draft' && (
                  <p className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 py-2.5 text-xs text-muted-foreground">
                    <span>Finish your venue setup and submit for review so our team can publish your booking link.</span>
                    <Link href={`/owner/venues/${v.id}/settings`} className="font-bold text-primary hover:underline">
                      Open venue settings
                    </Link>
                  </p>
                )}
                {needsFix && (
                  <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-amber-500/10 px-2.5 py-2 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                    <AlertTriangle className="mt-0.5 size-3 shrink-0" />
                    This venue is not publicly bookable until its subscription is active and its active courts are within the plan limit. Existing bookings stay intact.
                  </p>
                )}
                {!needsFix && (
                  <p className="mt-2 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                    <Clock className="size-3" /> Public visibility is entitlement-controlled and re-evaluated on every read.
                  </p>
                )}
              </div>
            );
          })}
          {venues?.length === 0 && <p className="rounded-2xl border border-dashed border-border py-8 text-center text-xs text-muted-foreground">Create a venue to manage its plan.</p>}
        </section>

        <p className="rounded-xl border border-border bg-card px-4 py-3 text-[10px] leading-relaxed text-muted-foreground">
          Subscription payments are processed via BookTurfly&apos;s Razorpay merchant account and verified server-side via HMAC signature and Razorpay webhook before activating your venue plan. Player booking payouts settle directly to your venue&apos;s connected Razorpay account at 0% BookTurfly commission (negotiated 0.8% + GST Razorpay partner rate (vs 2.0% + GST published standard)).
        </p>
      </div>
    </DashboardShell>
  );
}

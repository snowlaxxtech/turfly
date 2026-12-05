'use client';

import { useEffect, useActionState } from 'react';
import { toast } from 'sonner';
import { setOwnerStatusAction, setSupportStatusAction, upsertPlanAction, setSubscriptionAction, moderateReviewAction, updatePlatformSettingsAction, runSubscriptionLifecycleAction, verifyVenueDomainAction } from '@/app/admin/admin-actions';
import { Button } from '@/components/ui/Button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Check, X } from 'lucide-react';

function useAdminAction(fn: (prev: unknown, fd: FormData) => Promise<any>) {
  const result = useActionState(async (_: unknown, fd: FormData) => fn(null, fd), null as any);
  const state = result[0] as { ok?: boolean; error?: string } | null;
  useEffect(() => {
    if (state?.ok) toast.success('Platform action completed.');
    if (state?.error) toast.error(state.error);
  }, [state]);
  return result;
}

export function OwnerStatusForm({ userId, status }: { userId: string; status: string }) {
  const [state, action, pending] = useAdminAction(setOwnerStatusAction);
  const next = status === 'active' ? 'suspended' : 'active';
  return (
    <form action={action as any} className="flex items-center gap-2">
      <input type="hidden" name="user_id" value={userId} />
      <input type="hidden" name="status" value={next} />
      <Button type="submit" size="sm" variant={next === 'active' ? 'outline' : 'destructive'} loading={pending}>
        {next === 'active' ? 'Reactivate' : 'Suspend'}
      </Button>
      {state?.error && <span className="text-[10px] text-destructive">{state.error}</span>}
    </form>
  );
}

export function SubscriptionForm({ venueId, plan, status, plans }: { venueId: string; plan: string; status: string; plans: { code: string; name: string }[] }) {
  const [state, action, pending] = useAdminAction(setSubscriptionAction);
  return (
    <form action={action as any} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="venue_id" value={venueId} />
      <Select name="plan" defaultValue={plan}>
        <SelectTrigger className="h-11 w-28 rounded-lg px-2 text-[11px]"><SelectValue /></SelectTrigger>
        <SelectContent>
          {plans.map((p) => <SelectItem key={p.code} value={p.code}>{p.name}</SelectItem>)}
        </SelectContent>
      </Select>
      <Select name="status" defaultValue={status}>
        <SelectTrigger className="h-11 w-28 rounded-lg px-2 text-[11px]"><SelectValue /></SelectTrigger>
        <SelectContent>
          {['trialing', 'active', 'past_due', 'grace', 'suspended', 'cancelled', 'expired'].map((s) => (
            <SelectItem key={s} value={s}>{s.replace(/_/g, ' ')}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button type="submit" size="sm" variant="outline" className="h-11 px-2.5 text-[10px]" loading={pending}>Save</Button>
      {state?.error && <span className="text-[10px] text-destructive">{state.error}</span>}
    </form>
  );
}

export function SupportReplyForm({ ticketId, status }: { ticketId: string; status: string }) {
  const [state, action, pending] = useAdminAction(setSupportStatusAction);
  return (
    <form action={action as any} className="mt-2 space-y-2">
      <input type="hidden" name="ticket_id" value={ticketId} />
      <Textarea name="reply" placeholder="Reply to the owner or customer" className="min-h-[70px] text-xs" />
      <div className="flex flex-wrap items-center gap-2">
        <Select name="status" defaultValue={status}>
          <SelectTrigger className="h-11 w-28 rounded-lg px-2 text-[11px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            {['open', 'waiting', 'resolved', 'closed'].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button type="submit" size="sm" className="h-11 text-[10px]" loading={pending}>Send reply</Button>
        {state?.error && <span className="text-[10px] text-destructive">{state.error}</span>}
      </div>
    </form>
  );
}

export function PlanForm({ plan }: { plan?: { code: string; name: string; monthly_price_paise: number; max_courts: number; max_active_venues: number } }) {
  const [state, action, pending] = useAdminAction(upsertPlanAction);
  return (
    <form action={action as any} className="space-y-2.5 rounded-2xl border border-border bg-card p-4">
      <div className="grid grid-cols-2 gap-2">
        <div><Label htmlFor="code">Code</Label><Input id="code" name="code" defaultValue={plan?.code} placeholder="growth" required readOnly={Boolean(plan)} /></div>
        <div><Label htmlFor="name">Name</Label><Input id="name" name="name" defaultValue={plan?.name} placeholder="Growth" required /></div>
        <div><Label htmlFor="price_rupees">Price Rs./venue/mo</Label><Input id="price_rupees" name="price_rupees" type="number" min={0} defaultValue={plan ? plan.monthly_price_paise / 100 : 1499} required /></div>
        <div><Label htmlFor="max_courts">Max courts</Label><Input id="max_courts" name="max_courts" type="number" min={1} defaultValue={plan?.max_courts ?? 3} required /></div>
        <div><Label htmlFor="max_venues">Max active venues</Label><Input id="max_venues" name="max_venues" type="number" min={0} defaultValue={plan?.max_active_venues ?? 1} required /></div>
      </div>
      {state?.error && <p className="text-[11px] font-semibold text-destructive">{state.error}</p>}
      {state?.ok && <p className="text-[11px] font-bold text-primary">Saved</p>}
      <Button type="submit" size="sm" loading={pending}>{plan ? 'Update plan' : 'Create plan'}</Button>
    </form>
  );
}

export function ReviewModerationForm({ reviewId, isPublic }: { reviewId: string; isPublic: boolean }) {
  const [state, action, pending] = useAdminAction(moderateReviewAction);
  return (
    <form action={action as any} className="flex items-center gap-1.5">
      <input type="hidden" name="review_id" value={reviewId} />
      <input type="hidden" name="is_public" value={String(!isPublic)} />
      <Button type="submit" size="sm" variant={isPublic ? 'outline' : 'secondary'} className="h-11 text-[10px]" loading={pending}>
        {isPublic ? <><X /> Hide</> : <><Check /> Publish</>}
      </Button>
      {state?.error && <span className="text-[10px] text-destructive">{state.error}</span>}
    </form>
  );
}

export function PlatformSettingsForm({ settings }: { settings: any }) {
  const [state, action, pending] = useAdminAction(updatePlatformSettingsAction);
  return (
    <form action={action as any} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div><Label htmlFor="support_email">Support email</Label><Input id="support_email" name="support_email" type="email" defaultValue={settings?.support_email || ''} /></div>
        <div><Label htmlFor="grace_days">Grace days</Label><Input id="grace_days" name="grace_days" type="number" min={0} max={60} defaultValue={settings?.grace_days ?? 3} /></div>
        <div><Label htmlFor="default_trial_days">Legacy trial days (not used by new signups)</Label><Input id="default_trial_days" name="default_trial_days" type="number" min={0} max={90} defaultValue={settings?.default_trial_days ?? 0} /></div>
        <div><Label htmlFor="platform_fee_percent">Platform fee %</Label><Input id="platform_fee_percent" name="platform_fee_percent" type="number" min={0} max={50} step="0.1" defaultValue={settings ? Number(settings.platform_fee_bps) / 100 : 0} /></div>
      </div>
      {state?.error && <p className="text-[11px] font-semibold text-destructive">{state.error}</p>}
      {state?.ok && <p className="text-[11px] font-bold text-primary">Settings saved</p>}
      <Button type="submit" size="sm" loading={pending}>Save platform settings</Button>
    </form>
  );
}

export function LifecycleButton() {
  const [state, action, pending] = useAdminAction(runSubscriptionLifecycleAction);
  const result = state?.result as any;
  return (
    <form action={action as any} className="flex flex-wrap items-center gap-2">
      <Button type="submit" size="sm" variant="outline" loading={pending}>Run subscription lifecycle</Button>
      {result && <span className="text-[10px] font-semibold text-muted-foreground">past due {result.past_due} / suspended {result.suspended} / expired {result.expired}</span>}
      {state?.error && <span className="text-[10px] text-destructive">{state.error}</span>}
    </form>
  );
}

export function DomainVerifyForm({ domainId, status }: { domainId: string; status: string }) {
  const [state, action, pending] = useAdminAction(verifyVenueDomainAction);
  return (
    <form action={action as any} className="flex items-center gap-1.5">
      <input type="hidden" name="domain_id" value={domainId} />
      <Select name="status" defaultValue={status}>
        <SelectTrigger className="h-11 w-28 rounded-lg px-2 text-[10px]"><SelectValue /></SelectTrigger>
        <SelectContent>
          {['pending', 'verified', 'rejected'].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
        </SelectContent>
      </Select>
      <Button type="submit" size="sm" variant="outline" className="h-11 text-[10px]" loading={pending}>Save</Button>
      {state?.error && <span className="text-[10px] text-destructive">{state.error}</span>}
    </form>
  );
}

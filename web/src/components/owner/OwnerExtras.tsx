'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { archiveVenue, createCoupon, toggleCoupon, addPartner, requestVenueDomain } from '@/app/owner/venue-actions';
import { rescheduleBookingAction } from '@/app/account/account-actions';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Archive, CalendarClock, Power } from 'lucide-react';
import { formatPaiseToRupees } from '@/lib/booking/pricing';

function useAction(fn: (prev: unknown, fd: FormData) => Promise<any>) {
  return useActionState(async (_: unknown, fd: FormData) => fn(null, fd), null as any);
}

export function RescheduleForm({ bookingId, defaultDate, defaultTime, duration = 60 }: { bookingId: string; defaultDate: string; defaultTime: string; duration?: number }) {
  const [state, action, pending] = useAction(rescheduleBookingAction);
  const [open, setOpen] = React.useState(false);
  if (!open) {
    return (
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)} className="h-11">
        <CalendarClock /> Reschedule
      </Button>
    );
  }
  return (
    <form action={action as any} className="w-full space-y-2 rounded-xl border border-border bg-background p-3 sm:w-auto">
      <input type="hidden" name="booking_id" value={bookingId} />
      <div className="flex flex-wrap items-end gap-2">
        <div><Label htmlFor="rs-date">New date</Label><Input id="rs-date" name="date" type="date" defaultValue={defaultDate} required className="h-11 w-40" /></div>
        <div><Label htmlFor="rs-time">Start</Label><Input id="rs-time" name="start_time" type="time" defaultValue={defaultTime} required className="h-11 w-32" /></div>
        <div><Label htmlFor="rs-dur">Minutes</Label><Input id="rs-dur" name="duration_minutes" type="number" min={15} max={300} step={15} defaultValue={duration} className="h-11 w-24" /></div>
        <Button type="submit" size="sm" loading={pending}>Move booking</Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
      {state?.error && <p className="text-[10px] font-semibold text-destructive">{state.error}</p>}
      {state?.ok && <p className="text-[10px] font-bold text-primary">Booking moved. Check the new time above.</p>}
    </form>
  );
}

export function ArchiveVenueButton({ venueId }: { venueId: string }) {
  const [state, action, pending] = useAction(archiveVenue);
  return (
    <form action={action as any} className="inline-flex">
      <input type="hidden" name="venue_id" value={venueId} />
      <button type="submit" disabled={pending} className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-muted-foreground transition-colors hover:border-destructive/40 hover:text-destructive disabled:opacity-50">
        <Archive className="size-3.5" /> {pending ? 'Archiving...' : 'Archive'}
      </button>
      {state?.error && <span className="ml-2 self-center text-xs font-medium text-destructive">{state.error}</span>}
    </form>
  );
}

export function CouponForm({ venueId }: { venueId: string }) {
  const [state, action, pending] = useAction(createCoupon);
  return (
    <form action={action as any} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <input type="hidden" name="venue_id" value={venueId} />
      <div className="grid gap-2 sm:grid-cols-3">
        <div><Label htmlFor="coupon-code">Code</Label><Input id="coupon-code" name="code" placeholder="WEEKDAY20" required className="uppercase" /></div>
        <div><Label htmlFor="coupon-label">Label</Label><Input id="coupon-label" name="label" placeholder="Weekday promo" /></div>
        <div><Label htmlFor="coupon-pct">Discount %</Label><Input id="coupon-pct" name="discount_percent" type="number" min={1} max={100} required /></div>
        <div><Label htmlFor="coupon-cap">Max discount Rs.</Label><Input id="coupon-cap" name="max_discount_rupees" type="number" min={0} placeholder="Optional" /></div>
        <div><Label htmlFor="coupon-max">Max redemptions</Label><Input id="coupon-max" name="max_redemptions" type="number" min={1} placeholder="Optional" /></div>
        <div><Label htmlFor="coupon-end">Ends on</Label><Input id="coupon-end" name="ends_at" type="date" /></div>
      </div>
      {state?.error && <p className="text-[11px] font-semibold text-destructive">{state.error}</p>}
      {state?.ok && <p className="text-[11px] font-bold text-primary">Coupon created</p>}
      <Button type="submit" size="sm" loading={pending}>Create coupon</Button>
    </form>
  );
}

export function CouponRow({ coupon, venueId }: { coupon: any; venueId: string }) {
  const [, action, pending] = useAction(toggleCoupon);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3">
      <div>
        <p className="font-mono text-xs font-bold text-foreground">{coupon.code} <span className="ml-1 font-sans text-[10px] font-semibold text-muted-foreground">{coupon.discount_percent}% off{coupon.max_discount_paise ? ` - cap ${formatPaiseToRupees(Number(coupon.max_discount_paise))}` : ''}</span></p>
        <p className="text-[10px] text-muted-foreground">
          {coupon.redemption_count} used{coupon.max_redemptions ? ` / ${coupon.max_redemptions}` : ''}
          {coupon.ends_at ? ` - ends ${new Date(coupon.ends_at).toLocaleDateString('en-IN')}` : ''}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Badge variant={coupon.is_active ? 'default' : 'secondary'}>{coupon.is_active ? 'active' : 'paused'}</Badge>
        <form action={action as any}>
          <input type="hidden" name="coupon_id" value={coupon.id} />
          <input type="hidden" name="venue_id" value={venueId} />
          <input type="hidden" name="is_active" value={String(coupon.is_active)} />
          <Button type="submit" size="sm" variant="outline" className="h-11 text-[10px]" loading={pending}>
            <Power /> {coupon.is_active ? 'Pause' : 'Activate'}
          </Button>
        </form>
      </div>
    </div>
  );
}

export function PartnerForm({ venueId }: { venueId: string }) {
  const [state, action, pending] = useAction(addPartner);
  return (
    <form action={action as any} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <input type="hidden" name="venue_id" value={venueId} />
      <div className="grid gap-2 sm:grid-cols-4">
        <div><Label htmlFor="partner-name">Partner</Label><Input id="partner-name" name="name" required /></div>
        <div><Label htmlFor="partner-email">Email</Label><Input id="partner-email" name="email" type="email" /></div>
        <div><Label htmlFor="partner-phone">Phone</Label><Input id="partner-phone" name="phone" inputMode="tel" /></div>
        <div><Label htmlFor="partner-share">Share %</Label><Input id="partner-share" name="share_percent" type="number" min={0} max={100} step="0.5" required /></div>
      </div>
      {state?.error && <p className="text-[11px] font-semibold text-destructive">{state.error}</p>}
      {state?.ok && <p className="text-[11px] font-bold text-primary">Partner added</p>}
      <Button type="submit" size="sm" loading={pending}>Add partner</Button>
    </form>
  );
}

export function DomainForm({ venueId }: { venueId: string }) {
  const [state, action, pending] = useAction(requestVenueDomain);
  return (
    <form action={action as any} className="mt-3 space-y-2 rounded-xl border border-border bg-background p-3">
      <input type="hidden" name="venue_id" value={venueId} />
      <Label htmlFor="custom-domain">Custom domain request</Label>
      <div className="flex gap-2">
        <Input id="custom-domain" name="domain" placeholder="book.yourvenue.in" />
        <Button type="submit" size="sm" loading={pending}>Request</Button>
      </div>
      <p className="text-[10px] text-muted-foreground">After adding the DNS record, the platform team verifies the domain. TLS is provisioned by the host; no automatic DNS changes are made.</p>
      {state?.error && <p className="text-[10px] font-semibold text-destructive">{state.error}</p>}
      {state?.ok && <p className="text-[10px] font-bold text-primary">Domain requested  -  verification pending</p>}
    </form>
  );
}

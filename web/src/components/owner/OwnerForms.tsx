'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { addExpense, inviteStaff, replyToReview, requestPlanChange, setBookingStatus } from '@/app/owner/venue-actions';
import { saveWebsiteSettings } from '@/app/owner/website-actions';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Check, Copy } from 'lucide-react';

function useAction(fn: (prev: unknown, fd: FormData) => Promise<any>) {
  return useActionState(async (_: unknown, fd: FormData) => fn(null, fd), null as any);
}

export function OwnerBookingStatusForm({ bookingId, status }: { bookingId: string; status: string }) {
  const [state, action, pending] = useAction(setBookingStatus);
  const options =
    status === 'confirmed'
      ? ['checked_in', 'completed', 'no_show']
      : status === 'pending_payment'
        ? ['confirmed']
        : status === 'checked_in'
          ? ['completed', 'no_show']
          : [];
  if (options.length === 0) return null;
  return (
    <form action={action as any} className="flex items-center gap-1.5">
      <input type="hidden" name="booking_id" value={bookingId} />
      <Select name="status" defaultValue={options[0]}>
        <SelectTrigger className="h-11 w-32 rounded-lg px-2 text-[10px]"><SelectValue /></SelectTrigger>
        <SelectContent>
          {options.map((s) => <SelectItem key={s} value={s}>{s.replace(/_/g, ' ')}</SelectItem>)}
        </SelectContent>
      </Select>
      <Button type="submit" size="sm" variant="outline" className="h-11 text-[10px]" loading={pending}>Apply</Button>
      {state?.error && <span className="text-[10px] text-destructive">{state.error}</span>}
    </form>
  );
}

export function StaffInviteForm({ venueId }: { venueId: string }) {
  const [state, action, pending] = useAction(inviteStaff);
  const [copied, setCopied] = React.useState(false);
  const link = state?.invite_link as string | undefined;

  return (
    <form action={action as any} className="space-y-2 rounded-2xl border border-border bg-card p-4">
      <input type="hidden" name="venue_id" value={venueId} />
      <div className="grid gap-2 sm:grid-cols-[1fr_140px_auto] sm:items-end">
        <div><Label htmlFor="staff-email">Email</Label><Input id="staff-email" name="email" type="email" placeholder="staff@venue.in" required /></div>
        <div>
          <Label>Role</Label>
          <Select name="role" defaultValue="staff">
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="manager">Manager</SelectItem>
              <SelectItem value="staff">Staff</SelectItem>
              <SelectItem value="bookings_only">Bookings only</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button type="submit" loading={pending}>Invite</Button>
      </div>
      {state?.error && <p className="text-[11px] font-semibold text-destructive">{state.error}</p>}
      {link && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-primary/25 bg-primary/[0.05] p-2.5">
          <Check className="size-3.5 text-primary" />
          <span className="text-[10px] font-bold text-foreground">
            {state?.emailed
              ? 'Invitation emailed. Link:'
              : state?.email_configured
                ? 'Email delivery failed  -  share the link manually:'
                : 'Email provider not configured  -  share this link:'}
          </span>
          <code className="flex-1 truncate font-mono text-[10px] text-muted-foreground">{link}</code>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-11 text-[10px]"
            onClick={async () => {
              await navigator.clipboard.writeText(window.location.origin + link);
              setCopied(true);
            }}
          >
            <Copy /> {copied ? 'Copied' : 'Copy'}
          </Button>
        </div>
      )}
    </form>
  );
}

export function ExpenseForm({ venueId, today }: { venueId: string; today: string }) {
  const [state, action, pending] = useAction(addExpense);
  return (
    <form action={action as any} className="space-y-2 rounded-2xl border border-border bg-card p-4">
      <input type="hidden" name="venue_id" value={venueId} />
      <div className="grid gap-2 sm:grid-cols-4">
        <div><Label>Date</Label><Input name="spent_on" type="date" defaultValue={today} required /></div>
        <div><Label>Category</Label><Input name="category" placeholder="Maintenance" required /></div>
        <div><Label>Amount ₹</Label><Input name="amount_rupees" type="number" min={1} required /></div>
        <div><Label>Note</Label><Input name="description" placeholder="Optional" /></div>
      </div>
      {state?.error && <p className="text-[11px] font-semibold text-destructive">{state.error}</p>}
      {state?.ok && <p className="text-[11px] font-bold text-primary">Expense recorded</p>}
      <Button type="submit" size="sm" loading={pending}>Add expense</Button>
    </form>
  );
}

export function ReviewReplyForm({ reviewId, venueId, existing }: { reviewId: string; venueId: string; existing?: string | null }) {
  const [state, action, pending] = useAction(replyToReview);
  return (
    <form action={action as any} className="mt-2 space-y-2">
      <input type="hidden" name="review_id" value={reviewId} />
      <input type="hidden" name="venue_id" value={venueId} />
      <Textarea name="reply" defaultValue={existing || ''} placeholder="Reply publicly…" className="min-h-[64px] text-xs" />
      {state?.error && <p className="text-[10px] font-semibold text-destructive">{state.error}</p>}
      {state?.ok && <p className="text-[10px] font-bold text-primary">Reply saved</p>}
      <Button type="submit" size="sm" variant="outline" className="h-11 text-[10px]" loading={pending}>
        {existing ? 'Update reply' : 'Post reply'}
      </Button>
    </form>
  );
}

export function WebsiteForm({ venueId, venue }: { venueId: string; venue: any }) {
  const [state, action, pending] = useAction(saveWebsiteSettings);
  const social = venue.social_links || {};
  return (
    <form action={action as any} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <input type="hidden" name="venue_id" value={venueId} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div><Label>Theme colour</Label><Input name="theme_color" defaultValue={venue.theme_color || '#0B241A'} placeholder="#0B241A" /></div>
        <div><Label>SEO title</Label><Input name="seo_title" defaultValue={venue.seo_title || ''} placeholder="Venue name, City" /></div>
        <div><Label>Instagram</Label><Input name="instagram" defaultValue={social.instagram || ''} placeholder="https://instagram.com/…" /></div>
        <div><Label>Facebook</Label><Input name="facebook" defaultValue={social.facebook || ''} placeholder="https://facebook.com/…" /></div>
        <div><Label>Website</Label><Input name="website" defaultValue={social.website || ''} placeholder="https://…" /></div>
      </div>
      <div><Label>SEO description</Label><Textarea name="seo_description" defaultValue={venue.seo_description || ''} className="min-h-[70px] text-xs" /></div>
      {state?.error && <p className="text-[11px] font-semibold text-destructive">{state.error}</p>}
      {state?.ok && <p className="text-[11px] font-bold text-primary">Website settings saved</p>}
      <Button type="submit" size="sm" loading={pending}>Save website settings</Button>
    </form>
  );
}

export function UpgradeRequestForm({ venueId, plans }: { venueId: string; plans: { code: string; name: string }[] }) {
  const [state, action, pending] = useAction(requestPlanChange);
  return (
    <form action={action as any} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="venue_id" value={venueId} />
      <Select name="plan" defaultValue={plans[0]?.code}>
        <SelectTrigger className="h-11 w-32 rounded-xl text-[11px]"><SelectValue /></SelectTrigger>
        <SelectContent>
          {plans.map((p) => <SelectItem key={p.code} value={p.code}>{p.name}</SelectItem>)}
        </SelectContent>
      </Select>
      <Button type="submit" size="sm" variant="outline" loading={pending}>Request custom plan</Button>
      {state?.error && <span className="text-[10px] text-destructive">{state.error}</span>}
      {state?.ok && <span className="text-[10px] font-bold text-primary">Custom plan inquiry sent to team</span>}
    </form>
  );
}

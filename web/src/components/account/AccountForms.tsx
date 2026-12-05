'use client';

import * as React from 'react';
import { useActionState } from 'react';
import Link from 'next/link';
import { toggleFavorite, submitReview, openSupportTicket, updateNotificationPrefs, guestCancelBooking } from '@/app/account/account-actions';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Heart, Star } from 'lucide-react';
import { cn } from '@/lib/utils';

function useAction(fn: (prev: unknown, fd: FormData) => Promise<any>) {
  return useActionState(async (_: unknown, fd: FormData) => fn(null, fd), null as any);
}

export function FavoriteButton({ venueId, saved }: { venueId: string; saved: boolean }) {
  const [state, action, pending] = useAction(toggleFavorite);
  const isSaved = state?.ok ? state.saved : saved;
  if (state?.requireAuth) {
    return <Link href="/login" className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border px-3 text-[11px] font-bold text-muted-foreground"><Heart className="size-3.5" /> Sign in to save</Link>;
  }
  return (
    <form action={action as any}>
      <input type="hidden" name="venue_id" value={venueId} />
      <button type="submit" disabled={pending} aria-pressed={isSaved} className={cn('inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-[11px] font-bold transition-colors', isSaved ? 'border-primary/40 bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:text-foreground')}>
        <Heart className={cn('size-3.5', isSaved && 'fill-current')} /> {isSaved ? 'Saved' : 'Save venue'}
      </button>
    </form>
  );
}

export function ReviewForm({ bookingId }: { bookingId: string }) {
  const [state, action, pending] = useAction(submitReview);
  const [rating, setRating] = React.useState(5);
  return (
    <form action={action as any} className="mt-3 space-y-2 rounded-xl border border-border bg-background p-3">
      <input type="hidden" name="booking_id" value={bookingId} />
      <input type="hidden" name="rating" value={rating} />
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" onClick={() => setRating(n)} aria-label={`${n} star`} className="p-0.5">
            <Star className={cn('size-4', n <= rating ? 'fill-lime-400 text-lime-400' : 'text-muted-foreground/40')} />
          </button>
        ))}
        <span className="ml-1 text-[10px] font-bold text-muted-foreground">{rating}/5</span>
      </div>
      <Textarea name="comment" placeholder="How were the turf, lights and facilities?" className="min-h-[70px] text-xs" />
      {state?.error && <p className="text-[10px] font-semibold text-destructive">{state.error}</p>}
      {state?.ok && <p className="text-[10px] font-bold text-primary">Review published</p>}
      <Button type="submit" size="sm" className="h-8 text-[10px]" loading={pending}>Post review</Button>
    </form>
  );
}

export function SupportForm({ venues }: { venues: { id: string; name: string }[] }) {
  const [state, action, pending] = useAction(openSupportTicket);
  return (
    <form action={action as any} className="space-y-3 rounded-2xl border border-border bg-card p-4">
      <div><Label htmlFor="subject">Subject</Label><Input id="subject" name="subject" placeholder="Booking or account issue" required /></div>
      {venues.length > 0 && (
        <div>
          <Label htmlFor="venue_id">Venue (optional)</Label>
          <select id="venue_id" name="venue_id" className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm">
            <option value="">Platform / general</option>
            {venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
        </div>
      )}
      <div><Label htmlFor="message">Message</Label><Textarea id="message" name="message" className="min-h-[100px]" required /></div>
      {state?.error && <p className="text-[11px] font-semibold text-destructive">{state.error}</p>}
      {state?.ok && <p className="text-[11px] font-bold text-primary">Ticket created</p>}
      <Button type="submit" loading={pending}>Open ticket</Button>
    </form>
  );
}

export function NotificationForm({ prefs }: { prefs: { booking_updates: boolean; email_updates: boolean; marketing_consent: boolean } }) {
  const [state, action, pending] = useAction(updateNotificationPrefs);
  const row = (name: keyof typeof prefs, label: string, desc: string) => (
    <label className="flex items-start gap-3 rounded-xl border border-border bg-background p-3">
      <input type="checkbox" name={name} defaultChecked={prefs[name]} className="mt-0.5 size-4 accent-emerald-600" />
      <span>
        <span className="block text-xs font-bold text-foreground">{label}</span>
        <span className="block text-[10px] text-muted-foreground">{desc}</span>
      </span>
    </label>
  );
  return (
    <form action={action as any} className="space-y-2.5 rounded-2xl border border-border bg-card p-4">
      {row('booking_updates', 'Booking updates', 'Booking confirmations and changes (in-app/email where configured).')}
      {row('email_updates', 'Email updates', 'Account and venue updates by email.')}
      {row('marketing_consent', 'Marketing consent', 'Offer and re-engagement messages. Off by default; no sending is configured yet.')}
      {state?.error && <p className="text-[11px] font-semibold text-destructive">{state.error}</p>}
      {state?.ok && <p className="text-[11px] font-bold text-primary">Preferences saved</p>}
      <Button type="submit" size="sm" loading={pending}>Save preferences</Button>
    </form>
  );
}

export function GuestCancelButton({ token }: { token: string }) {
  const [state, action, pending] = useAction(guestCancelBooking);
  if (state?.ok) {
    return <p className="rounded-lg border border-primary/25 bg-primary/10 p-2.5 text-[11px] font-bold text-primary">Booking cancelled. Refund recorded: ₹{(state.refund_paise / 100).toFixed(0)}</p>;
  }
  return (
    <form action={action as any} className="mt-3">
      <input type="hidden" name="token" value={token} />
      {state?.error && <p className="mb-2 text-[10px] font-semibold text-destructive">{state.error}</p>}
      <Button type="submit" size="sm" variant="outline" loading={pending}>Cancel this booking</Button>
    </form>
  );
}

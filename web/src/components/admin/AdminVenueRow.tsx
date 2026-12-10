'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { approveVenueWithTrialAction, setVenueStatusAction, updateVenueSlugAction } from '@/app/admin/admin-actions';
import { StatusBadge } from '@/components/shell/StatusBadge';
import { Globe, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';
import Link from 'next/link';

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

export default function AdminVenueRow({ venue, subscription }: { venue: any; subscription?: any }) {
  const [state, action, pending] = useActionState(async (_: unknown, fd: FormData) => setVenueStatusAction(null, fd), null as any);
  const [trialState, trialAction, trialPending] = useActionState(async (_: unknown, fd: FormData) => approveVenueWithTrialAction(null, fd), null as any);
  const [slugState, slugAction, slugPending] = useActionState(async (_: unknown, fd: FormData) => updateVenueSlugAction(null, fd), null as any);
  const [editingSlug, setEditingSlug] = React.useState(false);

  return (
    <div className="rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary/25">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate font-display text-sm font-bold text-foreground">{venue.name}</p>
            <StatusBadge status={venue.status} />
            {subscription && (
              <>
                <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
                  {subscription.plan}
                </span>
                <StatusBadge status={subscription.status} />
              </>
            )}
          </div>
          <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
            <MapPin className="size-3" /> {venue.locality}, {venue.city} · <span className="font-mono">/t/{venue.slug}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form action={action as any} className="flex flex-wrap items-center gap-1.5" aria-busy={pending}>
            <input type="hidden" name="venue_id" value={venue.id} />
            {['approved', 'rejected', 'suspended'].map((s) => (
              <button
                key={s}
                type="submit"
                name="status"
                value={s}
                disabled={pending || venue.status === s}
                aria-label={`Set ${venue.name} status to ${s}`}
                className={cn(
                  'h-11 rounded-lg px-3 text-[10px] font-black uppercase tracking-[0.1em] transition-all disabled:opacity-40',
                  focusRing,
                  s === 'approved'
                    ? 'bg-primary text-primary-foreground hover:brightness-110'
                    : s === 'rejected'
                      ? 'bg-destructive/10 text-destructive hover:bg-destructive hover:text-white'
                      : 'border border-destructive/30 text-destructive hover:bg-destructive/10'
                )}
              >
                {s}
              </button>
            ))}
            {pending && <span role="status" className="text-[10px] font-semibold text-muted-foreground">Saving</span>}
          </form>
          {venue.status !== 'approved' || subscription?.status !== 'active' ? (
            <form action={trialAction as any} aria-busy={trialPending}>
              <input type="hidden" name="venue_id" value={venue.id} />
              <input type="hidden" name="trial_days" value="30" />
              <button
                type="submit"
                disabled={trialPending}
                className={cn(
                  'h-11 rounded-lg border border-primary/40 bg-primary/10 px-3 text-[10px] font-black uppercase tracking-[0.08em] text-primary transition-colors hover:bg-primary hover:text-primary-foreground disabled:opacity-40',
                  focusRing
                )}
              >
                {trialPending ? 'Activating...' : 'Approve + 30d Trial'}
              </button>
            </form>
          ) : null}
          {trialState?.error && <span className="text-[10px] font-semibold text-destructive">{trialState.error}</span>}
          {state?.error && <span className="text-[10px] font-semibold text-destructive">{state.error}</span>}
          <button
            type="button"
            onClick={() => setEditingSlug((v) => !v)}
            className={cn('inline-flex min-h-11 items-center gap-1 px-2 text-[11px] font-bold text-muted-foreground transition-colors hover:text-primary', focusRing)}
          >
            <Globe className="size-3.5" aria-hidden /> Subdomain
          </button>
          <Link href={`/t/${venue.slug}`} className={cn('inline-flex min-h-11 items-center px-2 text-[11px] font-bold text-muted-foreground transition-colors hover:text-primary', focusRing)}>
            View page
          </Link>
          <Link href={`/platform-admin/subscriptions?venue=${venue.id}`} className={cn('inline-flex min-h-11 items-center px-2 text-[11px] font-bold text-muted-foreground transition-colors hover:text-primary', focusRing)}>
            Billing
          </Link>
        </div>
      </div>
      {editingSlug && (
        <form action={slugAction as any} className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/40 p-3" aria-busy={slugPending}>
          <input type="hidden" name="venue_id" value={venue.id} />
          <label className="sr-only" htmlFor={`slug-${venue.id}`}>New subdomain slug</label>
          <input
            id={`slug-${venue.id}`}
            name="slug"
            defaultValue={venue.slug}
            placeholder="new-subdomain"
            required
            className="h-10 min-w-[180px] flex-1 rounded-md border border-border bg-background px-3 font-mono text-xs text-foreground"
          />
          <label className="sr-only" htmlFor={`reason-${venue.id}`}>Support reason</label>
          <input
            id={`reason-${venue.id}`}
            name="reason"
            placeholder="Support ticket / reason (optional)"
            className="h-10 min-w-[200px] flex-1 rounded-md border border-border bg-background px-3 text-xs text-foreground"
          />
          <button
            type="submit"
            disabled={slugPending}
            className={cn('h-10 rounded-md bg-primary px-3.5 text-xs font-bold text-primary-foreground hover:brightness-110 disabled:opacity-50', focusRing)}
          >
            {slugPending ? 'Updating...' : 'Update subdomain'}
          </button>
          {slugState?.ok && <span className="text-[11px] font-semibold text-primary">Subdomain updated.</span>}
          {slugState?.error && <span role="alert" className="text-[11px] font-semibold text-destructive">{slugState.error}</span>}
        </form>
      )}
      {state?.error && <p role="alert" className="mt-2 text-[11px] font-semibold text-destructive">{state.error}</p>}
    </div>
  );
}

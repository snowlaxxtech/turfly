'use client';

import React, { useActionState } from 'react';
import { submitVenueForReview } from '@/app/owner/venue-actions';
import { Loader2 } from 'lucide-react';
import Link from 'next/link';

export default function SubmitForReview({ venueId, slug, status }: { venueId: string; slug: string; status: string }) {
  const [state, action, pending] = useActionState(async (_: unknown, fd: FormData) => submitVenueForReview(null, fd), null as any);

  if (status === 'approved') {
    return (
      <div className="p-5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200">
        This venue is approved and publicly visible. <Link href={`/t/${slug}`} className="font-bold underline">View page</Link>
      </div>
    );
  }

  return (
    <form action={action as any} className="p-5 rounded-2xl bg-card border border-border space-y-2">
      <input type="hidden" name="venue_id" value={venueId} />
      <h2 className="font-black font-display text-foreground text-sm">Submit for review</h2>
      <p className="text-xs text-muted-foreground">The BookTurfly team checks address, photos and schedules. Current status: <strong>{status.replace(/_/g, ' ')}</strong></p>
      {state?.error && <p className="text-xs text-rose-600 font-semibold">{state.error}</p>}
      {state?.ok && <p className="text-xs text-emerald-600 font-bold">Submitted  -  expect a review response by email.</p>}
      <button type="submit" disabled={pending} className="px-5 py-2.5 rounded-xl bg-primary text-white text-xs font-black flex items-center gap-2 disabled:opacity-50">
        {pending && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Submit for review
      </button>
    </form>
  );
}

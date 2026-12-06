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

  if (status === 'pending_review' || state?.ok) {
    return (
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.07] p-5 text-xs text-amber-900 dark:text-amber-200 space-y-1.5">
        <p className="font-display text-sm font-bold text-foreground">
          Your venue is under review
        </p>
        <p className="leading-relaxed">
          Thank you for submitting. Our BookTurfly team is checking your address, photos, and court schedule and will approve your venue shortly. You can keep using your dashboard, setting up pricing, and connecting Razorpay payouts in the meantime.
        </p>
      </div>
    );
  }

  return (
    <form action={action as any} className="p-5 rounded-2xl bg-card border border-border space-y-2">
      <input type="hidden" name="venue_id" value={venueId} />
      <h2 className="font-black font-display text-foreground text-sm">Submit for review</h2>
      <p className="text-xs text-muted-foreground">The BookTurfly team checks address, photos and schedules before approving your public booking link. Current status: <strong>{status.replace(/_/g, ' ')}</strong></p>
      {state?.error && <p className="text-xs text-rose-600 font-semibold">{state.error}</p>}
      <button type="submit" disabled={pending} className="min-h-11 px-5 py-2.5 rounded-xl bg-primary text-white text-xs font-black flex items-center gap-2 disabled:opacity-50">
        {pending && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Submit for review
      </button>
    </form>
  );
}

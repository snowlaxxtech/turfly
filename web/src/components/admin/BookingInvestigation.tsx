'use client';

import React, { useActionState } from 'react';
import { updateBookingStatusAction } from '@/app/admin/admin-actions';

export default function BookingInvestigation({ bookings }: { bookings: any[] }) {
  if (bookings.length === 0) return <p className="text-xs text-muted-foreground">No bookings yet.</p>;
  return (
    <div className="space-y-2">
      {bookings.map((b) => (
        <div key={b.id} className="p-3 rounded-xl bg-card border border-border flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <strong className="font-mono text-primary">{b.public_code}</strong>
            <span className="text-muted-foreground"> · {b.venues?.name} · ₹{(b.total_amount_paise / 100).toFixed(0)}</span>
            <span className="block text-[10px] text-muted-foreground">{b.customer_name} · {new Date(b.starts_at).toLocaleString('en-IN')} · {b.status.replace(/_/g, ' ')}</span>
          </div>
          <StatusForm bookingId={b.id} current={b.status} />
        </div>
      ))}
    </div>
  );
}

function StatusForm({ bookingId, current }: { bookingId: string; current: string }) {
  const [state, action, pending] = useActionState(async (_: unknown, fd: FormData) => updateBookingStatusAction(null, fd), null as any);
  return (
    <form action={action as any} className="flex gap-1 items-center">
      <input type="hidden" name="booking_id" value={bookingId} />
      <select name="status" defaultValue={current} className="px-2 py-1.5 rounded-lg text-[10px] border border-border bg-background">
        {['confirmed', 'checked_in', 'completed', 'cancelled_by_venue', 'no_show'].map((s) => (
          <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
        ))}
      </select>
      <button type="submit" disabled={pending} className="px-2 py-1.5 rounded-lg text-[10px] font-black bg-slate-900 dark:bg-slate-700 text-white disabled:opacity-40">
        {pending ? '…' : 'Set'}
      </button>
      {state?.error && <span className="text-[10px] text-rose-600">{state.error}</span>}
    </form>
  );
}

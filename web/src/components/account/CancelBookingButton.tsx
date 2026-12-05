'use client';

import * as React from 'react';
import { useActionState, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { cancelBookingAction } from '@/app/account/account-actions';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/input';

export default function CancelBookingButton({ bookingId }: { bookingId: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(cancelBookingAction, null as any);

  React.useEffect(() => {
    if (state?.ok) setOpen(false);
  }, [state?.ok]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" className="text-[11px] font-bold text-destructive transition-opacity hover:opacity-80">
          Cancel booking
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel this booking?</DialogTitle>
          <DialogDescription>
            Refund eligibility follows the venue&apos;s cancellation policy. This cannot be undone.
          </DialogDescription>
        </DialogHeader>

        {state?.error && (
          <p className="flex items-start gap-1.5 rounded-lg border border-destructive/25 bg-destructive/10 p-2.5 text-xs font-semibold text-destructive">
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" /> {state.error}
          </p>
        )}
        {state?.ok && (
          <p className="rounded-lg border border-primary/25 bg-primary/10 p-2.5 text-xs font-bold text-primary">
            Cancelled. Refund recorded: ₹{(state.refund / 100).toFixed(0)}
          </p>
        )}

        <form action={action as any} className="space-y-3">
          <input type="hidden" name="booking_id" value={bookingId} />
          <Textarea name="reason" placeholder="Reason (optional)" className="min-h-[72px]" />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Keep booking</Button>
            <Button type="submit" variant="destructive" loading={pending}>
              {state?.ok ? 'Done' : 'Confirm cancellation'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

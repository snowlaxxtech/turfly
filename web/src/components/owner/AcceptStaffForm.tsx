'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { acceptStaffInvite } from '@/app/owner/owner-actions';
import { Button } from '@/components/ui/Button';
import Link from 'next/link';

export default function AcceptStaffForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(async (_: unknown, fd: FormData) => acceptStaffInvite(null, fd), null as any);
  return (
    <form action={action as any} className="space-y-3">
      <input type="hidden" name="token" value={token} />
      {state?.error && <p className="text-xs font-semibold text-destructive">{state.error}</p>}
      {state?.ok && (
        <p className="rounded-lg border border-primary/25 bg-primary/10 p-2.5 text-xs font-bold text-primary">
          Invitation accepted. You now have staff access to the venue.
        </p>
      )}
      <Button type="submit" loading={pending} className="w-full">Accept invitation</Button>
      {state?.ok && (
        <Link href="/owner/dashboard" className="block text-center text-[11px] font-bold text-primary hover:underline">Go to owner console →</Link>
      )}
    </form>
  );
}

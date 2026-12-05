'use client';

import { useActionState } from 'react';
import { setPaymentAccountStatus, type PaymentAccountActionResult } from '@/app/platform-admin/payments/actions';
import { Button } from '@/components/ui/Button';

export function PaymentAccountActions({ accountId }: { accountId: string }) {
  const [state, action, pending] = useActionState<PaymentAccountActionResult | null, FormData>(
    setPaymentAccountStatus,
    null
  );

  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="account_id" value={accountId} />
      <Button type="submit" name="decision" value="approve" size="sm" loading={pending}>
        Approve
      </Button>
      <Button type="submit" name="decision" value="reject" size="sm" variant="outline" disabled={pending}>
        Reject
      </Button>
      {state?.error && <span className="text-[10px] font-semibold text-destructive">{state.error}</span>}
      {state?.ok && <span className="text-[10px] font-semibold text-primary">Saved</span>}
    </form>
  );
}

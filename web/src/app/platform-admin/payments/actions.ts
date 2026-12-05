'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';

export interface PaymentAccountActionResult {
  ok?: boolean;
  error?: string;
}

const schema = z.object({
  account_id: z.string().uuid(),
  decision: z.enum(['approve', 'reject']),
});

export async function setPaymentAccountStatus(
  _prev: PaymentAccountActionResult | null,
  formData: FormData
): Promise<PaymentAccountActionResult> {
  const parsed = schema.safeParse({
    account_id: String(formData.get('account_id') || ''),
    decision: String(formData.get('decision') || ''),
  });
  if (!parsed.success) return { error: 'Invalid payment account request.' };

  const supabase = await supabaseServerActionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Sign in again.' };

  const approve = parsed.data.decision === 'approve';
  const { error } = await supabase.rpc('admin_set_venue_payment_account_status', {
    p_account_id: parsed.data.account_id,
    p_kyc_status: approve ? 'verified' : 'rejected',
    p_account_status: approve ? 'active' : 'rejected',
  });

  if (error) {
    const message = (error.message || '').toLowerCase();
    if (message.includes('not_authorized')) return { error: 'Platform admin access is required.' };
    if (message.includes('account_not_found')) return { error: 'That account no longer exists.' };
    return { error: 'The payment account status could not be changed.' };
  }

  revalidatePath('/platform-admin/payments');
  return { ok: true };
}

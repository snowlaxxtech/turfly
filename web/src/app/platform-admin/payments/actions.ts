'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';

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

  if (approve && isServiceRoleConfigured()) {
    try {
      const admin = supabaseAdminClient();
      const { data: acct } = await admin
        .from('venue_payment_accounts')
        .select('venue_id, provider')
        .eq('id', parsed.data.account_id)
        .maybeSingle();
      const venueId = (acct as { venue_id?: string; provider?: string } | null)?.venue_id;
      const provider = (acct as { venue_id?: string; provider?: string } | null)?.provider;
      if (venueId && provider === 'upi_qr') {
        await admin
          .from('venues')
          .update({ payment_policy: 'advance_online' } as never)
          .eq('id', venueId)
          .or('payment_policy.is.null,payment_policy.eq.pay_at_venue');
        revalidatePath(`/owner/venues/${venueId}/payments`);
        revalidatePath(`/owner/venues/${venueId}/payments/setup`);
      }
    } catch {
      /* non-fatal: account is already approved */
    }
  }

  revalidatePath('/platform-admin/payments');
  return { ok: true };
}

'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerActionClient } from '@/lib/supabase/clients';

export interface PaymentSetupResult {
  ok?: boolean;
  error?: string;
  pending?: boolean;
}

const schema = z.object({
  venue_id: z.string().uuid(),
  upi_vpa: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{2,256}@[a-z]{2,64}$/, 'Enter a valid UPI ID, for example venue@bank.'),
  upi_payee_name: z.string().trim().min(2).max(100),
});

export async function saveOwnerUpiAccount(
  _prev: PaymentSetupResult | null,
  formData: FormData
): Promise<PaymentSetupResult> {
  const parsed = schema.safeParse({
    venue_id: String(formData.get('venue_id') || ''),
    upi_vpa: String(formData.get('upi_vpa') || ''),
    upi_payee_name: String(formData.get('upi_payee_name') || ''),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Check the UPI details.' };
  }

  const { role } = await requireVenueAccess(
    parsed.data.venue_id,
    `/owner/venues/${parsed.data.venue_id}/payments/setup`
  );
  if (role !== 'owner') {
    return { error: 'Only the venue owner can change the payment account.' };
  }

  const supabase = await supabaseServerActionClient();
  const { error } = await supabase.from('venue_payment_accounts').upsert(
    {
      venue_id: parsed.data.venue_id,
      provider: 'upi_qr',
      provider_account_id: parsed.data.upi_vpa,
      upi_vpa: parsed.data.upi_vpa,
      upi_payee_name: parsed.data.upi_payee_name,
      is_default: true,
    },
    { onConflict: 'venue_id,provider' }
  );

  if (error) {
    return { error: 'The payment account could not be saved. Try again.' };
  }

  revalidatePath(`/owner/venues/${parsed.data.venue_id}/payments`);
  revalidatePath(`/owner/venues/${parsed.data.venue_id}/payments/setup`);
  revalidatePath(`/owner/venues/${parsed.data.venue_id}/website`);

  return { ok: true, pending: true };
}

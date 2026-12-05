'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';

export async function saveBusinessProfile(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in first.' };

  const parsed = z
    .object({
      business_name: z.string().min(2).max(120),
      business_type: z.string().max(60).optional(),
      phone: z.string().optional(),
      billing_email: z.string().email().optional().or(z.literal('')),
    })
    .safeParse({
      business_name: String(formData.get('business_name') || '').trim(),
      business_type: String(formData.get('business_type') || '') || undefined,
      phone: String(formData.get('phone') || '').replace(/\D/g, ''),
      billing_email: String(formData.get('billing_email') || ''),
    });
  if (!parsed.success) return { error: 'Enter a business name and a valid email/phone.' };

  const phone = parsed.data.phone && parsed.data.phone.length === 10 ? `+91${parsed.data.phone}` : null;
  const { error } = await supabase.from('owner_accounts').upsert(
    {
      user_id: auth.user.id,
      business_name: parsed.data.business_name,
      business_type: parsed.data.business_type || null,
      billing_email: parsed.data.billing_email || null,
      phone,
      updated_at: new Date().toISOString(),
    } as never,
    { onConflict: 'user_id' }
  );
  if (error) return { error: error.message };

  await supabase.from('profiles').upsert({
    id: auth.user.id,
    full_name: parsed.data.business_name,
    phone,
  });

  revalidatePath('/owner/onboarding');
  return { ok: true };
}

export async function acceptStaffInvite(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const token = z.string().min(20).safeParse(String(formData.get('token') || ''));
  if (!token.success) return { error: 'Invalid invitation link.' };
  const res = await supabase.rpc('accept_staff_invitation', { p_lookup_token: token.data });
  if (res.error) {
    return { error: res.error.message.includes('invitation_invalid') ? 'This invitation is invalid or expired.' : res.error.message };
  }
  revalidatePath('/owner/dashboard');
  return { ok: true, venue_id: (res.data as any)?.venue_id };
}

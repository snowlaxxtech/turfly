'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { supabaseServerActionClient } from '@/lib/supabase/clients';

export async function claimPrebuiltVenueAction(formData: FormData): Promise<void> {
  const token = String(formData.get('token') || '').trim();
  if (token.length < 24) {
    redirect('/owner/dashboard');
  }

  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    redirect(`/login?next=${encodeURIComponent(`/claim/${token}`)}`);
  }

  const { data, error } = await supabase.rpc('claim_prebuilt_venue', { p_token: token });
  if (error || !data) {
    redirect(`/claim/${encodeURIComponent(token)}?error=${encodeURIComponent(error?.message || 'claim_failed')}`);
  }

  const res = data as { venue_id?: string; slug?: string };
  revalidatePath('/owner/dashboard');
  if (res.venue_id) {
    redirect(`/owner/venues/${res.venue_id}/calendar?claimed=1`);
  }
  redirect('/owner/dashboard');
}

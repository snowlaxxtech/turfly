import 'server-only';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';

export interface VenueUpiMerchant {
  accountId: string;
  vpa: string;
  payeeName: string;
}

export function ownerUpiQrEnabled(): boolean {
  return process.env.PAYMENT_MODE !== 'disabled';
}

export async function getVenueUpiMerchant(venueId: string): Promise<VenueUpiMerchant | null> {
  if (!ownerUpiQrEnabled() || !isServiceRoleConfigured()) return null;
  try {
    const admin = supabaseAdminClient();
    const { data } = await admin
      .from('venue_payment_accounts')
      .select('id, upi_vpa, upi_payee_name')
      .eq('venue_id', venueId)
      .eq('provider', 'upi_qr')
      .eq('kyc_status', 'verified')
      .eq('account_status', 'active')
      .not('upi_vpa', 'is', null)
      .not('upi_payee_name', 'is', null)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    const row = data as { id?: string; upi_vpa?: string | null; upi_payee_name?: string | null } | null;
    if (!row?.id || !row.upi_vpa || !row.upi_payee_name) return null;
    return {
      accountId: row.id,
      vpa: row.upi_vpa,
      payeeName: row.upi_payee_name,
    };
  } catch {
    return null;
  }
}

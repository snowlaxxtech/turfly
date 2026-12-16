'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { rateLimit } from '@/lib/ratelimit';

export interface RescueActionResult {
  ok?: boolean;
  message?: string;
  error?: string;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Aal2AdminContext =
  | { ok: true; userId: string }
  | { ok: false; error: string };

/**
 * Re-validates session, platform_admin membership in Postgres, AND AAL2 MFA
 * assurance level before executing any founder rescue mutation.
 */
async function requireAal2PlatformAdmin(): Promise<Aal2AdminContext> {
  if (!isServiceRoleConfigured()) {
    return { ok: false, error: 'Server service-role configuration is incomplete.' };
  }

  let supabase;
  try {
    supabase = await supabaseServerActionClient();
  } catch {
    return { ok: false, error: 'Supabase session client is unavailable.' };
  }

  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth?.user) {
    return { ok: false, error: 'Sign in again to run platform admin actions.' };
  }

  const { data: role, error: roleError } = await supabase
    .from('platform_roles')
    .select('role')
    .eq('user_id', auth.user.id)
    .eq('role', 'platform_admin')
    .maybeSingle();

  if (roleError || !role) {
    return { ok: false, error: 'Platform admin access is required.' };
  }

  const aal = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal.error || aal.data?.currentLevel !== 'aal2') {
    return {
      ok: false,
      error: 'AAL2 authenticator verification is required. Complete MFA verification in Security first.',
    };
  }

  const limited = rateLimit(`admin:rescue:${auth.user.id}`, 30, 10 * 60_000);
  if (!limited.ok) {
    return { ok: false, error: 'Too many rescue actions in a short window. Wait a moment and retry.' };
  }

  return { ok: true, userId: auth.user.id };
}

const forceConfirmSchema = z.object({
  booking_ref: z.string().trim().min(3, 'Enter a booking code or UUID.').max(80),
  utr_ref: z.string().trim().max(120).optional(),
  reason: z.string().trim().min(4, 'Enter a short reason for the audit log.').max(300),
});

export async function forceConfirmStuckBookingAction(
  _prev: RescueActionResult | null,
  formData: FormData
): Promise<RescueActionResult> {
  const ctx = await requireAal2PlatformAdmin();
  if (!ctx.ok) return { error: ctx.error };

  const parsed = forceConfirmSchema.safeParse({
    booking_ref: String(formData.get('booking_ref') ?? ''),
    utr_ref: String(formData.get('utr_ref') ?? '') || undefined,
    reason: String(formData.get('reason') ?? ''),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid booking rescue payload.' };
  }

  const admin = supabaseAdminClient();
  const ref = parsed.data.booking_ref;
  const bookingQuery = admin
    .from('bookings')
    .select('id, public_code, venue_id, status, payment_status, payment_transaction_id');

  const { data: booking, error: lookupError } = UUID_RE.test(ref)
    ? await bookingQuery.eq('id', ref).maybeSingle()
    : await bookingQuery.ilike('public_code', ref).maybeSingle();

  if (lookupError || !booking) {
    return { error: `No booking found matching "${ref}".` };
  }

  const row = booking as {
    id: string;
    public_code: string;
    venue_id: string;
    status: string;
    payment_status: string;
    payment_transaction_id: string | null;
  };

  if (!['held', 'pending_payment', 'expired', 'confirmed'].includes(row.status)) {
    return {
      error: `Booking ${row.public_code} is in "${row.status}" state and cannot be force-confirmed.`,
    };
  }

  const now = new Date().toISOString();
  const nextTxnId = parsed.data.utr_ref || row.payment_transaction_id || null;

  const { error: updateError } = await admin
    .from('bookings')
    .update({
      status: 'confirmed',
      payment_status: 'paid',
      payment_transaction_id: nextTxnId,
      updated_at: now,
    })
    .eq('id', row.id);

  if (updateError) {
    if (updateError.code === '23P01') {
      return {
        error: `Cannot force-confirm ${row.public_code}: another active booking now holds that exact court slot.`,
      };
    }
    return { error: 'Could not update booking status in Postgres.' };
  }

  await admin
    .from('venue_pg_transactions')
    .update({
      status: 'captured',
      provider_transaction_id: nextTxnId ?? undefined,
      raw_status_code: 'ADMIN_FORCE_CONFIRMED',
      updated_at: now,
    })
    .eq('booking_id', row.id)
    .in('status', ['created', 'pending', 'failed', 'expired']);

  await admin.from('audit_logs').insert({
    actor: ctx.userId,
    action: 'admin.booking_force_confirmed',
    entity: 'bookings',
    entity_id: row.id,
    venue_id: row.venue_id,
    metadata: {
      public_code: row.public_code,
      previous_status: row.status,
      previous_payment_status: row.payment_status,
      utr_ref: parsed.data.utr_ref || null,
      reason: parsed.data.reason,
    },
  });

  revalidatePath('/platform-admin/payments');
  return {
    ok: true,
    message: `Booking ${row.public_code} is now confirmed and marked paid (logged to audit_logs).`,
  };
}

const switchGatewaySchema = z.object({
  venue_id: z.string().uuid(),
  mode: z.enum(['PAY_AT_VENUE_FALLBACK', 'PHONEPE', 'PAYTM', 'RAZORPAY']),
  reason: z.string().trim().max(300).optional(),
});

export async function switchVenuePaymentModeAction(
  _prev: RescueActionResult | null,
  formData: FormData
): Promise<RescueActionResult> {
  const ctx = await requireAal2PlatformAdmin();
  if (!ctx.ok) return { error: ctx.error };

  const parsed = switchGatewaySchema.safeParse({
    venue_id: String(formData.get('venue_id') ?? ''),
    mode: String(formData.get('mode') ?? ''),
    reason: String(formData.get('reason') ?? '') || undefined,
  });
  if (!parsed.success) {
    return { error: 'Invalid venue gateway switch request.' };
  }

  const admin = supabaseAdminClient();
  const now = new Date().toISOString();
  const { venue_id: venueId, mode } = parsed.data;
  const reason = parsed.data.reason || `Founder rescue console switch to ${mode}`;

  if (mode === 'PAY_AT_VENUE_FALLBACK') {
    const [{ error: venueErr }] = await Promise.all([
      admin
        .from('venues')
        .update({
          payment_policy: 'pay_at_venue',
          pg_is_verified: false,
          updated_at: now,
        })
        .eq('id', venueId),
      admin
        .from('venue_pg_credentials')
        .update({
          is_verified: false,
          last_error: `Paused by platform admin: ${reason}`,
          updated_at: now,
        })
        .eq('venue_id', venueId),
    ]);

    if (venueErr) {
      return { error: 'Could not switch venue to Pay at Venue fallback.' };
    }
  } else {
    const { data: cred } = await admin
      .from('venue_pg_credentials')
      .select('provider, is_verified')
      .eq('venue_id', venueId)
      .maybeSingle();

    const matchedVerified =
      Boolean(cred) &&
      (cred as { provider?: string; is_verified?: boolean }).provider === mode &&
      Boolean((cred as { is_verified?: boolean }).is_verified);

    const { error: venueErr } = await admin
      .from('venues')
      .update({
        payment_provider: mode,
        pg_is_verified: mode === 'RAZORPAY' ? false : matchedVerified,
        updated_at: now,
      })
      .eq('id', venueId);

    if (venueErr) {
      return { error: `Could not update venue payment provider to ${mode}.` };
    }
  }

  await admin.from('audit_logs').insert({
    actor: ctx.userId,
    action: 'admin.venue_gateway_switched',
    entity: 'venues',
    entity_id: venueId,
    venue_id: venueId,
    metadata: {
      mode,
      reason,
    },
  });

  revalidatePath('/platform-admin/payments');
  return {
    ok: true,
    message:
      mode === 'PAY_AT_VENUE_FALLBACK'
        ? 'Venue switched to Pay at Venue fallback (logged to audit_logs).'
        : `Venue payment provider set to ${mode} (logged to audit_logs).`,
  };
}

const activatePhonePeSubMerchantSchema = z.object({
  venue_id: z.string().uuid(),
  sub_merchant_id: z.string().trim().min(3, 'Enter the PhonePe Sub-Merchant MID.').max(120),
  environment: z.enum(['production', 'sandbox']).default('production'),
});

export async function activatePhonePeSubMerchantAction(
  _prev: RescueActionResult | null,
  formData: FormData
): Promise<RescueActionResult> {
  const ctx = await requireAal2PlatformAdmin();
  if (!ctx.ok) return { error: ctx.error };

  const parsed = activatePhonePeSubMerchantSchema.safeParse({
    venue_id: String(formData.get('venue_id') ?? ''),
    sub_merchant_id: String(formData.get('sub_merchant_id') ?? ''),
    environment: String(formData.get('environment') ?? 'production') || 'production',
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || 'Invalid PhonePe sub-merchant activation payload.' };
  }

  const admin = supabaseAdminClient();
  const now = new Date().toISOString();
  const { venue_id: venueId, sub_merchant_id: subMid, environment } = parsed.data;

  await Promise.all([
    admin.from('sub_merchant_phonepe_accounts').upsert(
      {
        venue_id: venueId,
        sub_merchant_id: subMid,
        legal_business_name: `Venue ${venueId.slice(0, 8)}`,
        onboarding_status: 'activated',
        approved_by: ctx.userId,
        activated_at: now,
        updated_at: now,
      },
      { onConflict: 'venue_id' }
    ),
    admin.from('venue_pg_credentials').upsert(
      {
        venue_id: venueId,
        provider: 'PHONEPE',
        merchant_id: subMid,
        secret_key_encrypted: '',
        salt_index: '1',
        client_id: null,
        client_version: '1',
        onboarding_mode: 'partner_submerchant',
        checkout_flow: 'standard_v2',
        environment,
        is_verified: true,
        last_verified_at: now,
        last_error: null,
        updated_by: ctx.userId,
        updated_at: now,
      },
      { onConflict: 'venue_id' }
    ),
    admin
      .from('venues')
      .update({
        payment_provider: 'PHONEPE',
        pg_is_verified: true,
        updated_at: now,
      })
      .eq('id', venueId),
  ]);

  await admin.from('audit_logs').insert({
    actor: ctx.userId,
    action: 'admin.phonepe_submerchant_activated',
    entity: 'sub_merchant_phonepe_accounts',
    entity_id: venueId,
    venue_id: venueId,
    metadata: {
      sub_merchant_id: subMid,
      environment,
    },
  });

  revalidatePath('/platform-admin/payments');
  return {
    ok: true,
    message: `PhonePe PG Sub-Merchant MID (${subMid}) activated for venue.`,
  };
}

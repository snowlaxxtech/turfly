'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { syncOnboardingDraftPayloadToVenue } from '@/lib/onboarding/sync-draft';
import { isSlugValid } from '@/lib/slug';

async function adminContext() {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) redirect('/owner/login?next=/platform-admin/overview');
  const { data: roles } = await supabase.from('platform_roles').select('role').eq('user_id', auth.user.id);
  if (!roles?.some((r: any) => r.role === 'platform_admin')) return null;
  const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assuranceError || assurance?.currentLevel !== 'aal2') return null;
  return { supabase, userId: auth.user.id };
}

async function syncPendingDraftBeforeApproval(venueId: string) {
  if (!isServiceRoleConfigured()) return;
  const admin = supabaseAdminClient();
  const { data: draft } = await admin
    .from('venue_onboarding_drafts')
    .select('id, payload, status')
    .eq('venue_id', venueId)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!draft || !(draft as any).payload) return;
  const synced = await syncOnboardingDraftPayloadToVenue(admin as any, venueId, (draft as any).payload, {
    onlyIfMissing: true,
    includeBranding: true,
  });
  if (synced.ok && (draft as any).status === 'in_progress') {
    await admin
      .from('venue_onboarding_drafts')
      .update({ status: 'submitted', updated_at: new Date().toISOString() } as never)
      .eq('id', (draft as any).id);
  }
}

export async function setVenueStatusAction(prev: unknown, formData: FormData) {
  const ctx = await adminContext();
  if (!ctx) return { error: 'Admin access required.' };
  const venueId = z.string().uuid().safeParse(String(formData.get('venue_id') || ''));
  const status = z.enum(['approved', 'rejected', 'suspended', 'pending_review']).safeParse(String(formData.get('status') || ''));
  if (!venueId.success || !status.success) return { error: 'Invalid input.' };

  if (status.data === 'approved') {
    await syncPendingDraftBeforeApproval(venueId.data);
  }
  const { error } = await ctx.supabase.rpc('admin_set_venue_status', { p_venue_id: venueId.data, p_status: status.data });
  if (error) return { error: error.message };
  revalidateTag('public-venues');
  revalidatePath('/platform-admin/venues');
  revalidatePath('/platform-admin/approvals');
  return { ok: true };
}

export async function approveVenueWithTrialAction(prev: unknown, formData: FormData) {
  const ctx = await adminContext();
  if (!ctx) return { error: 'Admin access required.' };
  const venueId = z.string().uuid().safeParse(String(formData.get('venue_id') || ''));
  const daysRaw = Number(formData.get('trial_days') || 30);
  const trialDays = Number.isFinite(daysRaw) ? Math.min(90, Math.max(7, Math.round(daysRaw))) : 30;
  if (!venueId.success) return { error: 'Invalid venue ID.' };

  await syncPendingDraftBeforeApproval(venueId.data);
  const { error: statusError } = await ctx.supabase.rpc('admin_set_venue_status', {
    p_venue_id: venueId.data,
    p_status: 'approved',
  });
  if (statusError) return { error: statusError.message };

  const periodEnd = new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000).toISOString();
  const { error: subError } = await ctx.supabase.rpc('admin_set_subscription', {
    p_venue_id: venueId.data,
    p_plan: 'starter',
    p_status: 'trialing',
    p_period_end: periodEnd,
  });
  if (subError) return { error: subError.message };

  revalidateTag('public-venues');
  revalidatePath('/platform-admin/venues');
  revalidatePath('/platform-admin/approvals');
  revalidatePath('/platform-admin/subscriptions');
  return { ok: true };
}

export async function updateVenueSlugAction(prev: unknown, formData: FormData) {
  const ctx = await adminContext();
  if (!ctx) return { error: 'Platform admin MFA access required.' };
  const venueId = z.string().uuid().safeParse(String(formData.get('venue_id') || ''));
  const normalizedSlug = String(formData.get('slug') || '').trim().toLowerCase();
  const reason = String(formData.get('reason') || '').trim().slice(0, 240);
  if (!venueId.success) return { error: 'Invalid venue ID.' };
  if (!isSlugValid(normalizedSlug)) {
    return { error: 'Use 3-60 lowercase letters, numbers, or single hyphens. Reserved names are not allowed.' };
  }

  const { error } = await ctx.supabase.rpc('admin_update_venue_slug', {
    p_venue_id: venueId.data,
    p_new_slug: normalizedSlug,
    p_reason: reason || null,
  });
  if (error) {
    if (error.message.includes('slug_taken')) return { error: 'That subdomain is already used by another venue.' };
    return { error: error.message };
  }

  revalidatePath('/platform-admin/venues');
  revalidatePath(`/t/${normalizedSlug}`);
  return { ok: true, slug: normalizedSlug };
}

export async function setSubscriptionAction(prev: unknown, formData: FormData) {
  const ctx = await adminContext();
  if (!ctx) return { error: 'Admin access required.' };
  const venueId = z.string().uuid().safeParse(String(formData.get('venue_id') || ''));
  const plan = z.string().min(2).max(40).safeParse(String(formData.get('plan') || ''));
  const status = z.enum(['trialing', 'active', 'past_due', 'grace', 'suspended', 'cancelled', 'expired']).safeParse(String(formData.get('status') || ''));
  if (!venueId.success || !plan.success || !status.success) return { error: 'Invalid input.' };

  const { error } = await ctx.supabase.rpc('admin_set_subscription', {
    p_venue_id: venueId.data,
    p_plan: plan.data,
    p_status: status.data,
    p_period_end: null,
  });
  if (error) return { error: error.message };
  revalidatePath('/platform-admin/subscriptions');
  return { ok: true };
}

export async function updateBookingStatusAction(prev: unknown, formData: FormData) {
  const ctx = await adminContext();
  if (!ctx) return { error: 'Admin access required.' };
  const bookingId = z.string().uuid().safeParse(String(formData.get('booking_id') || ''));
  const status = z.enum(['confirmed', 'cancelled_by_venue', 'checked_in', 'completed', 'no_show', 'expired']).safeParse(String(formData.get('status') || ''));
  if (!bookingId.success || !status.success) return { error: 'Invalid input.' };
  const { error } = await ctx.supabase.rpc('admin_set_booking_status', { p_booking_id: bookingId.data, p_status: status.data });
  if (error) return { error: error.message };
  revalidatePath('/platform-admin/support');
  return { ok: true };
}

export async function setOwnerStatusAction(prev: unknown, formData: FormData) {
  const ctx = await adminContext();
  if (!ctx) return { error: 'Admin access required.' };
  const userId = z.string().uuid().safeParse(String(formData.get('user_id') || ''));
  const status = z.enum(['active', 'suspended']).safeParse(String(formData.get('status') || ''));
  if (!userId.success || !status.success) return { error: 'Invalid input.' };
  const { error } = await ctx.supabase.from('owner_accounts').update({ status: status.data, updated_at: new Date().toISOString() }).eq('user_id', userId.data);
  if (error) return { error: error.message };
  await ctx.supabase.from('audit_logs').insert({ actor: ctx.userId, action: 'owner_status_change', entity: 'owner_accounts', entity_id: userId.data, metadata: { status: status.data } });
  revalidatePath('/platform-admin/owners');
  return { ok: true };
}

export async function moderateReviewAction(prev: unknown, formData: FormData) {
  const ctx = await adminContext();
  if (!ctx) return { error: 'Admin access required.' };
  const reviewId = z.string().uuid().safeParse(String(formData.get('review_id') || ''));
  const isPublic = String(formData.get('is_public') || '') === 'true';
  if (!reviewId.success) return { error: 'Invalid input.' };
  const { error } = await ctx.supabase.from('reviews').update({ is_public: isPublic }).eq('id', reviewId.data);
  if (error) return { error: error.message };
  await ctx.supabase.from('audit_logs').insert({ actor: ctx.userId, action: 'moderate_review', entity: 'reviews', entity_id: reviewId.data, metadata: { is_public: isPublic } });
  revalidatePath('/platform-admin/reviews');
  return { ok: true };
}

export async function upsertPlanAction(prev: unknown, formData: FormData) {
  const ctx = await adminContext();
  if (!ctx) return { error: 'Admin access required.' };
  const parsed = z
    .object({
      code: z.string().min(2).max(40).regex(/^[a-z0-9_-]+$/),
      name: z.string().min(2).max(80),
      price: z.number().int().min(0),
      maxVenues: z.number().int().min(0).max(100),
      maxCourts: z.number().int().min(1).max(200),
    })
    .safeParse({
      code: String(formData.get('code') || ''),
      name: String(formData.get('name') || ''),
      price: Math.round(Number(formData.get('price_rupees') || 0) * 100),
      maxVenues: Number(formData.get('max_venues') || 1),
      maxCourts: Number(formData.get('max_courts') || 3),
    });
  if (!parsed.success) return { error: 'Check plan fields (price in â‚¹, limits as integers).' };

  const { error } = await ctx.supabase.rpc('admin_upsert_plan', {
    p_code: parsed.data.code,
    p_name: parsed.data.name,
    p_price_paise: parsed.data.price,
    p_max_venues: parsed.data.maxVenues,
    p_max_courts: parsed.data.maxCourts,
    p_features: {},
    p_is_active: true,
  });
  if (error) return { error: error.message };
  revalidatePath('/platform-admin/plans');
  return { ok: true };
}

export async function setSupportStatusAction(prev: unknown, formData: FormData) {
  const ctx = await adminContext();
  if (!ctx) return { error: 'Admin access required.' };
  const ticketId = z.string().uuid().safeParse(String(formData.get('ticket_id') || ''));
  const status = z.enum(['open', 'waiting', 'resolved', 'closed']).safeParse(String(formData.get('status') || ''));
  const reply = z.string().max(2000).optional().safeParse(String(formData.get('reply') || ''));
  if (!ticketId.success || !status.success) return { error: 'Invalid input.' };
  const { error } = await ctx.supabase.rpc('admin_set_support_status', {
    p_ticket_id: ticketId.data,
    p_status: status.data,
    p_reply: reply.success ? reply.data || null : null,
  });
  if (error) return { error: error.message };
  revalidatePath('/platform-admin/support');
  return { ok: true };
}

export async function updatePlatformSettingsAction(prev: unknown, formData: FormData) {
  const ctx = await adminContext();
  if (!ctx) return { error: 'Admin access required.' };
  const parsed = z.object({
    support_email: z.string().email().optional().or(z.literal('')),
    grace_days: z.number().int().min(0).max(60),
    default_trial_days: z.number().int().min(0).max(90),
    platform_fee_bps: z.number().int().min(0).max(5000),
  }).safeParse({
    support_email: String(formData.get('support_email') || ''),
    grace_days: Number(formData.get('grace_days') || 3),
    default_trial_days: Number(formData.get('default_trial_days') || 0),
    platform_fee_bps: Math.round(Number(formData.get('platform_fee_percent') || 0) * 100),
  });
  if (!parsed.success) return { error: 'Check the settings fields.' };
  const { error } = await ctx.supabase.rpc('admin_update_platform_settings', {
    p_support_email: parsed.data.support_email || null,
    p_grace_days: parsed.data.grace_days,
    p_default_trial_days: parsed.data.default_trial_days,
    p_platform_fee_bps: parsed.data.platform_fee_bps,
  });
  if (error) return { error: error.message };
  revalidatePath('/platform-admin/settings');
  return { ok: true };
}

export async function runSubscriptionLifecycleAction(prev: unknown, formData: FormData) {
  void formData;
  const ctx = await adminContext();
  if (!ctx) return { error: 'Admin access required.' };
  const { data, error } = await ctx.supabase.rpc('run_subscription_lifecycle');
  if (error) return { error: error.message };
  revalidatePath('/platform-admin/subscriptions');
  return { ok: true, result: data };
}

export async function verifyVenueDomainAction(prev: unknown, formData: FormData) {
  const ctx = await adminContext();
  if (!ctx) return { error: 'Admin access required.' };
  const domainId = z.string().uuid().safeParse(String(formData.get('domain_id') || ''));
  const status = z.enum(['verified', 'rejected', 'pending']).safeParse(String(formData.get('status') || ''));
  if (!domainId.success || !status.success) return { error: 'Invalid input.' };

  const { data: domainRow } = await ctx.supabase
    .from('venue_domains')
    .select('domain')
    .eq('id', domainId.data)
    .maybeSingle();

  const { error } = await ctx.supabase.rpc('admin_verify_venue_domain', { p_domain_id: domainId.data, p_status: status.data });
  if (error) return { error: error.message };

  const domainName = typeof (domainRow as { domain?: string } | null)?.domain === 'string'
    ? (domainRow as { domain: string }).domain
    : '';
  if (domainName) {
    const {
      addDomainToVercelProject,
      isVercelDomainsConfigured,
      removeDomainFromVercelProject,
      verifyDomainOnVercelProject,
    } = await import('@/lib/domains/vercel-domains');
    if (isVercelDomainsConfigured()) {
      if (status.data === 'verified') {
        await addDomainToVercelProject(domainName).catch(() => null);
        await verifyDomainOnVercelProject(domainName).catch(() => null);
      } else if (status.data === 'rejected') {
        await removeDomainFromVercelProject(domainName).catch(() => null);
      }
    }
  }

  revalidatePath('/platform-admin/domains');
  return { ok: true };
}

'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { supabaseServerActionClient, type SupabaseClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { rateLimit } from '@/lib/ratelimit';
import { isSlugValid } from '@/lib/slug';
import { safeGoogleReviewUrl } from '@/lib/onboarding/steps';
import {
  buildFiveStepDraftPayload,
  clampFiveStep,
  fiveStepAutosaveMetadata,
  fiveStepDataFromDraft,
  fiveStepProgress,
  mapLegacyStepToFiveStep,
} from '@/lib/onboarding/five-step';
import { isSafePublicImageUrl, safeExternalUrl, safeGoogleMapsUrl, safeSocialUrl } from '@/lib/url-safety';
import { buildDefaultPriceRules, syncOnboardingDraftPayloadToVenue } from '@/lib/onboarding/sync-draft';

const phone10 = z.string().regex(/^[6-9]\d{9}$/);

const businessSchema = z.object({
  owner_name: z.string().min(2).max(80),
  business_name: z.string().min(2).max(120),
  legal_name: z.string().max(160).optional().or(z.literal('')),
  business_type: z.enum(['individual', 'proprietorship', 'partnership', 'llp', 'private_limited', 'other']).default('proprietorship'),
  contact_phone: phone10.or(z.literal('')).optional(),
  language: z.string().min(2).max(20).default('en'),
});

function isBlank(value: unknown): boolean {
  return value === null || value === undefined || (typeof value === 'string' && value.trim() === '');
}

function numericValue(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const parsed = Number(value.trim());
  return Number.isFinite(parsed) ? parsed : value;
}

function optionalCoordinate(min: number, max: number) {
  return z.preprocess((value) => {
    if (isBlank(value)) return undefined;
    return numericValue(value);
  }, z.number().min(min).max(max).optional());
}

function integerField(min: number, max: number) {
  return z.preprocess((value) => {
    if (isBlank(value)) return value;
    return numericValue(value);
  }, z.number().int().min(min).max(max));
}

function optionalIntegerField(min: number, max: number) {
  return z.preprocess((value) => {
    if (isBlank(value)) return undefined;
    return numericValue(value);
  }, z.number().int().min(min).max(max).optional());
}

function optionalIntegerWithDefault(min: number, max: number, fallback: number) {
  return z.preprocess((value) => {
    if (isBlank(value)) return undefined;
    return numericValue(value);
  }, z.number().int().min(min).max(max).optional().default(fallback));
}

const venueSchema = z
  .object({
    venue_name: z.string().min(3).max(120),
    category: z.string().min(2).max(40),
    description: z.string().max(800).optional().default(''),
    established_year: optionalIntegerField(1900, new Date().getFullYear()),
    contact_phone: phone10.or(z.literal('')).optional(),
    website: z.string().max(200).optional(),
    instagram: z.string().max(200).optional(),
    facebook: z.string().max(200).optional(),
    youtube: z.string().max(200).optional(),
    other_social: z.string().max(200).optional(),
    address_line: z.string().min(5).max(300),
    locality: z.string().min(2).max(80),
    city: z.string().min(2).max(80),
    state: z.string().min(2).max(80),
    pincode: z.string().regex(/^\d{6}$/, 'Enter a valid 6-digit Indian PIN code'),
    landmark: z.string().max(160).optional(),
    google_maps_url: z.string().max(2048).optional(),
    google_business_status: z.enum(['yes_verified', 'yes_unverified', 'no', 'not_sure']).optional(),
    google_business_url: z.string().max(2048).optional(),
    google_review_url: z.string().max(2048).optional(),
    lat: optionalCoordinate(-90, 90),
    lng: optionalCoordinate(-180, 180),
    map_confirmed: z.boolean().optional().default(false),
  })
  .superRefine((value, ctx) => {
    if ((value.lat === undefined) !== (value.lng === undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['lat'],
        message: 'Enter both latitude and longitude, or leave both blank.',
      });
    }
  });

const courtSchema = z.object({
  name: z.string().min(1).max(80),
  sport: z.string().min(1).max(40),
  supported_sports: z.array(z.string().min(1).max(40)).min(1).max(12).optional(),
  indoor: z.boolean().optional().default(false),
  surface: z.string().max(80).optional(),
  capacity: optionalIntegerField(1, 100),
  duration: integerField(15, 180),
  buffer_minutes: optionalIntegerWithDefault(0, 60, 0),
  is_active: z.boolean().optional().default(true),
  photo_url: z.string().max(800).optional(),
});

const hourSchema = z.object({
  weekday: z.number().int().min(0).max(6),
  open: z.string().regex(/^\d{2}:\d{2}$/),
  close: z.string().regex(/^\d{2}:\d{2}$/),
  closed: z.boolean().default(false),
});

const declarationsSchema = z
  .object({
    accurate: z.boolean(),
    photo_rights: z.boolean(),
    terms: z.boolean(),
  })
  .refine((value) => value.accurate && value.photo_rights && value.terms, {
    message: 'Accept all declarations before submitting.',
  });

const finalPayloadSchema = z
  .object({
    business: businessSchema,
    venue: venueSchema,
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).min(3).max(60),
    sports: z.array(z.string().min(1).max(40)).min(1).max(12),
    courts: z.array(courtSchema).min(1).max(20),
    hours: z
      .array(hourSchema)
      .length(7)
      .refine((hours) => new Set(hours.map((hour) => hour.weekday)).size === 7, {
        message: 'Opening hours must include each weekday exactly once.',
      }),
    pricing: z.object({
      weekday_paise: integerField(5000, 5_000_000),
      weekend_paise: integerField(5000, 5_000_000),
      duration: integerField(15, 180),
    }),
    assets: z.object({
      cover_image: z.string().min(1).max(800),
      gallery_images: z.array(z.string().max(800)).max(20).default([]),
      logo_url: z.string().max(800).optional(),
      amenities: z.array(z.object({ key: z.string().max(40), label: z.string().max(80), available: z.boolean().default(true) })).max(30).default([]),
    }),
    branding: z.object({
      theme: z.enum(['field-green', 'midnight-arena', 'clean-court']).default('field-green'),
      accent: z.string().regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/).optional().or(z.literal('')),
      sections: z.record(z.string(), z.boolean()).optional(),
      socials: z.record(z.string(), z.string()).optional(),
      seo_title: z.string().max(160).optional(),
      seo_description: z.string().max(300).optional(),
    }),
    policies: z.object({
      cancellation_hours: integerField(0, 72),
      refund_percentage: integerField(0, 100),
      reschedule_hours: integerField(0, 72),
      rain_policy: z.string().max(500).optional(),
      payment_policy: z.enum(['pay_at_venue', 'full_online', 'advance_online']).default('pay_at_venue'),
      advance_percent: optionalIntegerField(1, 100),
    }),
    declarations: declarationsSchema,
  })
  .superRefine((value, ctx) => {
    if (!value.venue.map_confirmed) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['venue', 'map_confirmed'],
        message: 'Confirm the map pin before submitting.',
      });
    }
    if (!value.venue.google_maps_url && (value.venue.lat === undefined || value.venue.lng === undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['venue', 'google_maps_url'],
        message: 'Add a Google Maps link or coordinates before submitting.',
      });
    }
    if (value.policies.payment_policy === 'advance_online' && value.policies.advance_percent === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['policies', 'advance_percent'],
        message: 'Set the advance percentage for advance-online payments.',
      });
    }
  });

function mapDbError(message: string) {
  const map: Record<string, string> = {
    phone_verification_required: 'Verify your mobile number before submitting the venue.',
    venue_incomplete: 'Complete the venue name, address and cover photo before submitting.',
    venue_setup_incomplete: 'Add at least one court, opening hours and a price before submitting.',
    subdomain_not_reserved: 'Reserve your website subdomain before submitting.',
    slug_not_reserved: 'That subdomain is not reserved for this venue.',
    slug_change_requires_admin: 'Once your venue is submitted or live, your subdomain is locked. Contact BookTurfly Support to request a change.',
    phone_not_configured: 'SMS verification is not configured. No code was sent.',
    not_authenticated: 'Sign in again to continue.',
    not_authorized: 'You do not have permission to change this venue.',
    venue_not_found: 'The venue draft could not be found. Refresh and try again.',
  };
  return map[message] || message;
}

async function findDraft(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from('venue_onboarding_drafts')
    .select('id, venue_id, payload, current_step')
    .eq('user_id', userId)
    .eq('status', 'in_progress')
    .maybeSingle();
  return { draft: (data as any) || null, error };
}

async function getOrCreateDraft(supabase: SupabaseClient, userId: string) {
  const existing = await findDraft(supabase, userId);
  if (existing.error) return { error: existing.error.message };
  if (existing.draft) return { draft: existing.draft };

  const inserted = await supabase
    .from('venue_onboarding_drafts')
    .insert({
      user_id: userId,
      current_step: 1,
      payload: fiveStepAutosaveMetadata(1),
      status: 'in_progress',
    } as never)
    .select('id, venue_id, payload, current_step')
    .single();

  if (inserted.error) {
    if ((inserted.error as any).code === '23505') {
      const retry = await findDraft(supabase, userId);
      if (retry.error) return { error: retry.error.message };
      if (retry.draft) return { draft: retry.draft };
    }
    return { error: inserted.error.message };
  }
  return { draft: inserted.data as any };
}

export async function saveOnboardingBusiness(payload: unknown) {
  const parsed = businessSchema.safeParse(payload);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || 'Check the business details.' };
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: 'Sign in first.' };
  const v = parsed.data;
  const phone = v.contact_phone ? `+91${v.contact_phone}` : null;

  const { error: accountError } = await supabase.from('owner_accounts').upsert({
    user_id: auth.user.id,
    business_name: v.business_name,
    business_type: v.business_type,
    billing_email: auth.user.email,
    phone,
    updated_at: new Date().toISOString(),
  } as never, { onConflict: 'user_id' });
  if (accountError) return { error: accountError.message };

  const { error: businessError } = await supabase.from('owner_businesses').upsert({
    user_id: auth.user.id,
    business_name: v.business_name,
    legal_name: v.legal_name || null,
    business_type: v.business_type,
    contact_phone: phone,
    language: v.language,
    updated_at: new Date().toISOString(),
  } as never, { onConflict: 'user_id' });
  if (businessError) return { error: businessError.message };

  const { error: profileError } = await supabase.from('profiles').upsert({ id: auth.user.id, full_name: v.owner_name, phone });
  if (profileError) return { error: profileError.message };

  const draft = await saveDraftPayload(1, { business: v, ...fiveStepAutosaveMetadata(1) });
  if (draft?.error) return { error: draft.error };
  revalidatePath('/owner/onboarding');
  return { ok: true };
}

async function saveDraftPayload(step: number, payload: Record<string, unknown>) {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: 'Sign in first.' };
  if (JSON.stringify(payload).length > 200_000) return { error: 'Draft is too large.' };
  const { data: existing, error: existingError } = await supabase
    .from('venue_onboarding_drafts')
    .select('id, payload, venue_id')
    .eq('user_id', auth.user.id)
    .eq('status', 'in_progress')
    .maybeSingle();
  if (existingError) return { error: existingError.message };
  const merged = { ...((existing as any)?.payload || {}), ...payload };
  if (JSON.stringify(merged).length > 200_000) return { error: 'Draft is too large.' };
  if (existing) {
    const { error } = await supabase
      .from('venue_onboarding_drafts')
      .update({ current_step: Math.min(6, step), payload: merged, updated_at: new Date().toISOString() } as never)
      .eq('id', (existing as any).id);
    if (error) return { error: error.message };
    if ((existing as any).venue_id && step >= 2) {
      const { data: venueStatusRow } = await supabase
        .from('venues')
        .select('status')
        .eq('id', (existing as any).venue_id)
        .maybeSingle();
      if ((venueStatusRow as { status?: string } | null)?.status === 'draft') {
        await syncOnboardingDraftPayloadToVenue(supabase, (existing as any).venue_id, merged, {
          onlyIfMissing: false,
        });
      }
    }
    return { draftId: (existing as any).id, venueId: (existing as any).venue_id, payload: merged };
  }
  const { data, error } = await supabase
    .from('venue_onboarding_drafts')
    .insert({ user_id: auth.user.id, current_step: Math.min(6, step), payload: merged, status: 'in_progress' } as never)
    .select('id')
    .single();
  if (error) {
    if ((error as any).code === '23505') {
      const { data: raced } = await supabase
        .from('venue_onboarding_drafts')
        .select('id, payload, venue_id')
        .eq('user_id', auth.user.id)
        .eq('status', 'in_progress')
        .maybeSingle();
      if (raced) {
        const racedMerged = { ...((raced as any).payload || {}), ...payload };
        if (JSON.stringify(racedMerged).length > 200_000) return { error: 'Draft is too large.' };
        const { error: updateError } = await supabase
          .from('venue_onboarding_drafts')
          .update({ current_step: Math.min(6, step), payload: racedMerged, updated_at: new Date().toISOString() } as never)
          .eq('id', (raced as any).id);
        if (updateError) return { error: updateError.message };
        return { draftId: (raced as any).id, venueId: (raced as any).venue_id, payload: racedMerged };
      }
    }
    return { error: error.message };
  }
  return { draftId: (data as any).id, payload: merged };
}

export async function saveOnboardingDraft(step: number, payload: Record<string, unknown>) {
  const safeStep = Math.max(1, Math.min(8, Math.floor(Number(step) || 1)));
  const fiveStep = mapLegacyStepToFiveStep(safeStep);
  const metadata = fiveStepAutosaveMetadata(fiveStep);
  const res = await saveDraftPayload(Math.min(6, safeStep), {
    ...(payload && typeof payload === 'object' ? payload : {}),
    ...metadata,
    _wizard_step: safeStep,
  });
  if (res?.error) return { error: res.error };
  return {
    ok: true,
    savedAt: metadata._five_step_saved_at,
    draftId: res?.draftId,
    step: safeStep,
    fiveStep,
    progress: fiveStepProgress(fiveStep),
  };
}

export async function saveOnboardingFiveStepDraft(step: number, payload: Record<string, unknown>) {
  const safeStep = clampFiveStep(step);
  const write = buildFiveStepDraftPayload(null, safeStep, payload, new Date());
  const res = await saveDraftPayload(write.legacyStep, write.payload);
  if (res?.error) return { error: res.error };
  return {
    ok: true,
    savedAt: write.metadata._five_step_saved_at,
    draftId: res?.draftId,
    step: write.step,
    stepId: write.stepId,
    legacyStep: write.legacyStep,
    progress: fiveStepProgress(write.step),
  };
}

export async function getOnboardingFiveStepDraft() {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: 'Sign in first.' };
  const { data, error } = await supabase
    .from('venue_onboarding_drafts')
    .select('id, venue_id, payload, current_step, status, updated_at')
    .eq('user_id', auth.user.id)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return { error: error.message };
  const draft = (data as any) || null;
  const { data: payload, resume } = fiveStepDataFromDraft(draft);
  return {
    ok: true,
    draftId: draft?.id ?? null,
    venueId: draft?.venue_id ?? null,
    status: draft?.status ?? null,
    payload,
    resume,
  };
}

export async function ensureOnboardingVenue(payload: unknown) {
  const parsed = venueSchema.safeParse(payload);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || 'Check the venue details.' };
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: 'Sign in first.' };
  const v = parsed.data;

  if (!v.map_confirmed) {
    return { error: 'Confirm that the map link or coordinates point to the venue entrance.' };
  }

  const socials: Record<string, string> = {};
  for (const key of ['website', 'instagram', 'facebook', 'youtube'] as const) {
    const raw = (v as any)[key];
    if (!raw) continue;
    const safe = key === 'website' ? safeExternalUrl(raw) : safeSocialUrl(raw);
    if (!safe) return { error: `The ${key} link must be a valid public HTTPS URL for that service.` };
    socials[key] = safe;
  }
  if (v.other_social) {
    const safe = safeExternalUrl(v.other_social);
    if (!safe) return { error: 'The other social link must be a valid public HTTPS URL.' };
    socials.other = safe;
  }

  const mapsUrl = v.google_maps_url ? safeGoogleMapsUrl(v.google_maps_url) : null;
  if (v.google_maps_url && !mapsUrl) return { error: 'Use a Google Maps HTTPS link for the venue directions.' };
  if (!mapsUrl && (v.lat === undefined || v.lng === undefined)) {
    return { error: 'Add a Google Maps link or both latitude and longitude before continuing.' };
  }
  const businessUrl = v.google_business_url ? safeExternalUrl(v.google_business_url) : null;
  if (v.google_business_url && !businessUrl) return { error: 'Use a valid HTTPS Google Business Profile link.' };
  const reviewUrl = v.google_review_url ? safeGoogleReviewUrl(v.google_review_url) : null;
  if (v.google_review_url && !reviewUrl) return { error: 'Use a valid Google review link (g.page or Google Maps).' };

  const draftResult = await getOrCreateDraft(supabase, auth.user.id);
  if (draftResult.error || !draftResult.draft) return { error: draftResult.error || 'Could not start the venue draft.' };
  const draft = draftResult.draft;
  const { data: phoneStatus } = await supabase.rpc('owner_phone_status');
  const authPhone = (Array.isArray(phoneStatus) ? phoneStatus[0] : phoneStatus)?.phone as string | undefined;
  const phone = v.contact_phone ? `+91${v.contact_phone}` : authPhone;
  if (!phone) return { error: 'Add a business contact number (or verify your mobile) before continuing.' };

  const base = {
    name: v.venue_name,
    tagline: v.description?.slice(0, 200) || null,
    about: v.description || null,
    locality: v.locality,
    city: v.city,
    state: v.state,
    address: `${v.address_line}${v.pincode ? `, ${v.pincode}` : ''}`,
    pincode: v.pincode,
    landmark: v.landmark || null,
    google_maps_url: mapsUrl,
    lat: v.lat ?? null,
    lng: v.lng ?? null,
    venue_category: v.category,
    established_year: v.established_year || null,
    google_business_status: v.google_business_status || null,
    google_business_url: businessUrl,
    public_phone: phone,
    public_email: auth.user.email || null,
    social_links: socials,
    updated_at: new Date().toISOString(),
  };

  const draftVenueId = draft.venue_id as string | undefined;
  let venueId = draftVenueId;

  if (venueId) {
    const { data: venueRow, error: venueLookupError } = await supabase
      .from('venues')
      .select('id, status')
      .eq('id', venueId)
      .maybeSingle();
    if (venueLookupError) return { error: venueLookupError.message };
    if (!venueRow) return { error: 'The venue draft no longer exists. Start a new venue from the owner dashboard.' };
    if ((venueRow as any).status !== 'draft') {
      return { error: 'This venue has already been submitted for review.' };
    }
    const { error } = await supabase.from('venues').update(base as never).eq('id', venueId);
    if (error) return { error: error.message };
  } else {
    const createdId = randomUUID();
    const { error } = await supabase
      .from('venues')
      .insert({
        ...base,
        id: createdId,
        status: 'draft',
        verified: false,
        featured: false,
        owner_user_id: auth.user.id,
        slug: `onb-${randomUUID().slice(0, 8)}`,
        starting_price_paise: 100,
        cover_image: '',
      } as never);
    if (error) return { error: error.message || 'Could not create the venue draft.' };
    const { data: claimed, error: claimError } = await supabase
      .from('venue_onboarding_drafts')
      .update({ venue_id: createdId, current_step: 3, updated_at: new Date().toISOString() } as never)
      .eq('id', draft.id)
      .is('venue_id', null)
      .select('id')
      .maybeSingle();

    if (claimError) {
      await supabase.from('venues').delete().eq('id', createdId);
      return { error: claimError.message };
    }

    if (!claimed) {
      // Another request claimed the draft first. Discard this extra draft venue.
      await supabase.from('venues').delete().eq('id', createdId);
      const retry = await findDraft(supabase, auth.user.id);
      const winner = (retry.draft?.venue_id as string | undefined) || null;
      if (!winner) return { error: 'Could not create the venue draft. Try again.' };
      venueId = winner;
    } else {
      venueId = createdId;
    }
  }

  if (!venueId) return { error: 'Could not create the venue draft.' };

  let { error: memberError } = await supabase.from('venue_members').upsert(
    { venue_id: venueId, user_id: auth.user.id, role: 'owner' } as never,
    { onConflict: 'venue_id,user_id', ignoreDuplicates: true },
  );
  if (memberError && isServiceRoleConfigured()) {
    const admin = supabaseAdminClient();
    const { data: ownedVenue } = await admin
      .from('venues')
      .select('owner_user_id')
      .eq('id', venueId)
      .maybeSingle();
    if (ownedVenue && (ownedVenue as any).owner_user_id === auth.user.id) {
      const adminRes = await admin.from('venue_members').upsert(
        { venue_id: venueId, user_id: auth.user.id, role: 'owner' } as never,
        { onConflict: 'venue_id,user_id', ignoreDuplicates: true },
      );
      memberError = adminRes.error;
    }
  }
  if (memberError) return { error: 'Venue created, but owner access could not be linked. Contact support.' };

  const { error: trialError } = await supabase.rpc('start_venue_subscription', { p_venue_id: venueId, p_billing_cycle: 'monthly' });
  if (trialError) return { error: 'Venue created, but the plan could not be started. Contact support.' };

  if (reviewUrl) {
    const { error: reviewError } = await supabase
      .from('review_settings')
      .upsert({ venue_id: venueId, google_review_url: reviewUrl } as never, { onConflict: 'venue_id' });
    if (reviewError) return { error: 'The venue was saved, but the Google review link could not be stored.' };
  }

  const res = await saveDraftPayload(3, {
    venue: v,
    ...fiveStepAutosaveMetadata(2),
    _wizard_step: 3,
  });
  if (res?.error) return { error: res.error };
  revalidatePath('/owner/onboarding');
  return { ok: true, venueId };
}

export async function checkOnboardingSlug(slug: string, city?: string) {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: 'Sign in first.' };
  const normalized = String(slug || '').trim().toLowerCase();
  if (!isSlugValid(normalized)) return { result: { available: false, suggestions: [] } };
  const { data, error } = await supabase.rpc('check_venue_slug', { p_slug: normalized, p_city: city || null });
  if (error) return { error: error.message };
  return { result: (Array.isArray(data) ? data[0] : data) as any };
}

export async function reserveOnboardingSlug(slug: string) {
  const normalized = String(slug || '').trim().toLowerCase();
  if (!isSlugValid(normalized)) {
    return { error: 'Use 3-60 lowercase letters, numbers or single hyphens. Reserved names are not allowed.' };
  }
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: 'Sign in first.' };
  const limit = rateLimit(`slug-reserve:${auth.user.id}`, 20, 60_000);
  if (!limit.ok) return { error: 'Too many subdomain attempts. Try again shortly.' };

  const { data: draft } = await supabase
    .from('venue_onboarding_drafts')
    .select('id, venue_id')
    .eq('user_id', auth.user.id)
    .eq('status', 'in_progress')
    .maybeSingle();
  if (!draft) return { error: 'Complete the location step first.' };

  const { data, error } = await supabase.rpc('reserve_venue_slug', {
    p_slug: normalized,
    p_draft_id: (draft as any).id,
  });
  if (error) return { error: error.message };
  const result = (Array.isArray(data) ? data[0] : data) as any;
  if (!result?.ok) return { error: 'That address is unavailable. Choose one of the suggestions.' };

  if ((draft as any).venue_id) {
    const { error: venueError } = await supabase.from('venues').update({ slug: result.slug, updated_at: new Date().toISOString() } as never).eq('id', (draft as any).venue_id);
    if (venueError) return { error: mapDbError(venueError.message) };
    const { error: attachError } = await supabase.rpc('attach_slug_reservation', {
      p_slug: result.slug,
      p_venue_id: (draft as any).venue_id,
    });
    if (attachError) return { error: 'The address was reserved but could not be linked to this venue. Try again.' };
  }
  const saved = await saveDraftPayload(4, { slug: result.slug, ...fiveStepAutosaveMetadata(4) });
  if (saved?.error) return { error: saved.error };
  return { ok: true, slug: result.slug, reserved_until: result.reserved_until };
}

export async function finalizeOnboarding(payload: unknown) {
  const parsed = finalPayloadSchema.safeParse(payload);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { error: `${issue?.path.join('.') || 'check'}  -  ${issue?.message}` };
  }
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: 'Sign in first.' };

  const { data: verified } = await supabase.rpc('owner_phone_verified', { p_user_id: auth.user.id });
  if (!verified) return { error: 'Verify your mobile number before submitting the venue. No client-side bypass is accepted.' };

  const { data: draft, error: draftError } = await supabase
    .from('venue_onboarding_drafts')
    .select('id, venue_id, status')
    .eq('user_id', auth.user.id)
    .eq('status', 'in_progress')
    .maybeSingle();
  if (draftError) return { error: draftError.message };

  if (!draft?.venue_id) {
    const { data: latest } = await supabase
      .from('venue_onboarding_drafts')
      .select('id, venue_id, status')
      .eq('user_id', auth.user.id)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    const latestDraft = latest as any;
    if (latestDraft?.venue_id && ['submitted', 'published'].includes(latestDraft.status)) {
      const { data: existingVenue } = await supabase
        .from('venues')
        .select('id, slug, status')
        .eq('id', latestDraft.venue_id)
        .maybeSingle();
      if (existingVenue) {
        return {
          ok: true,
          venueId: (existingVenue as any).id,
          slug: (existingVenue as any).slug,
          status: (existingVenue as any).status,
          alreadySubmitted: true,
        };
      }
    }
    return { error: 'Create the venue draft in the location step before submitting.' };
  }

  const venueId = (draft as any).venue_id as string;
  const { data: venueRow, error: venueLookupError } = await supabase
    .from('venues')
    .select('id, slug, status')
    .eq('id', venueId)
    .maybeSingle();
  if (venueLookupError) return { error: venueLookupError.message };
  if (!venueRow) return { error: 'Venue draft not found.' };
  if (['pending_review', 'approved'].includes((venueRow as any).status)) {
    const [{ count: courtCount }, { count: ruleCount }] = await Promise.all([
      supabase.from('courts').select('id', { count: 'exact', head: true }).eq('venue_id', venueId),
      supabase.from('price_rules').select('id', { count: 'exact', head: true }).eq('venue_id', venueId),
    ]);
    if (!courtCount || !ruleCount) {
      await syncOnboardingDraftPayloadToVenue(supabase, venueId, parsed.data as unknown as Record<string, any>, {
        onlyIfMissing: true,
        includeBranding: true,
      });
    }
    return {
      ok: true,
      venueId,
      slug: (venueRow as any).slug,
      status: (venueRow as any).status,
      alreadySubmitted: true,
    };
  }
  if ((venueRow as any).status !== 'draft') {
    return { error: `This venue is ${String((venueRow as any).status).replace(/_/g, ' ')} and cannot be submitted.` };
  }

  const { data: reservation, error: reservationError } = await supabase
    .from('venue_slug_reservations')
    .select('slug, venue_id, owner_user_id, state')
    .eq('slug', parsed.data.slug)
    .eq('owner_user_id', auth.user.id)
    .maybeSingle();
  if (reservationError) return { error: reservationError.message };
  if (!reservation || (reservation as any).venue_id !== venueId) {
    return { error: 'Reserve this exact website address before submitting.' };
  }

  const v = parsed.data;
  const sports = Array.from(
    new Set([
      ...v.sports,
      ...v.courts.flatMap((c) => (c.supported_sports?.length ? c.supported_sports : [c.sport])),
    ])
  );
  const amenities = v.assets.amenities;
  const cancellationHours = v.policies.cancellation_hours;
  const refundPercentage = v.policies.refund_percentage;
  const mapsUrl = v.venue.google_maps_url ? safeGoogleMapsUrl(v.venue.google_maps_url) : null;
  if (v.venue.google_maps_url && !mapsUrl) return { error: 'Use a Google Maps HTTPS link for the venue directions.' };
  if (!mapsUrl && (v.venue.lat === undefined || v.venue.lng === undefined)) {
    return { error: 'Add a Google Maps link or coordinates before submitting.' };
  }
  const businessUrl = v.venue.google_business_url ? safeExternalUrl(v.venue.google_business_url) : null;
  if (v.venue.google_business_url && !businessUrl) return { error: 'Use a valid HTTPS Google Business Profile link.' };
  const reviewUrl = v.venue.google_review_url ? safeGoogleReviewUrl(v.venue.google_review_url) : null;
  if (v.venue.google_review_url && !reviewUrl) return { error: 'Use a valid Google review link (g.page or Google Maps).' };
  if (!isSafePublicImageUrl(v.assets.cover_image)) {
    return { error: 'Upload the cover photo through BookTurfly or use an approved HTTPS image host.' };
  }
  if (v.assets.logo_url && !isSafePublicImageUrl(v.assets.logo_url)) {
    return { error: 'Upload the logo through BookTurfly or use an approved HTTPS image host.' };
  }
  if (v.assets.gallery_images.some((image) => !isSafePublicImageUrl(image))) {
    return { error: 'One or more gallery photos are not from approved storage.' };
  }
  if (v.courts.some((court) => court.photo_url && !isSafePublicImageUrl(court.photo_url))) {
    return { error: 'One or more court photos are not from approved storage.' };
  }
  const safeSocials: Record<string, string> = {};
  for (const key of ['website', 'instagram', 'facebook', 'youtube'] as const) {
    const raw = v.branding.socials?.[key] || (v.venue as any)[key];
    if (!raw) continue;
    const safe = key === 'website' ? safeExternalUrl(raw) : safeSocialUrl(raw);
    if (!safe) return { error: `The ${key} link must be a valid HTTPS URL for that service.` };
    safeSocials[key] = safe;
  }
  if (v.branding.socials?.x) {
    const safe = safeSocialUrl(v.branding.socials.x);
    if (!safe) return { error: 'The X link must be a valid HTTPS URL.' };
    safeSocials.x = safe;
  }
  if (v.venue.other_social) {
    const safe = safeExternalUrl(v.venue.other_social);
    if (!safe) return { error: 'The other social link must be a valid HTTPS URL.' };
    safeSocials.other = safe;
  }

  const { error: venueError } = await supabase
    .from('venues')
    .update({
      name: v.venue.venue_name,
      slug: v.slug,
      tagline: v.venue.description.slice(0, 200) || null,
      about: v.venue.description || null,
      locality: v.venue.locality,
      city: v.venue.city,
      state: v.venue.state,
      address: `${v.venue.address_line}, ${v.venue.pincode}`,
      pincode: v.venue.pincode,
      landmark: v.venue.landmark || null,
      google_maps_url: mapsUrl,
      lat: v.venue.lat ?? null,
      lng: v.venue.lng ?? null,
      public_phone: v.venue.contact_phone ? `+91${v.venue.contact_phone}` : undefined,
      public_email: auth.user.email || null,
      sports,
      amenities,
      cover_image: v.assets.cover_image,
      gallery_images: v.assets.gallery_images,
      gallery_urls: v.assets.gallery_images,
      logo_url: v.assets.logo_url || null,
      theme_color: v.branding.accent || '#0B241A',
      starting_price_paise: Math.min(v.pricing.weekday_paise, v.pricing.weekend_paise),
      cancellation_hours: cancellationHours,
      refund_percentage: refundPercentage,
      reschedule_hours: v.policies.reschedule_hours,
      rain_policy: v.policies.rain_policy || null,
      payment_policy: v.policies.payment_policy,
      advance_percent: v.policies.payment_policy === 'advance_online' ? v.policies.advance_percent || null : null,
      social_links: safeSocials,
      seo_title:
        v.branding.seo_title ||
        `${v.venue.venue_name} in ${v.venue.locality}, ${v.venue.city} | Book Direct on BookTurfly`,
      seo_description:
        v.branding.seo_description ||
        `Book ${sports.slice(0, 3).join(', ')} slots at ${v.venue.venue_name} in ${v.venue.locality}, ${v.venue.city} with instant UPI confirmation and 0% booking commission.`,
      google_business_status: v.venue.google_business_status || null,
      google_business_url: businessUrl,
      venue_category: v.venue.category,
      established_year: v.venue.established_year || null,
      updated_at: new Date().toISOString(),
    } as never)
    .eq('id', venueId);
  if (venueError) return { error: mapDbError(venueError.message) };

  const { error: courtsDeleteError } = await supabase.from('courts').delete().eq('venue_id', venueId);
  if (courtsDeleteError) return { error: courtsDeleteError.message };
  const { error: hoursDeleteError } = await supabase.from('operating_hours').delete().eq('venue_id', venueId);
  if (hoursDeleteError) return { error: hoursDeleteError.message };
  const { error: rulesDeleteError } = await supabase.from('price_rules').delete().eq('venue_id', venueId);
  if (rulesDeleteError) return { error: rulesDeleteError.message };

  const { error: courtsError } = await supabase.from('courts').insert(
    v.courts.map((c) => ({
      venue_id: venueId,
      name: c.name,
      supported_sports: Array.from(
        new Set(c.supported_sports?.length ? c.supported_sports : [c.sport])
      ),
      default_duration_minutes: c.duration || v.pricing.duration,
      buffer_minutes: c.buffer_minutes || 0,
      indoor: c.indoor,
      surface: c.surface || null,
      capacity: c.capacity || null,
      photo_url: c.photo_url || null,
      is_active: c.is_active !== false,
    })) as never
  );
  if (courtsError) return { error: mapDbError(courtsError.message) };

  const { error: hoursError } = await supabase.from('operating_hours').insert(
    v.hours.map((h) => ({
      venue_id: venueId,
      weekday: h.weekday,
      open_time: h.open,
      close_time: h.close,
      is_closed: h.closed,
    })) as never
  );
  if (hoursError) return { error: hoursError.message };

  const { error: rulesError } = await supabase
    .from('price_rules')
    .insert(buildDefaultPriceRules(venueId, v.pricing.weekday_paise, v.pricing.weekend_paise) as never);
  if (rulesError) return { error: rulesError.message };

  const brandingConfig = {
    theme: v.branding.theme,
    accent: v.branding.accent,
    logoUrl: v.assets.logo_url || null,
    heroImage: v.assets.cover_image,
    gallery: v.assets.gallery_images,
    sections: v.branding.sections || {},
    socials: safeSocials,
    seo: { title: v.branding.seo_title, description: v.branding.seo_description },
  };
  const { data: version, error: brandingError } = await supabase.rpc('save_branding_draft', {
    p_venue_id: venueId,
    p_config: brandingConfig,
  });
  if (brandingError) return { error: brandingError.message };
  const versionId = (Array.isArray(version) ? version[0] : version)?.id;
  if (!versionId) return { error: 'Could not save the website branding.' };
  const { error: publishError } = await supabase.rpc('publish_branding', { p_venue_id: venueId, p_version_id: versionId });
  if (publishError) return { error: mapDbError(publishError.message) };

  if (reviewUrl) {
    const { error: reviewError } = await supabase
      .from('review_settings')
      .upsert({ venue_id: venueId, google_review_url: reviewUrl } as never, { onConflict: 'venue_id' });
    if (reviewError) return { error: 'The review link could not be stored.' };
  }

  const savedDraft = await saveDraftPayload(6, {
    business: v.business,
    venue: v.venue,
    slug: v.slug,
    sports,
    courts: v.courts,
    hours: v.hours,
    pricing: v.pricing,
    assets: v.assets,
    branding: v.branding,
    policies: v.policies,
    declarations: v.declarations,
    ...fiveStepAutosaveMetadata(5),
  });
  if (savedDraft?.error) return { error: savedDraft.error };

  const { data: submitted, error: submitError } = await supabase.rpc('submit_venue_for_review', { p_venue_id: venueId });
  if (submitError) return { error: mapDbError(submitError.message) };

  try {
    const { data: subRow } = await supabase
      .from('subscriptions')
      .select('status, plan')
      .eq('venue_id', venueId)
      .maybeSingle();
    const subStatus = (subRow as { status?: string; plan?: string } | null)?.status || 'none';
    const subPlan = (subRow as { status?: string; plan?: string } | null)?.plan || 'starter';
    await supabase.from('audit_logs').insert({
      actor: auth.user.id,
      action: 'venue.submitted_for_review',
      entity: 'venues',
      entity_id: venueId,
      venue_id: venueId,
      metadata: {
        venue_name: v.venue.venue_name,
        slug: v.slug,
        subscription_status: subStatus,
        subscription_plan: subPlan,
      },
    } as never);
  } catch {
    // Non-blocking admin notification audit log
  }

  revalidatePath('/owner/onboarding');
  revalidatePath('/owner/venues');
  revalidatePath('/platform-admin/approvals');
  revalidatePath('/platform-admin/overview');
  return { ok: true, venueId, slug: v.slug, status: 'pending_review', submitted };
}

export async function restartOnboarding() {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect('/owner/login');
  await supabase.from('venue_onboarding_drafts').update({ status: 'abandoned', updated_at: new Date().toISOString() } as never)
    .eq('user_id', auth.user.id).eq('status', 'in_progress');
  redirect('/owner/onboarding');
}

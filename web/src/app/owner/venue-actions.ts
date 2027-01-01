'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath, revalidateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { parseRupeesToPaise } from '@/lib/cash/money';
import { RESERVED_SLUGS, slugSchema } from '@/lib/slug';
import { isSafePublicImageUrl, safeExternalUrl, safeGoogleMapsUrl, safeSocialUrl } from '@/lib/url-safety';

void RESERVED_SLUGS;

const scheduleSchema = z.array(
  z.object({
    weekday: z.number().int().min(0).max(6),
    open_time: z.string().regex(/^\d{2}:\d{2}$/),
    close_time: z.string().regex(/^\d{2}:\d{2}$/),
    is_closed: z.boolean().optional(),
  })
).min(1).max(7);

const courtSchema = z.array(
  z.object({
    id: z.string().uuid().optional(),
    name: z.string().min(1).max(80),
    supported_sports: z.array(z.string().min(1).max(40)).min(1),
    default_duration_minutes: z.number().int().min(15).max(180),
    buffer_minutes: z.number().int().min(0).max(60),
  })
).min(1).max(8);

const venueInputSchema = z.object({
  name: z.string().trim().min(3).max(120),
  slug: slugSchema,
  tagline: z.string().trim().max(200).optional(),
  about: z.string().trim().max(3000).optional(),
  locality: z.string().trim().min(2).max(80),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  address: z.string().trim().min(6).max(300),
  google_maps_url: z.string().url().optional().or(z.literal('')),
  public_phone: z.string().regex(/^\+91\d{10}$/),
  public_email: z.string().email().optional().or(z.literal('')),
  sports: z.array(z.string().min(1).max(40)).min(1),
  cover_image: z.string().url().optional().or(z.literal('')),
  gallery_images: z.array(z.string().url()).max(12).optional(),
  cancellation_hours: z.number().int().min(0).max(72),
  refund_percentage: z.number().int().min(0).max(100),
  rain_policy: z.string().max(500).optional(),
  whatsapp_greeting: z.string().max(300).optional(),
  base_price_rupees: z.number().int().min(50).max(50000).optional(),
  amenities: z.array(z.object({ key: z.string().max(40), label: z.string().max(60), icon: z.string().max(40).optional(), available: z.boolean() })).max(30).optional(),
  courts: courtSchema,
  schedule: scheduleSchema,
});

export interface CreateVenueResult {
  error?: string;
  venueId?: string;
}

export async function createVenueDraft(prev: unknown, formData: FormData): Promise<CreateVenueResult> {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in as an owner first.' };

  let parsed: unknown;
  try {
    parsed = JSON.parse(String(formData.get('payload') || ''));
  } catch {
    return { error: 'Corrupt form payload' };
  }
  const input = venueInputSchema.safeParse(parsed);
  if (!input.success) {
    return { error: 'Some fields are invalid: ' + input.error.issues.map((i) => `${i.path.join('.')} (${i.message})`).join('; ') };
  }
  const v = input.data;
  const mapsUrl = v.google_maps_url ? safeGoogleMapsUrl(v.google_maps_url) : null;
  if (v.google_maps_url && !mapsUrl) return { error: 'Use a Google Maps HTTPS link for the venue directions.' };
  if (v.cover_image && !isSafePublicImageUrl(v.cover_image)) return { error: 'Upload the cover photo through BookTurfly storage.' };
  if ((v.gallery_images || []).some((image) => !isSafePublicImageUrl(image))) return { error: 'One or more gallery photos are not from approved storage.' };

  // slug availability (RLS + unique constraint as second line)
  const { data: existing } = await supabase.from('venues').select('id').eq('slug', v.slug).maybeSingle();
  if (existing) return { error: `The page address "${v.slug}" is taken. Choose another.` };

  const venueId = randomUUID();
  const { error: venueErr } = await supabase
    .from('venues')
    .insert({
      id: venueId,
      owner_user_id: auth.user.id,
      name: v.name,
      slug: v.slug,
      status: 'draft',
      verified: false,
      featured: false,
      tagline: v.tagline || null,
      about: v.about || null,
      locality: v.locality,
      city: v.city,
      state: v.state,
      address: v.address,
      google_maps_url: mapsUrl,
      public_phone: v.public_phone,
      public_email: v.public_email || null,
      sports: v.sports,
      cover_image: v.cover_image || null,
      gallery_images: v.gallery_images || [],
      cancellation_hours: v.cancellation_hours,
      refund_percentage: v.refund_percentage,
      rain_policy: v.rain_policy || null,
      whatsapp_greeting: v.whatsapp_greeting || 'Hey! I want to book a slot at {venue}.',
      amenities: v.amenities || [],
      starting_price_paise: Math.round((v.base_price_rupees ?? 800) * 100),
    });
  if (venueErr) return { error: venueErr.message || 'Could not create the venue draft.' };

  const { error: memberInsertErr } = await supabase
    .from('venue_members')
    .upsert({ venue_id: venueId, user_id: auth.user.id, role: 'owner' } as never, {
      onConflict: 'venue_id,user_id',
      ignoreDuplicates: true,
    });
  if (memberInsertErr && isServiceRoleConfigured()) {
    const admin = supabaseAdminClient();
    const { data: ownedVenue } = await admin
      .from('venues')
      .select('owner_user_id')
      .eq('id', venueId)
      .maybeSingle();
    if (ownedVenue && (ownedVenue as any).owner_user_id === auth.user.id) {
      await admin
        .from('venue_members')
        .upsert({ venue_id: venueId, user_id: auth.user.id, role: 'owner' } as never, {
          onConflict: 'venue_id,user_id',
          ignoreDuplicates: true,
        });
    }
  }

  await supabase.from('courts').insert(v.courts.map((c) => ({
    venue_id: venueId,
    name: c.name,
    supported_sports: c.supported_sports,
    default_duration_minutes: c.default_duration_minutes,
    buffer_minutes: c.buffer_minutes,
  })));

  await supabase.from('operating_hours').insert(v.schedule.map((s) => ({
    venue_id: venueId,
    weekday: s.weekday,
    open_time: s.open_time,
    close_time: s.close_time,
    is_closed: s.is_closed || false,
  })));

  await supabase.from('price_rules').insert({
    venue_id: venueId,
    name: 'Standard Rate',
    rule_type: 'default',
    price_per_hour_paise: Math.round((v.base_price_rupees ?? 800) * 100),
    priority: 0,
  } as never);

  const { error: trialError } = await supabase.rpc('start_venue_subscription', { p_venue_id: venueId, p_billing_cycle: 'monthly' });
  if (trialError) return { error: 'Venue created, but the plan could not be started. Contact support.' };

  revalidatePath('/owner/dashboard');
  redirect(`/owner/venues/${venueId}/settings`);
}

export async function submitVenueForReview(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in as an owner first.' };
  const venueId = z.string().uuid().safeParse(String(formData.get('venue_id') || ''));
  if (!venueId.success) return { error: 'Invalid venue.' };

  // Validate completeness before review
  const [venueRes, courtsRes, hoursRes] = await Promise.all([
    supabase.from('venues').select('name, address, city, state, locality, public_phone, cover_image').eq('id', venueId.data).maybeSingle(),
    supabase.from('courts').select('id').eq('venue_id', venueId.data),
    supabase.from('operating_hours').select('id').eq('venue_id', venueId.data),
  ]);
  const venue = venueRes.data as any;
  if (!venue) return { error: 'Venue not found.' };
  if (!venue.name || !venue.address || !venue.city || !venue.state || !venue.locality || !venue.public_phone) {
    return { error: 'Complete all basic details before submitting for review.' };
  }
  if (!courtsRes.data?.length) return { error: 'Add at least one court.' };
  if (!hoursRes.data?.length) return { error: 'Set opening hours.' };

  const { error } = await supabase.rpc('submit_venue_for_review', { p_venue_id: venueId.data });
  if (error) {
    const reason = error.message;
    if (reason.includes('phone_verification_required')) return { error: 'Verify your mobile before submitting for review.' };
    if (reason.includes('venue_incomplete')) return { error: 'Complete all required venue details before submitting for review.' };
    if (reason.includes('slug_required')) return { error: 'Reserve the venue subdomain before submitting for review.' };
    return { error: 'The venue could not be submitted for review.' };
  }
  revalidatePath(`/owner/venues/${venueId.data}`);
  return { ok: true };
}

export async function updateVenueSettings(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in first.' };
  const venueId = z.string().uuid().safeParse(String(formData.get('venue_id') || ''));
  if (!venueId.success) return { error: 'Invalid venue.' };

  const permission = await supabase.rpc('has_venue_permission', {
    p_venue_id: venueId.data,
    p_permission: 'manage_resources',
  });
  if (permission.error) {
    return { error: 'The server could not verify your venue permission. Refresh and retry.' };
  }
  if (permission.data !== true) {
    return { error: 'You do not have permission to change this venue.' };
  }

  const { data: current } = await supabase
    .from('venues')
    .select(
      'id, slug, name, tagline, about, address, landmark, locality, city, state, pincode, google_place_id, google_maps_url, directions_url, parking_instructions, lat, lng, public_phone, public_email, rain_policy, whatsapp_greeting, gstin, gst_enabled, gst_rate_bps, cover_image',
    )
    .eq('id', venueId.data)
    .maybeSingle();
  if (!current) return { error: 'Venue not found.' };

  const text = (key: string) => String(formData.get(key) ?? '').trim();
  const nullable = (value: string) => (value ? value : null);
  const httpUrl = (raw: string): string | null => {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
      if (parsed.username || parsed.password) return null;
      return parsed.toString();
    } catch {
      return null;
    }
  };

  const updates: Record<string, unknown> = {};

  const name = text('name');
  if (!name) return { error: 'Venue name is required.' };
  if (name.length > 120) return { error: 'Keep the venue name under 120 characters.' };
  updates.name = name;

  const cappedFields: Array<[string, number]> = [
    ['tagline', 200],
    ['about', 3000],
    ['address', 200],
    ['locality', 80],
    ['city', 80],
    ['state', 80],
    ['landmark', 120],
    ['google_place_id', 200],
    ['parking_instructions', 240],
    ['public_email', 320],
    ['rain_policy', 500],
    ['whatsapp_greeting', 300],
  ];
  for (const [field, max] of cappedFields) {
    const value = text(field);
    if (value.length > max) {
      return { error: `Keep ${field.replace(/_/g, ' ')} under ${max} characters.` };
    }
    updates[field] = nullable(value);
  }

  const pincode = text('pincode').replace(/\s/g, '');
  if (pincode && !/^\d{5,6}$/.test(pincode)) {
    return { error: 'Enter a valid 5 or 6 digit PIN code.' };
  }
  updates.pincode = nullable(pincode);

  let phone = text('public_phone').replace(/\D/g, '');
  if (phone.length === 12 && phone.startsWith('91')) phone = phone.slice(-10);
  if (phone && phone.length !== 10) {
    return { error: 'Enter a 10-digit public phone number.' };
  }
  updates.public_phone = phone ? `+91${phone}` : null;

  for (const field of ['google_maps_url', 'directions_url'] as const) {
    const raw = text(field);
    if (!raw) {
      updates[field] = null;
      continue;
    }
    const safe = httpUrl(raw);
    if (!safe) {
      return {
        error: field === 'directions_url' ? 'Directions link must be a valid http(s) URL.' : 'Google Maps link must be a valid http(s) URL.',
      };
    }
    updates[field] = safe;
  }

  const latRaw = text('lat');
  const lngRaw = text('lng');
  if (!latRaw && !lngRaw) {
    updates.lat = null;
    updates.lng = null;
  } else if (!latRaw || !lngRaw) {
    return { error: 'Enter both latitude and longitude, or leave both blank.' };
  } else {
    const lat = Number(latRaw);
    const lng = Number(lngRaw);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      return { error: 'Latitude must be between -90 and 90.' };
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      return { error: 'Longitude must be between -180 and 180.' };
    }
    updates.lat = lat;
    updates.lng = lng;
  }

  const rawCover = text('cover_image');
  if (rawCover) {
    if (!isSafePublicImageUrl(rawCover)) return { error: 'Cover image must be uploaded through BookTurfly storage.' };
    updates.cover_image = rawCover;
  } else {
    updates.cover_image = null;
  }

  const gstin = text('gstin').toUpperCase();
  if (gstin && !/^[0-9A-Z]{15}$/.test(gstin)) {
    return { error: 'Enter a valid 15-character GSTIN.' };
  }
  updates.gstin = nullable(gstin);

  const gstFlag = String(formData.get('gst_enabled') ?? '');
  updates.gst_enabled = gstFlag === 'on' || gstFlag === 'true';

  const rateRaw = text('gst_rate_percent');
  const ratePercent = rateRaw === '' ? 18 : Number(rateRaw);
  if (!Number.isFinite(ratePercent) || ratePercent < 0 || ratePercent > 100) {
    return { error: 'GST rate must be between 0 and 100 percent.' };
  }
  updates.gst_rate_bps = Math.round(ratePercent * 100);

  const groups: Record<string, string[]> = {
    details: ['name', 'tagline', 'about', 'cover_image'],
    location: [
      'address',
      'landmark',
      'locality',
      'city',
      'state',
      'pincode',
      'google_place_id',
      'google_maps_url',
      'directions_url',
      'parking_instructions',
      'lat',
      'lng',
    ],
    contact: ['public_phone', 'public_email'],
    policies: ['rain_policy', 'whatsapp_greeting'],
    tax: ['gstin', 'gst_enabled', 'gst_rate_bps'],
  };
  const normalize = (value: unknown) => (value === null || value === undefined ? null : String(value));
  const changedGroups = Object.entries(groups)
    .filter(([, fields]) => fields.some((field) => normalize((current as any)[field]) !== normalize(updates[field])))
    .map(([group]) => group);

  const { error } = await supabase.from('venues').update(updates).eq('id', venueId.data);
  if (error) return { error: error.message };

  if (changedGroups.length > 0) {
    try {
      const { supabaseAdminClient } = await import('@/lib/supabase/admin');
      await supabaseAdminClient().from('audit_logs').insert({
        actor: auth.user.id,
        action: 'venue.settings_updated',
        entity: 'venues',
        entity_id: venueId.data,
        venue_id: venueId.data,
        metadata: { groups: changedGroups },
      } as never);
    } catch {
      /* audit logging is best-effort; the saved settings stay authoritative */
    }
  }

  revalidateTag('public-venues');
  revalidatePath(`/owner/venues/${venueId.data}/settings`);
  const slug = (current as any).slug as string | undefined;
  if (slug) revalidatePath(`/t/${slug}`);
  return { ok: true };
}

export async function createManualBooking(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const parsed = z
    .object({
      venue_id: z.string().uuid(),
      court_id: z.string().uuid(),
      sport_slug: z.string().trim().min(1).max(40),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      start_time: z.string().regex(/^\d{2}:\d{2}$/),
      duration_minutes: z.number().int().min(15).max(300),
      customer_name: z.string().trim().min(2).max(80),
      customer_phone: z.string().trim().min(10).max(20),
      notes: z.string().trim().max(300).optional().default(''),
      source: z.enum(['manual_walk_in', 'manual_phone', 'whatsapp']).default('manual_phone'),
    })
    .safeParse({
      venue_id: String(formData.get('venue_id') || ''),
      court_id: String(formData.get('court_id') || ''),
      sport_slug: String(formData.get('sport_slug') || ''),
      date: String(formData.get('date') || ''),
      start_time: String(formData.get('start_time') || ''),
      duration_minutes: Number(formData.get('duration_minutes') || 60),
      customer_name: String(formData.get('customer_name') || ''),
      customer_phone: String(formData.get('customer_phone') || ''),
      notes: String(formData.get('notes') || ''),
      source: String(formData.get('source') || 'manual_phone'),
    });

  if (!parsed.success) {
    return { error: 'Enter customer name, mobile number, valid date and start time.' };
  }

  const data = parsed.data;
  const phoneDigits = data.customer_phone.replace(/\D/g, '');
  if (phoneDigits.length < 10 || phoneDigits.length > 15) {
    return { error: 'Enter a valid 10-digit mobile number.' };
  }

  const guard = await requireVenuePermission(supabase, data.venue_id, 'manage_bookings');
  if (!guard.ok) return { error: guard.error };

  const result = await supabase.rpc('create_manual_booking', {
    p_venue_id: data.venue_id,
    p_court_id: data.court_id,
    p_sport_slug: data.sport_slug,
    p_date: data.date,
    p_start_time: data.start_time,
    p_duration_minutes: data.duration_minutes,
    p_customer_name: data.customer_name,
    p_customer_phone: phoneDigits,
    p_notes: data.notes || null,
    p_source: data.source,
  });
  if (result.error) {
    return { error: reasonMessage(result.error.message) };
  }
  const d = (Array.isArray(result.data) ? result.data[0] : result.data) as any;
  revalidatePath('/owner/dashboard');
  revalidatePath(`/owner/venues/${data.venue_id}/calendar`);
  revalidatePath(`/owner/venues/${data.venue_id}/bookings`);
  return { ok: true, public_code: d?.public_code as string | undefined };
}

// Block a court/slot for maintenance/offline
export async function createClosure(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const venueId = String(formData.get('venue_id') || '');
  const date = String(formData.get('date') || '');
  const start = String(formData.get('start_time') || '');
  const end = String(formData.get('end_time') || '');
  const courtId = String(formData.get('court_id') || '') || null;
  // pass to DB: convert local (IST assumed) to instants; server RPC validates membership
  const startsAt = localToInstant(date, start);
  const endsAt = localToInstant(date, end);
  const res = await supabase.rpc('create_closure', {
    p_venue_id: venueId,
    p_court_id: courtId,
    p_starts_at: startsAt,
    p_ends_at: endsAt,
    p_reason: String(formData.get('reason') || 'maintenance'),
  });
  if (res.error) return { error: reasonMessage(res.error.message) };
  revalidatePath(`/owner/venues/${venueId}/calendar`);
  return { ok: true };
}

export async function updatePriceRule(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const venueId = String(formData.get('venue_id') || '');
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in first.' };
  const price = Number(formData.get('price_per_hour_rupees'));
  if (!Number.isFinite(price) || price < 50) return { error: 'Price must be at least ₹50/hr' };

  const start = String(formData.get('start_time') || '').trim();
  const rawEnd = String(formData.get('end_time') || '').trim();
  if ((start && !rawEnd) || (!start && rawEnd)) {
    return { error: 'Provide both Start time and End time, or leave both blank for an all-day rule.' };
  }
  const end = rawEnd === '00:00' && start ? '23:59' : rawEnd;
  if (start && end && end.slice(0, 5) <= start.slice(0, 5)) {
    return { error: 'End time must be after Start time.' };
  }
  const ruleType = String(formData.get('rule_type') || 'peak_hours');
  const courtId = String(formData.get('court_id') || '').trim() || null;
  const startDateRaw = String(formData.get('start_date') || '').trim() || null;
  const endDateRaw = String(formData.get('end_date') || '').trim() || null;

  const startDate = startDateRaw;
  let endDate = endDateRaw;
  if (ruleType === 'special_date') {
    if (!startDate) return { error: 'Select a date for special-date pricing.' };
    if (!endDate) endDate = startDate;
    if (endDate < startDate) return { error: 'End date must be on or after start date.' };
  }

  const rawDays = formData
    .getAll('days_of_week')
    .map((v) => Number(v))
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
  const parsedDays = rawDays.length > 0 ? Array.from(new Set(rawDays)).sort((a, b) => a - b) : null;
  const daysOfWeek =
    ruleType === 'special_date'
      ? null
      : parsedDays ?? (ruleType === 'weekend' ? [0, 6] : ruleType === 'weekday' ? [1, 2, 3, 4, 5] : null);

  const name = String(formData.get('name') || `${ruleType} rule`).trim();
  const pricePaise = Math.round(price * 100);
  const dayBonus = !daysOfWeek ? 0 : daysOfWeek.length === 1 ? 50 : daysOfWeek.length <= 4 ? 25 : 10;
  const priority =
    (ruleType === 'special_date' ? 500 : ruleType === 'peak_hours' ? 300 : 100) +
    (ruleType === 'special_date' ? 0 : dayBonus);

  // Replace an existing recurring time-band rule with the exact same court, time
  // window, and day set instead of accumulating duplicate rows.
  if (ruleType !== 'special_date' && start && end && !startDate && !endDate) {
    let existingQuery = supabase
      .from('price_rules')
      .select('id, start_time, end_time, days_of_week')
      .eq('venue_id', venueId)
      .is('start_date', null)
      .is('end_date', null)
      .neq('rule_type', 'special_date');
    existingQuery = courtId ? existingQuery.eq('court_id', courtId) : existingQuery.is('court_id', null);
    const { data: existingRows } = await existingQuery;

    const targetStart = start.slice(0, 5);
    const targetEnd = end.slice(0, 5);
    const targetDaysKey = daysOfWeek ? daysOfWeek.join(',') : '';
    const matching = ((existingRows || []) as Array<{
      id: string;
      start_time: string | null;
      end_time: string | null;
      days_of_week: number[] | null;
    }>).filter((row) => {
      const rowStart = (row.start_time || '').slice(0, 5);
      const rowEnd = (row.end_time || '').slice(0, 5);
      const rowDays = Array.isArray(row.days_of_week) && row.days_of_week.length > 0
        ? [...row.days_of_week].sort((a, b) => a - b).join(',')
        : '';
      return rowStart === targetStart && rowEnd === targetEnd && rowDays === targetDaysKey;
    });

    if (matching.length > 0) {
      const [primary, ...duplicates] = matching;
      const { error: updateErr } = await supabase
        .from('price_rules')
        .update({
          name,
          rule_type: ruleType,
          price_per_hour_paise: pricePaise,
          priority,
          is_active: true,
        } as never)
        .eq('id', primary.id)
        .eq('venue_id', venueId);
      if (updateErr) return { error: updateErr.message };
      if (duplicates.length > 0) {
        await supabase
          .from('price_rules')
          .delete()
          .eq('venue_id', venueId)
          .in('id', duplicates.map((d) => d.id));
      }
      revalidateTag('public-venues');
      revalidatePath(`/owner/venues/${venueId}/pricing`);
      revalidatePath(`/owner/venues/${venueId}/calendar`);
      return { ok: true };
    }
  }

  const { error } = await supabase.from('price_rules').insert({
    venue_id: venueId,
    name,
    rule_type: ruleType,
    court_id: courtId,
    start_time: start || null,
    end_time: end || null,
    start_date: startDate,
    end_date: endDate,
    days_of_week: daysOfWeek,
    price_per_hour_paise: pricePaise,
    priority,
  } as never);
  if (error) return { error: error.message };
  revalidateTag('public-venues');
  revalidatePath(`/owner/venues/${venueId}/pricing`);
  revalidatePath(`/owner/venues/${venueId}/calendar`);
  return { ok: true };
}

export async function deletePriceRule(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const venueId = String(formData.get('venue_id') || '');
  const ruleId = String(formData.get('rule_id') || '');
  // Restrict by venue ownership via join  -  update only rows in venues owned by user
  const { data: v } = await supabase.from('venues').select('id').eq('id', venueId).eq('owner_user_id', (await supabase.auth.getUser()).data.user?.id || '');
  if (!v?.length) return { error: 'Not authorized' };
  const { error } = await supabase.from('price_rules').delete().eq('id', ruleId).eq('venue_id', venueId);
  if (error) return { error: error.message };
  revalidateTag('public-venues');
  revalidatePath(`/owner/venues/${venueId}/pricing`);
  return { ok: true };
}

export async function saveGalleryImages(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in first.' };
  const venueId = z.string().uuid().safeParse(String(formData.get('venue_id') || ''));
  if (!venueId.success) return { error: 'Invalid venue.' };
  let images: string[];
  try {
    images = JSON.parse(String(formData.get('gallery') || '[]'));
  } catch {
    return { error: 'Corrupt payload.' };
  }
  images = images.filter((u) => typeof u === 'string' && isSafePublicImageUrl(u)).slice(0, 12);
  const cover = String(formData.get('cover') || '');
  if (cover && !isSafePublicImageUrl(cover)) return { error: 'Cover image must be uploaded through BookTurfly storage.' };
  const { data: updatedVenue, error } = await supabase
    .from('venues')
    .update({ gallery_images: images, gallery_urls: images, cover_image: cover || null } as never)
    .eq('id', venueId.data)
    .eq('owner_user_id', auth.user.id)
    .select('slug')
    .maybeSingle();
  let finalError = error;
  let venueSlug = (updatedVenue as { slug?: string } | null)?.slug;
  if (finalError && (finalError.code === '42703' || /column .* does not exist/i.test(finalError.message || ''))) {
    const legacy = await supabase
      .from('venues')
      .update({ gallery_images: images, cover_image: cover || null })
      .eq('id', venueId.data)
      .eq('owner_user_id', auth.user.id)
      .select('slug')
      .maybeSingle();
    finalError = legacy.error;
    venueSlug = (legacy.data as { slug?: string } | null)?.slug;
  }
  if (finalError) return { error: finalError.message };
  revalidateTag('public-venues');
  revalidatePath(`/owner/venues/${venueId.data}/photos`);
  revalidatePath(`/owner/venues/${venueId.data}/website`);
  if (venueSlug) {
    revalidatePath(`/t/${venueSlug}`);
    revalidatePath(`/t/${venueSlug}/gallery`);
  }
  return { ok: true };
}

export async function setBookingStatus(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const bookingId = z.string().uuid().safeParse(String(formData.get('booking_id') || ''));
  const status = z.enum(['confirmed', 'checked_in', 'completed', 'cancelled_by_venue', 'no_show', 'expired']).safeParse(String(formData.get('status') || ''));
  if (!bookingId.success || !status.success) return { error: 'Invalid input.' };
  const reason = String(formData.get('reason') || '').trim();
  if (status.data === 'cancelled_by_venue' && reason.length < 3) {
    return { error: 'Add a short cancellation reason of at least 3 characters.' };
  }
  const res = await supabase.rpc('owner_set_booking_status', {
    p_booking_id: bookingId.data,
    p_status: status.data,
    p_reason: reason || null,
  });
  if (res.error) return { error: reasonMessage(res.error.message) };
  revalidatePath('/owner/venues/[venueId]/bookings', 'page');
  return { ok: true };
}

export async function inviteStaff(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in first.' };
  const venueId = z.string().uuid().safeParse(String(formData.get('venue_id') || ''));
  const email = z.string().email().safeParse(String(formData.get('email') || '').toLowerCase());
  const role = z.enum(['manager', 'staff', 'bookings_only']).safeParse(String(formData.get('role') || 'staff'));
  if (!venueId.success || !email.success || !role.success) return { error: 'Enter a valid email and role.' };

  const [{ count: memberCount }, { count: inviteCount }] = await Promise.all([
    supabase
      .from('venue_members')
      .select('user_id', { count: 'exact', head: true })
      .eq('venue_id', venueId.data)
      .neq('role', 'owner'),
    supabase
      .from('staff_invitations')
      .select('id', { count: 'exact', head: true })
      .eq('venue_id', venueId.data)
      .is('accepted_at', null),
  ]);
  if ((memberCount ?? 0) + (inviteCount ?? 0) >= 5) {
    return { error: 'Maximum 5 staff members allowed per venue. Revoke an unused invite or member first.' };
  }

  const { randomBytes, createHash } = await import('crypto');
  const token = randomBytes(24).toString('hex');
  const tokenHash = createHash('sha256').update(token).digest('hex');

  const { error } = await supabase.from('staff_invitations').upsert({
    venue_id: venueId.data,
    email: email.data,
    role: role.data,
    token_hash: tokenHash,
    invited_by: auth.user.id,
    status: 'pending',
    expires_at: new Date(Date.now() + 7 * 86_400_000).toISOString(),
  } as never, { onConflict: 'venue_id,email' });
  if (error) return { error: error.message };

  const invitePath = `/staff/accept?token=${token}`;
  const { sendTransactionalEmail } = await import('@/lib/notifications/email');
  const { data: venueRow } = await supabase.from('venues').select('name').eq('id', venueId.data).maybeSingle();
  const base = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const mail = await sendTransactionalEmail({
    to: email.data,
    subject: `Staff invitation  -  ${(venueRow as any)?.name || 'BookTurfly venue'}`,
    text: `You have been invited as ${role.data.replace(/_/g, ' ')} for ${(venueRow as any)?.name || 'a BookTurfly venue'}.\n\nAccept: ${base}${invitePath}\n\nThis link expires in 7 days. If you were not expecting this, ignore it.`,
  });
  if (mail.configured) {
    try {
      const { supabaseAdminClient } = await import('@/lib/supabase/admin');
      const admin = supabaseAdminClient();
      await admin.from('notification_outbox').insert({
        channel: 'email',
        recipient: email.data,
        subject: `Staff invitation  -  ${(venueRow as any)?.name || 'BookTurfly venue'}`,
        status: mail.sent ? 'sent' : 'failed',
        provider: mail.provider,
        error: mail.error || null,
        venue_id: venueId.data,
        created_by: auth.user.id,
        sent_at: mail.sent ? new Date().toISOString() : null,
      });
    } catch {
      /* outbox is best-effort; copy link remains authoritative */
    }
  }

  revalidatePath(`/owner/venues/${venueId.data}/staff`);
  return { ok: true, invite_link: invitePath, emailed: mail.sent, email_configured: mail.configured, email_error: mail.error };
}

export async function addExpense(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in first.' };
  const parsed = z.object({
    venue_id: z.string().uuid(),
    spent_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    category: z.string().min(2).max(60),
    description: z.string().max(300).optional(),
    amount: z.number().int().min(1),
  }).safeParse({
    venue_id: String(formData.get('venue_id') || ''),
    spent_on: String(formData.get('spent_on') || ''),
    category: String(formData.get('category') || ''),
    description: String(formData.get('description') || '') || undefined,
    amount: Math.round(Number(formData.get('amount_rupees') || 0) * 100),
  });
  if (!parsed.success) return { error: 'Enter category and a valid amount.' };
  const { error } = await supabase.from('expenses').insert({
    venue_id: parsed.data.venue_id,
    spent_on: parsed.data.spent_on,
    category: parsed.data.category,
    description: parsed.data.description || null,
    amount_paise: parsed.data.amount,
    created_by: auth.user.id,
  } as never);
  if (error) return { error: error.message };
  revalidatePath(`/owner/venues/${parsed.data.venue_id}/expenses`);
  return { ok: true };
}

export async function replyToReview(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const reviewId = z.string().uuid().safeParse(String(formData.get('review_id') || ''));
  const reply = z.string().min(1).max(1000).safeParse(String(formData.get('reply') || ''));
  if (!reviewId.success || !reply.success) return { error: 'Write a reply first.' };
  const { error } = await supabase.from('reviews').update({ owner_reply: reply.data }).eq('id', reviewId.data);
  if (error) return { error: error.message };
  const venueId = String(formData.get('venue_id') || '');
  if (venueId) revalidatePath(`/owner/venues/${venueId}/reviews`);
  return { ok: true };
}

export async function updateVenueWebsite(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const venueId = z.string().uuid().safeParse(String(formData.get('venue_id') || ''));
  if (!venueId.success) return { error: 'Invalid venue.' };
  const color = String(formData.get('theme_color') || '#0B241A');
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) return { error: 'Theme colour must be a hex value.' };
  const rawLogo = String(formData.get('logo_url') || '');
  if (rawLogo && !isSafePublicImageUrl(rawLogo)) return { error: 'Logo must be uploaded through BookTurfly storage.' };
  const instagram = String(formData.get('instagram') || '');
  const facebook = String(formData.get('facebook') || '');
  const website = String(formData.get('website') || '');
  const safeInstagram = instagram ? safeSocialUrl(instagram) : null;
  const safeFacebook = facebook ? safeSocialUrl(facebook) : null;
  const safeWebsite = website ? safeExternalUrl(website) : null;
  if (instagram && !safeInstagram) return { error: 'Instagram must be an HTTPS Instagram link.' };
  if (facebook && !safeFacebook) return { error: 'Facebook must be an HTTPS Facebook link.' };
  if (website && !safeWebsite) return { error: 'Website must be a public HTTPS link.' };
  const updates = {
    logo_url: rawLogo || null,
    theme_color: color,
    seo_title: String(formData.get('seo_title') || '') || null,
    seo_description: String(formData.get('seo_description') || '') || null,
    social_links: {
      instagram: safeInstagram || '',
      facebook: safeFacebook || '',
      website: safeWebsite || '',
    },
  };
  const { error } = await supabase.from('venues').update(updates).eq('id', venueId.data);
  if (error) return { error: error.message };
  revalidatePath(`/owner/venues/${venueId.data}/website`);
  return { ok: true };
}
export async function requestPlanChange(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const venueId = z.string().uuid().safeParse(String(formData.get('venue_id') || ''));
  const plan = z.string().min(2).max(40).safeParse(String(formData.get('plan') || ''));
  if (!venueId.success || !plan.success) return { error: 'Invalid request.' };
  const res = await supabase.rpc('owner_request_upgrade', {
    p_venue_id: venueId.data,
    p_target_plan: plan.data,
    p_note: String(formData.get('note') || '') || null,
  });
  if (res.error) return { error: reasonMessage(res.error.message) };
  revalidatePath('/owner/subscription');
  return { ok: true, ticket_id: res.data };
}
export async function archiveVenue(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const venueId = z.string().uuid().safeParse(String(formData.get('venue_id') || ''));
  if (!venueId.success) return { error: 'Invalid venue.' };
  const res = await supabase.rpc('owner_archive_venue', { p_venue_id: venueId.data });
  if (res.error) {
    const map: Record<string, string> = {
      future_bookings_exist: 'Archive is blocked while future confirmed bookings exist.',
      not_authorized: 'Only the venue owner or a manager can archive this venue.',
    };
    return { error: map[res.error.message] || res.error.message };
  }
  revalidatePath('/owner/venues');
  revalidatePath('/owner/dashboard');
  return { ok: true };
}

export async function createCoupon(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in first.' };
  const parsed = z.object({
    venue_id: z.string().uuid(),
    code: z.string().regex(/^[A-Za-z0-9_-]{3,24}$/),
    label: z.string().max(80).optional(),
    discount_percent: z.number().int().min(1).max(100),
    max_discount_rupees: z.number().int().min(0).optional(),
    max_redemptions: z.number().int().min(1).optional(),
    ends_at: z.string().optional(),
  }).safeParse({
    venue_id: String(formData.get('venue_id') || ''),
    code: String(formData.get('code') || '').toUpperCase(),
    label: String(formData.get('label') || '') || undefined,
    discount_percent: Number(formData.get('discount_percent') || 0),
    max_discount_rupees: Number(formData.get('max_discount_rupees') || 0) || undefined,
    max_redemptions: Number(formData.get('max_redemptions') || 0) || undefined,
    ends_at: String(formData.get('ends_at') || '') || undefined,
  });
  if (!parsed.success) return { error: 'Enter a valid code and discount (1-100%).' };
  const { error } = await supabase.from('coupons').insert({
    venue_id: parsed.data.venue_id,
    code: parsed.data.code,
    label: parsed.data.label || null,
    discount_percent: parsed.data.discount_percent,
    max_discount_paise: parsed.data.max_discount_rupees ? parsed.data.max_discount_rupees * 100 : null,
    max_redemptions: parsed.data.max_redemptions || null,
    ends_at: parsed.data.ends_at ? new Date(`${parsed.data.ends_at}T23:59:59+05:30`).toISOString() : null,
    created_by: auth.user.id,
  } as never);
  if (error) return { error: error.code === '23505' ? 'That code already exists for this venue.' : error.message };
  revalidatePath(`/owner/venues/${parsed.data.venue_id}/coupons`);
  return { ok: true };
}

export async function toggleCoupon(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const id = z.string().uuid().safeParse(String(formData.get('coupon_id') || ''));
  const active = String(formData.get('is_active') || '') === 'true';
  const venueId = String(formData.get('venue_id') || '');
  if (!id.success) return { error: 'Invalid coupon.' };
  const { error } = await supabase.from('coupons').update({ is_active: !active }).eq('id', id.data);
  if (error) return { error: error.message };
  revalidatePath(`/owner/venues/${venueId}/coupons`);
  return { ok: true };
}

export async function addPartner(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in first.' };
  const parsed = z.object({
    venue_id: z.string().uuid(),
    name: z.string().min(2).max(80),
    email: z.string().email().optional().or(z.literal('')),
    phone: z.string().max(15).optional(),
    share_percent: z.number().min(0).max(100),
  }).safeParse({
    venue_id: String(formData.get('venue_id') || ''),
    name: String(formData.get('name') || '').trim(),
    email: String(formData.get('email') || ''),
    phone: String(formData.get('phone') || '').replace(/\D/g, ''),
    share_percent: Number(formData.get('share_percent') || 0),
  });
  if (!parsed.success) return { error: 'Enter a partner name and share percentage.' };
  const { error } = await supabase.from('partners').insert({
    venue_id: parsed.data.venue_id,
    name: parsed.data.name,
    email: parsed.data.email || null,
    phone: parsed.data.phone || null,
    share_bps: Math.round(parsed.data.share_percent * 100),
    created_by: auth.user.id,
  } as never);
  if (error) return { error: error.message };
  revalidatePath(`/owner/venues/${parsed.data.venue_id}/partners`);
  return { ok: true };
}

export async function requestVenueDomain(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in first.' };
  const venueId = z.string().uuid().safeParse(String(formData.get('venue_id') || ''));
  const domain = z
    .string()
    .min(4)
    .max(253)
    .regex(/^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/i)
    .safeParse(String(formData.get('domain') || '').toLowerCase().trim());
  if (!venueId.success || !domain.success) return { error: 'Enter a valid domain (e.g. book.yourvenue.in).' };
  const { randomBytes } = await import('crypto');
  const token = `turfly-verify-${randomBytes(12).toString('hex')}`;
  const { error } = await supabase.from('venue_domains').insert({
    venue_id: venueId.data,
    domain: domain.data,
    verification_token: token,
    status: 'pending',
    created_by: auth.user.id,
  } as never);
  if (error) return { error: error.code === '23505' ? 'That domain is already requested.' : error.message };

  // Automatically provision the custom domain on Vercel when VERCEL_API_TOKEN + VERCEL_PROJECT_ID are configured.
  const { addDomainToVercelProject, isVercelDomainsConfigured } = await import('@/lib/domains/vercel-domains');
  if (isVercelDomainsConfigured()) {
    await addDomainToVercelProject(domain.data).catch(() => null);
  }

  revalidatePath(`/owner/venues/${venueId.data}/website`);
  return { ok: true };
}
export async function createPromotion(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in first.' };
  const parsed = z.object({
    venue_id: z.string().uuid(),
    label: z.string().min(2).max(60),
    court_id: z.string().uuid().optional(),
    discount_percent: z.number().int().min(1).max(90),
    max_discount_rupees: z.number().int().min(0).optional(),
    start_date: z.string().optional(),
    end_date: z.string().optional(),
    start_time: z.string().optional(),
    end_time: z.string().optional(),
    days_of_week: z.array(z.number().int().min(0).max(6)).optional(),
  }).safeParse({
    venue_id: String(formData.get('venue_id') || ''),
    label: String(formData.get('label') || '').trim(),
    court_id: String(formData.get('court_id') || '') || undefined,
    discount_percent: Number(formData.get('discount_percent') || 0),
    max_discount_rupees: Number(formData.get('max_discount_rupees') || 0) || undefined,
    start_date: String(formData.get('start_date') || '') || undefined,
    end_date: String(formData.get('end_date') || '') || undefined,
    start_time: String(formData.get('start_time') || '') || undefined,
    end_time: String(formData.get('end_time') || '') || undefined,
    days_of_week: formData.getAll('days').map((d) => Number(d)).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6),
  });
  if (!parsed.success) return { error: 'Enter an offer label and discount between 1-90%.' };
  const v = parsed.data;
  const membership = await supabase.from('venue_members').select('role').eq('venue_id', v.venue_id).eq('user_id', auth.user.id).maybeSingle();
  if (!membership.data || !['owner', 'manager'].includes((membership.data as any).role)) return { error: 'You do not have permission to manage promotions for this venue.' };
  if (v.court_id) {
    const court = await supabase.from('courts').select('id').eq('id', v.court_id).eq('venue_id', v.venue_id).maybeSingle();
    if (!court.data) return { error: 'That court does not belong to this venue.' };
  }
  if ((v.start_time && !v.end_time) || (!v.start_time && v.end_time)) return { error: 'Set both start and end times, or leave both empty for all day.' };
  if (v.start_date && v.end_date && v.end_date < v.start_date) return { error: 'The end date must be after the start date.' };
  const { error } = await supabase.from('promotions').insert({
    venue_id: v.venue_id,
    label: v.label,
    court_id: v.court_id || null,
    discount_percent: v.discount_percent,
    max_discount_paise: v.max_discount_rupees ? v.max_discount_rupees * 100 : null,
    start_date: v.start_date || null,
    end_date: v.end_date || null,
    start_time: v.start_time || null,
    end_time: v.end_time || null,
    days_of_week: v.days_of_week?.length ? v.days_of_week : null,
    created_by: auth.user.id,
  } as never);
  if (error) return { error: error.message };
  revalidatePath(`/owner/venues/${v.venue_id}/promotions`);
  return { ok: true };
}

export async function togglePromotion(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: 'Sign in first.' };
  const promotionId = z.string().uuid().safeParse(String(formData.get('promotion_id') || ''));
  const venueId = z.string().uuid().safeParse(String(formData.get('venue_id') || ''));
  if (!promotionId.success || !venueId.success) return { error: 'Invalid promotion.' };
  const membership = await supabase.from('venue_members').select('role').eq('venue_id', venueId.data).eq('user_id', auth.user.id).maybeSingle();
  if (!membership.data || !['owner', 'manager'].includes((membership.data as any).role)) return { error: 'Not authorized.' };
  const { error } = await supabase.from('promotions').update({ is_active: String(formData.get('active') || '') !== 'true', updated_at: new Date().toISOString() } as never)
    .eq('id', promotionId.data).eq('venue_id', venueId.data);
  if (error) return { error: error.message };
  revalidatePath(`/owner/venues/${venueId.data}/promotions`);
  return { ok: true };
}

export async function deletePromotion(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: 'Sign in first.' };
  const promotionId = z.string().uuid().safeParse(String(formData.get('promotion_id') || ''));
  const venueId = z.string().uuid().safeParse(String(formData.get('venue_id') || ''));
  if (!promotionId.success || !venueId.success) return { error: 'Invalid promotion.' };
  const membership = await supabase.from('venue_members').select('role').eq('venue_id', venueId.data).eq('user_id', auth.user.id).maybeSingle();
  if (!membership.data || !['owner', 'manager'].includes((membership.data as any).role)) return { error: 'Not authorized.' };
  const { error } = await supabase.from('promotions').delete().eq('id', promotionId.data).eq('venue_id', venueId.data);
  if (error) return { error: error.message };
  revalidatePath(`/owner/venues/${venueId.data}/promotions`);
  return { ok: true };
}
export async function saveWebsiteBranding(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const venueId = z.string().uuid().safeParse(String(formData.get('venue_id') || ''));
  if (!venueId.success) return { error: 'Invalid venue.' };
  let config: Record<string, unknown>;
  try {
    config = JSON.parse(String(formData.get('config') || '{}'));
  } catch {
    return { error: 'Invalid branding configuration.' };
  }
  const theme = String(config.theme || 'field-green');
  if (!['field-green', 'midnight-arena', 'clean-court'].includes(theme)) return { error: 'Unknown theme.' };
  const accent = config.accent ? String(config.accent) : null;
  if (accent && !/^#[0-9a-fA-F]{6}$/.test(accent)) return { error: 'Accent must be a 6-digit hex colour.' };
  if (config.logoUrl && !isSafePublicImageUrl(String(config.logoUrl))) return { error: 'Logo must be uploaded through BookTurfly storage.' };
  if (config.heroImage && !isSafePublicImageUrl(String(config.heroImage))) return { error: 'Hero image must be uploaded through BookTurfly storage.' };
  if (Array.isArray(config.gallery) && config.gallery.some((image) => !isSafePublicImageUrl(String(image)))) {
    return { error: 'One or more gallery images are not from approved storage.' };
  }
  const socials = config.socials;
  if (socials && typeof socials === 'object') {
    for (const [key, value] of Object.entries(socials as Record<string, unknown>)) {
      if (!value) continue;
      const safe = key === 'website' ? safeExternalUrl(String(value)) : safeSocialUrl(String(value));
      if (!safe) return { error: `The ${key} social link is not allowed.` };
      (socials as Record<string, string>)[key] = safe;
    }
  }
  const res = await supabase.rpc('save_branding_draft', { p_venue_id: venueId.data, p_config: config });
  if (res.error) return { error: res.error.message };
  revalidatePath(`/owner/venues/${venueId.data}/website`);
  return { ok: true, version: (Array.isArray(res.data) ? res.data[0] : res.data) };
}

export async function publishWebsiteBranding(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const venueId = z.string().uuid().safeParse(String(formData.get('venue_id') || ''));
  const versionId = z.string().uuid().safeParse(String(formData.get('version_id') || ''));
  if (!venueId.success || !versionId.success) return { error: 'Invalid branding version.' };
  const res = await supabase.rpc('publish_branding', { p_venue_id: venueId.data, p_version_id: versionId.data });
  if (res.error) {
    return { error: res.error.message.includes('phone_verification_required') ? 'Verify your mobile before publishing website changes.' : res.error.message };
  }
  revalidatePath(`/owner/venues/${venueId.data}/website`);
  revalidatePath(`/t/${String(formData.get('slug') || '')}`);
  return { ok: true };
}
type ActionClient = Awaited<ReturnType<typeof supabaseServerActionClient>>;

async function requireVenuePermission(
  supabase: ActionClient,
  venueId: string,
  permission: 'manage_bookings' | 'cancel_bookings' | 'mark_collected'
): Promise<{ ok: true; userId: string } | { ok: false; error: string }> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { ok: false, error: 'Sign in again to continue.' };

  const [memberRes, ownedRes] = await Promise.all([
    supabase
      .from('venue_members')
      .select('role')
      .eq('venue_id', venueId)
      .eq('user_id', auth.user.id)
      .maybeSingle(),
    supabase
      .from('venues')
      .select('id')
      .eq('id', venueId)
      .eq('owner_user_id', auth.user.id)
      .maybeSingle(),
  ]);

  if (!memberRes.data && !ownedRes.data) {
    return { ok: false, error: 'You do not have access to this venue.' };
  }

  const permissionRes = await supabase.rpc('has_venue_permission', {
    p_venue_id: venueId,
    p_permission: permission,
  });
  if (permissionRes.error) {
    return { ok: false, error: 'The server could not verify your venue permission. Refresh and retry.' };
  }
  if (permissionRes.data !== true) {
    return { ok: false, error: 'Your venue role does not include the permission required for this action.' };
  }
  return { ok: true, userId: auth.user.id };
}

function mapBookingMutationError(message: string | null | undefined): string {
  const text = (message || '').toLowerCase();
  if (text.includes('not_authenticated')) return 'Your session expired. Sign in again and retry.';
  if (text.includes('not_authorized')) return 'You do not have access to this booking.';
  if (text.includes('permission_denied')) return 'Your venue role does not include the permission required for this action.';
  if (text.includes('booking_not_found')) return 'That booking no longer exists.';
  if (text.includes('invalid_transition') || text.includes('invalid_state')) {
    return 'This booking cannot be changed from its current state. Refresh and retry.';
  }
  if (text.includes('slot_not_available')) return 'That slot is taken or blocked. Choose another time.';
  if (text.includes('outside_operating_hours')) return 'The venue is closed at that time.';
  if (text.includes('reschedule_window_closed')) return 'The reschedule window has closed for this booking.';
  if (text.includes('paid_reschedule_price_mismatch')) {
    return 'A paid booking cannot move to a differently priced slot. Cancel and rebook instead.';
  }
  if (text.includes('invalid_time_window')) return 'Choose a future time with a valid duration.';
  if (text.includes('sport_not_supported')) return 'That court does not support the selected sport.';
  return 'The booking change could not be completed. Refresh and retry.';
}

function mapWalkInCollectionError(message: string | null | undefined): string {
  const text = (message || '').toLowerCase();
  if (text.includes('amount_exceeds_outstanding')) return 'The collection is higher than the booking balance.';
  if (text.includes('booking_already_paid')) return 'This booking is already fully paid.';
  if (text.includes('invalid_method')) return 'Choose cash or UPI for the collection.';
  if (text.includes('permission_denied')) return 'Your role cannot record collections for this venue.';
  if (text.includes('invalid_booking_state')) return 'The collection cannot be recorded for this booking.';
  return 'The booking was created, but the collection could not be recorded. Record it from Payments.';
}

export async function createWalkInBooking(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const parsed = z
    .object({
      venue_id: z.string().uuid(),
      court_id: z.string().uuid(),
      sport_slug: z.string().trim().min(1).max(40),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      start_time: z.string().regex(/^\d{2}:\d{2}$/),
      duration_minutes: z.number().int().min(15).max(300),
      customer_name: z.string().trim().min(2).max(80),
      customer_phone: z.string().trim().min(10).max(20),
      notes: z.string().trim().max(300).optional().default(''),
      collect_now: z.boolean(),
      collect_method: z.enum(['cash', 'upi']),
      collect_amount_rupees: z.string().trim().max(24).optional().default(''),
    })
    .safeParse({
      venue_id: String(formData.get('venue_id') || ''),
      court_id: String(formData.get('court_id') || ''),
      sport_slug: String(formData.get('sport_slug') || ''),
      date: String(formData.get('date') || ''),
      start_time: String(formData.get('start_time') || ''),
      duration_minutes: Number(formData.get('duration_minutes') || 60),
      customer_name: String(formData.get('customer_name') || ''),
      customer_phone: String(formData.get('customer_phone') || ''),
      notes: String(formData.get('notes') || ''),
      collect_now: String(formData.get('collect_now') || '') === 'on',
      collect_method: String(formData.get('collect_method') || 'cash'),
      collect_amount_rupees: String(formData.get('collect_amount_rupees') || ''),
    });

  if (!parsed.success) {
    return { error: 'Add the customer name, phone and a valid slot.' };
  }

  const data = parsed.data;
  const phoneDigits = data.customer_phone.replace(/\D/g, '');
  if (phoneDigits.length < 10 || phoneDigits.length > 15) {
    return { error: 'Enter a valid customer mobile number.' };
  }

  const guard = await requireVenuePermission(supabase, data.venue_id, 'manage_bookings');
  if (!guard.ok) return { error: guard.error };

  let collectPaise = 0;
  if (data.collect_now) {
    const parsedAmount = parseRupeesToPaise(data.collect_amount_rupees);
    if (parsedAmount === null || parsedAmount <= 0) {
      return { error: 'Enter a positive collection amount with up to 2 decimal places.' };
    }
    collectPaise = parsedAmount;
  }

  const created = await supabase.rpc('create_manual_booking', {
    p_venue_id: data.venue_id,
    p_court_id: data.court_id,
    p_sport_slug: data.sport_slug,
    p_date: data.date,
    p_start_time: data.start_time,
    p_duration_minutes: data.duration_minutes,
    p_customer_name: data.customer_name,
    p_customer_phone: phoneDigits,
    p_notes: data.notes || null,
    p_source: 'manual_walk_in',
  });
  if (created.error) return { error: mapBookingMutationError(created.error.message) };

  const row = (Array.isArray(created.data) ? created.data[0] : created.data) as Record<string, unknown> | null;
  const bookingId = typeof row?.booking_id === 'string' ? row.booking_id : '';
  const publicCode = typeof row?.public_code === 'string' ? row.public_code : '';
  const amountPaise = Number(row?.amount_paise) || 0;
  if (!bookingId || !publicCode) {
    return { error: 'The booking was created but the confirmation could not be read. Check Bookings.' };
  }

  let collectionError: string | null = null;
  if (data.collect_now) {
    if (collectPaise > amountPaise) {
      collectionError = 'The collection is higher than the booking total, so it was not recorded.';
    } else {
      const collected = await supabase.rpc('record_offline_collection', {
        p_booking_id: bookingId,
        p_amount_paise: collectPaise,
        p_method: data.collect_method,
        p_note: 'Walk-in booking collection',
        p_idempotency_key: randomUUID(),
      });
      if (collected.error) collectionError = mapWalkInCollectionError(collected.error.message);
    }
  }

  revalidatePath('/owner/dashboard');
  revalidatePath(`/owner/venues/${data.venue_id}/calendar`);
  revalidatePath(`/owner/venues/${data.venue_id}/bookings`);
  revalidatePath(`/owner/venues/${data.venue_id}/payments`);
  revalidatePath(`/owner/venues/${data.venue_id}/cash`);

  return {
    ok: true,
    booking_id: bookingId,
    public_code: publicCode,
    amount_paise: amountPaise,
    collected_paise: data.collect_now && !collectionError ? collectPaise : 0,
    collection_error: collectionError,
  };
}

export async function cancelBookingWithReason(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const parsed = z
    .object({
      booking_id: z.string().uuid(),
      reason: z.string().trim().min(3).max(300),
    })
    .safeParse({
      booking_id: String(formData.get('booking_id') || ''),
      reason: String(formData.get('reason') || ''),
    });
  if (!parsed.success) return { error: 'Add a short cancellation reason of at least 3 characters.' };

  const bookingRes = await supabase
    .from('bookings')
    .select('id, venue_id, status')
    .eq('id', parsed.data.booking_id)
    .maybeSingle();
  if (bookingRes.error || !bookingRes.data) return { error: 'That booking was not found.' };
  const booking = bookingRes.data as { id: string; venue_id: string; status: string };

  const guard = await requireVenuePermission(supabase, booking.venue_id, 'cancel_bookings');
  if (!guard.ok) return { error: guard.error };

  const result = await supabase.rpc('owner_set_booking_status', {
    p_booking_id: parsed.data.booking_id,
    p_status: 'cancelled_by_venue',
    p_reason: parsed.data.reason,
  });
  if (result.error) return { error: mapBookingMutationError(result.error.message) };

  revalidatePath('/owner/dashboard');
  revalidatePath(`/owner/venues/${booking.venue_id}/bookings`);
  revalidatePath(`/owner/venues/${booking.venue_id}/calendar`);
  revalidatePath(`/owner/venues/${booking.venue_id}/payments`);

  const row = (result.data || {}) as Record<string, unknown>;
  return { ok: true, refund_paise: Number(row.refund_paise) || 0 };
}

export async function rescheduleBookingWithReason(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const parsed = z
    .object({
      booking_id: z.string().uuid(),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      start_time: z.string().regex(/^\d{2}:\d{2}$/),
      duration_minutes: z.number().int().min(15).max(300),
      reason: z.string().trim().min(3).max(300),
    })
    .safeParse({
      booking_id: String(formData.get('booking_id') || ''),
      date: String(formData.get('date') || ''),
      start_time: String(formData.get('start_time') || ''),
      duration_minutes: Number(formData.get('duration_minutes') || 60),
      reason: String(formData.get('reason') || ''),
    });
  if (!parsed.success) return { error: 'Choose a new date, time and add a short reason.' };

  const bookingRes = await supabase
    .from('bookings')
    .select('id, venue_id, status')
    .eq('id', parsed.data.booking_id)
    .maybeSingle();
  if (bookingRes.error || !bookingRes.data) return { error: 'That booking was not found.' };
  const booking = bookingRes.data as { id: string; venue_id: string; status: string };

  const guard = await requireVenuePermission(supabase, booking.venue_id, 'manage_bookings');
  if (!guard.ok) return { error: guard.error };

  const result = await supabase.rpc('reschedule_booking', {
    p_booking_id: parsed.data.booking_id,
    p_date: parsed.data.date,
    p_start_time: parsed.data.start_time,
    p_duration_minutes: parsed.data.duration_minutes,
  });
  if (result.error) return { error: mapBookingMutationError(result.error.message) };

  revalidatePath('/owner/dashboard');
  revalidatePath(`/owner/venues/${booking.venue_id}/bookings`);
  revalidatePath(`/owner/venues/${booking.venue_id}/calendar`);
  revalidatePath(`/owner/venues/${booking.venue_id}/payments`);

  return { ok: true, reason_stored: false };
}

export async function setCustomerReviewOptOut(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const parsed = z
    .object({
      venue_id: z.string().uuid(),
      phone: z.string().trim().min(8).max(20),
      opt_out: z.boolean(),
    })
    .safeParse({
      venue_id: String(formData.get('venue_id') || ''),
      phone: String(formData.get('phone') || ''),
      opt_out: String(formData.get('opt_out') || '') === 'true',
    });
  if (!parsed.success) return { error: 'Invalid customer or venue.' };

  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in again to continue.' };

  const [memberRes, venueRes] = await Promise.all([
    supabase
      .from('venue_members')
      .select('role')
      .eq('venue_id', parsed.data.venue_id)
      .eq('user_id', auth.user.id)
      .maybeSingle(),
    supabase
      .from('venues')
      .select('owner_user_id')
      .eq('id', parsed.data.venue_id)
      .maybeSingle(),
  ]);
  const role =
    (venueRes.data as { owner_user_id?: string } | null)?.owner_user_id === auth.user.id
      ? 'owner'
      : (memberRes.data as { role?: string } | null)?.role;
  if (role !== 'owner' && role !== 'manager') {
    return { error: 'Only owners and managers can change review opt-outs.' };
  }

  const digits = parsed.data.phone.replace(/\D/g, '');
  const normalized =
    digits.length === 10 && /^[6-9]/.test(digits)
      ? `+91${digits}`
      : digits.length === 12 && digits.startsWith('91')
        ? `+${digits}`
        : digits.length >= 8 && digits.length <= 15
          ? `+${digits}`
          : null;
  if (!normalized) return { error: 'This customer does not have a valid mobile number.' };

  if (parsed.data.opt_out) {
    const { error } = await supabase.from('review_suppressions').upsert(
      {
        venue_id: parsed.data.venue_id,
        phone_normalized: normalized,
        reason: 'owner_request',
        created_by: auth.user.id,
      } as never,
      { onConflict: 'venue_id,phone_normalized' }
    );
    if (error) return { error: 'The review opt-out could not be saved. Refresh and retry.' };
  } else {
    const { error } = await supabase
      .from('review_suppressions')
      .delete()
      .eq('venue_id', parsed.data.venue_id)
      .eq('phone_normalized', normalized);
    if (error) return { error: 'The review opt-out could not be removed. Refresh and retry.' };
  }

  revalidatePath(`/owner/venues/${parsed.data.venue_id}/customers`);
  revalidatePath(`/owner/venues/${parsed.data.venue_id}/review-requests`);
  return { ok: true };
}

export async function updateVenueSportsAndCourts(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in first.' };

  const venueId = z.string().uuid().safeParse(String(formData.get('venue_id') || ''));
  if (!venueId.success) return { error: 'Invalid venue.' };

  const permission = await supabase.rpc('has_venue_permission', {
    p_venue_id: venueId.data,
    p_permission: 'manage_resources',
  });
  if (permission.error || permission.data !== true) {
    return { error: 'You do not have permission to change sports for this venue.' };
  }

  let parsedPayload: unknown;
  try {
    parsedPayload = JSON.parse(String(formData.get('payload') || ''));
  } catch {
    return { error: 'Invalid sports payload.' };
  }

  const sportSlugSchema = z.string().trim().min(1).max(40).regex(/^[a-z0-9][a-z0-9-]*$/);
  const inputSchema = z.object({
    sports: z.array(sportSlugSchema).min(1).max(40),
    courts: z.array(
      z.object({
        id: z.string().uuid(),
        supported_sports: z.array(sportSlugSchema).min(1).max(40),
      }),
    ).max(30),
  });
  const parsed = inputSchema.safeParse(parsedPayload);
  if (!parsed.success) {
    return { error: 'Select at least one valid sport for your venue and each court.' };
  }

  const mergedSports = Array.from(
    new Set([
      ...parsed.data.sports,
      ...parsed.data.courts.flatMap((court) => court.supported_sports),
    ]),
  ).slice(0, 40);

  const { data: venueRow } = await supabase
    .from('venues')
    .select('slug')
    .eq('id', venueId.data)
    .maybeSingle();

  const { error: venueErr } = await supabase
    .from('venues')
    .update({ sports: mergedSports, updated_at: new Date().toISOString() } as never)
    .eq('id', venueId.data);
  if (venueErr) return { error: venueErr.message };

  for (const court of parsed.data.courts) {
    const { error: courtErr } = await supabase
      .from('courts')
      .update({ supported_sports: Array.from(new Set(court.supported_sports)) } as never)
      .eq('id', court.id)
      .eq('venue_id', venueId.data);
    if (courtErr) return { error: courtErr.message };
  }

  revalidateTag('public-venues');
  revalidatePath(`/owner/venues/${venueId.data}/settings`);
  revalidatePath(`/owner/venues/${venueId.data}/calendar`);
  const slug = (venueRow as { slug?: string } | null)?.slug;
  if (slug) revalidatePath(`/t/${slug}`);
  return { ok: true };
}

export async function getReviewEmailDeliveryState() {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { signedIn: false, configured: false, implemented: false };
  const { emailConfigured } = await import('@/lib/notifications/email');
  return { signedIn: true, configured: emailConfigured(), implemented: false };
}

function localToInstant(date: string, time: string): string {
  // Asia/Kolkata fixed +05:30 (venue tz default); instants stored in UTC ISO
  return new Date(`${date}T${time}:00+05:30`).toISOString();
}

function reasonMessage(raw: string): string {
  const text = (raw || '').toLowerCase();
  if (text.includes('not_authenticated')) return 'Your session expired. Sign in again and retry.';
  if (text.includes('permission_denied')) return 'Your venue role does not include Manage bookings.';
  if (text.includes('court_not_found')) return 'That court is inactive or unavailable.';
  if (text.includes('invalid_time_window')) return 'Choose a valid start time and duration (15-300 min).';
  if (text.includes('slot_not_available')) return 'That slot conflicts with an existing booking, hold or closure.';
  if (text.includes('outside_operating_hours')) return 'The time is outside the venue opening hours for that weekday.';
  if (text.includes('not_authorized')) return 'You do not have access to manage this venue.';
  if (text.includes('sport_not_supported')) return 'That court does not support the selected sport.';
  return 'Could not save booking. Check your fields and try again.';
}

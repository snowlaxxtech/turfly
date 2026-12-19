import type { SupabaseClient } from '@supabase/supabase-js';
import {
  isSafePublicImageUrl,
  safeExternalUrl,
  safeGoogleMapsUrl,
  safeSocialUrl,
} from '@/lib/url-safety';

export function buildDefaultPriceRules(
  venueId: string,
  weekdayPaise: number,
  weekendPaise: number,
) {
  return [
    {
      venue_id: venueId,
      name: 'Weekday rate',
      rule_type: 'weekday',
      days_of_week: [1, 2, 3, 4, 5] as number[] | null,
      price_per_hour_paise: weekdayPaise,
      priority: 100,
    },
    {
      venue_id: venueId,
      name: 'Weekend rate',
      rule_type: 'weekend',
      days_of_week: [0, 6] as number[] | null,
      price_per_hour_paise: weekendPaise,
      priority: 100,
    },
    {
      venue_id: venueId,
      name: 'Default rate',
      rule_type: 'default',
      days_of_week: null as number[] | null,
      price_per_hour_paise: weekdayPaise,
      priority: 0,
    },
  ];
}

interface SyncOptions {
  /** Only fill tables/fields that are currently empty (safe on admin approval). */
  onlyIfMissing?: boolean;
  /** Also write & publish a venue_branding_versions row if none exists. */
  includeBranding?: boolean;
}

/**
 * Syncs onboarding draft payload (photos, sports, amenities, courts, hours,
 * weekday/weekend pricing, policies, and optional branding) into live venue tables.
 * Used both incrementally during draft saves and as a safety net on admin approval.
 */
export async function syncOnboardingDraftPayloadToVenue(
  supabase: SupabaseClient,
  venueId: string,
  payload: Record<string, any> | null | undefined,
  options: SyncOptions = {},
): Promise<{ ok: boolean; error?: string }> {
  if (!payload || typeof payload !== 'object') return { ok: true };

  const onlyIfMissing = options.onlyIfMissing === true;

  const { data: currentVenue } = await supabase
    .from('venues')
    .select(
      'id, name, slug, locality, city, cover_image, gallery_images, gallery_urls, starting_price_paise, sports, published_branding_version_id',
    )
    .eq('id', venueId)
    .maybeSingle();

  if (!currentVenue) return { ok: false, error: 'Venue not found.' };
  const cv = currentVenue as Record<string, any>;

  const assets = (payload.assets || {}) as Record<string, any>;
  const branding = (payload.branding || {}) as Record<string, any>;
  const policies = (payload.policies || {}) as Record<string, any>;
  const venueInfo = (payload.venue || {}) as Record<string, any>;
  const pricing = (payload.pricing || {}) as Record<string, any>;
  const draftCourts = Array.isArray(payload.courts) ? payload.courts : [];
  const draftHours = Array.isArray(payload.hours) ? payload.hours : [];

  const rawCover = typeof assets.cover_image === 'string' ? assets.cover_image.trim() : '';
  const safeCover = rawCover && isSafePublicImageUrl(rawCover) ? rawCover : '';

  const rawGallery = Array.isArray(assets.gallery_images) ? assets.gallery_images : [];
  const safeGallery = rawGallery
    .filter((u): u is string => typeof u === 'string' && isSafePublicImageUrl(u.trim()))
    .map((u) => u.trim());
  const mergedGallery =
    safeCover && !safeGallery.includes(safeCover)
      ? [safeCover, ...safeGallery]
      : safeGallery;

  const rawLogo = typeof assets.logo_url === 'string' ? assets.logo_url.trim() : '';
  const safeLogo = rawLogo && isSafePublicImageUrl(rawLogo) ? rawLogo : null;

  const draftSports = Array.from(
    new Set(
      [
        ...(Array.isArray(payload.sports) ? payload.sports : []),
        ...draftCourts.flatMap((c: any) =>
          Array.isArray(c?.supported_sports) && c.supported_sports.length > 0
            ? c.supported_sports
            : [c?.sport],
        ),
      ].filter((s): s is string => typeof s === 'string' && s.trim().length > 0),
    ),
  );

  const weekdayPaise =
    typeof pricing.weekday_paise === 'number' && pricing.weekday_paise >= 5000
      ? Math.round(pricing.weekday_paise)
      : null;
  const weekendPaise =
    typeof pricing.weekend_paise === 'number' && pricing.weekend_paise >= 5000
      ? Math.round(pricing.weekend_paise)
      : null;
  const minPricePaise =
    weekdayPaise && weekendPaise
      ? Math.min(weekdayPaise, weekendPaise)
      : weekdayPaise || weekendPaise || null;

  const safeSocials: Record<string, string> = {};
  const rawSocials = (branding.socials || {}) as Record<string, unknown>;
  for (const key of ['website', 'instagram', 'facebook', 'youtube', 'x'] as const) {
    const raw = typeof rawSocials[key] === 'string' ? rawSocials[key].trim() : '';
    if (!raw) continue;
    const safe = key === 'website' ? safeExternalUrl(raw) : safeSocialUrl(raw);
    if (safe) safeSocials[key] = safe;
  }

  const venuePatch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (safeCover && (!onlyIfMissing || !cv.cover_image)) {
    venuePatch.cover_image = safeCover;
  }
  if (
    mergedGallery.length > 0 &&
    (!onlyIfMissing || !Array.isArray(cv.gallery_urls) || cv.gallery_urls.length === 0)
  ) {
    venuePatch.gallery_images = mergedGallery;
    venuePatch.gallery_urls = mergedGallery;
  }
  if (safeLogo) {
    venuePatch.logo_url = safeLogo;
  }
  if (draftSports.length > 0 && (!onlyIfMissing || !Array.isArray(cv.sports) || cv.sports.length === 0)) {
    venuePatch.sports = draftSports;
  }
  if (Array.isArray(assets.amenities) && assets.amenities.length > 0) {
    venuePatch.amenities = assets.amenities;
  }
  if (minPricePaise && (!onlyIfMissing || !cv.starting_price_paise || cv.starting_price_paise <= 100)) {
    venuePatch.starting_price_paise = minPricePaise;
  }
  if (typeof branding.accent === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(branding.accent)) {
    venuePatch.theme_color = branding.accent;
  }
  if (Object.keys(safeSocials).length > 0) {
    venuePatch.social_links = safeSocials;
  }
  if (typeof policies.payment_policy === 'string' && policies.payment_policy) {
    venuePatch.payment_policy = policies.payment_policy;
    venuePatch.advance_percent =
      policies.payment_policy === 'advance_online' ? policies.advance_percent ?? 35 : null;
  }
  if (typeof policies.cancellation_hours === 'number') {
    venuePatch.cancellation_hours = policies.cancellation_hours;
  }
  if (typeof policies.refund_percentage === 'number') {
    venuePatch.refund_percentage = policies.refund_percentage;
  }
  if (typeof policies.reschedule_hours === 'number') {
    venuePatch.reschedule_hours = policies.reschedule_hours;
  }
  if (typeof venueInfo.google_maps_url === 'string' && venueInfo.google_maps_url) {
    const maps = safeGoogleMapsUrl(venueInfo.google_maps_url);
    if (maps) venuePatch.google_maps_url = maps;
  }

  const venueName = typeof venueInfo.venue_name === 'string' && venueInfo.venue_name ? venueInfo.venue_name : cv.name;
  const locality = typeof venueInfo.locality === 'string' && venueInfo.locality ? venueInfo.locality : cv.locality;
  const city = typeof venueInfo.city === 'string' && venueInfo.city ? venueInfo.city : cv.city;
  if (typeof branding.seo_title === 'string' && branding.seo_title.trim()) {
    venuePatch.seo_title = branding.seo_title.trim();
  } else if (onlyIfMissing && venueName && city) {
    venuePatch.seo_title = `${venueName} in ${city} | Book Direct on BookTurfly`;
  }
  if (typeof branding.seo_description === 'string' && branding.seo_description.trim()) {
    venuePatch.seo_description = branding.seo_description.trim();
  } else if (onlyIfMissing && venueName && city) {
    venuePatch.seo_description = `Book ${draftSports.slice(0, 3).join(', ') || 'sports turf'} slots at ${venueName}${locality ? ` in ${locality},` : ' in'} ${city} with instant UPI confirmation and 0% booking commission.`;
  }

  if (Object.keys(venuePatch).length > 1) {
    const { error: updateErr } = await supabase.from('venues').update(venuePatch as never).eq('id', venueId);
    if (updateErr) return { ok: false, error: updateErr.message };
  }

  if (draftCourts.length > 0) {
    const { data: existingCourts } = await supabase.from('courts').select('id').eq('venue_id', venueId);
    const shouldWriteCourts = !onlyIfMissing || !existingCourts || existingCourts.length === 0;
    if (shouldWriteCourts) {
      if (!onlyIfMissing && existingCourts && existingCourts.length > 0) {
        await supabase.from('courts').delete().eq('venue_id', venueId);
      }
      const { error: courtsErr } = await supabase.from('courts').insert(
        draftCourts.map((c: any) => {
          const courtSports =
            Array.isArray(c?.supported_sports) && c.supported_sports.length > 0
              ? c.supported_sports.filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
              : [String(c.sport || draftSports[0] || 'cricket')];
          return {
            venue_id: venueId,
            name: String(c.name || 'Court 1'),
            supported_sports: Array.from(new Set(courtSports)),
            default_duration_minutes: Number(c.duration || pricing.duration || 60),
            buffer_minutes: Number(c.buffer_minutes || 0),
            indoor: Boolean(c.indoor),
            surface: c.surface || null,
            capacity: typeof c.capacity === 'number' ? c.capacity : null,
            photo_url: typeof c.photo_url === 'string' && isSafePublicImageUrl(c.photo_url) ? c.photo_url : null,
            is_active: c.is_active !== false,
          };
        }) as never,
      );
      if (courtsErr) return { ok: false, error: courtsErr.message };
    }
  }

  if (draftHours.length > 0) {
    const { data: existingHours } = await supabase.from('operating_hours').select('id').eq('venue_id', venueId);
    const shouldWriteHours = !onlyIfMissing || !existingHours || existingHours.length === 0;
    if (shouldWriteHours) {
      if (!onlyIfMissing && existingHours && existingHours.length > 0) {
        await supabase.from('operating_hours').delete().eq('venue_id', venueId);
      }
      const { error: hoursErr } = await supabase.from('operating_hours').insert(
        draftHours.map((h: any) => ({
          venue_id: venueId,
          weekday: Number(h.weekday),
          open_time: String(h.open || '06:00'),
          close_time: String(h.close || '23:00'),
          is_closed: Boolean(h.closed),
        })) as never,
      );
      if (hoursErr) return { ok: false, error: hoursErr.message };
    }
  }

  if (weekdayPaise || weekendPaise) {
    const { data: existingRules } = await supabase.from('price_rules').select('id').eq('venue_id', venueId);
    const shouldWriteRules = !onlyIfMissing || !existingRules || existingRules.length === 0;
    if (shouldWriteRules) {
      if (!onlyIfMissing && existingRules && existingRules.length > 0) {
        await supabase.from('price_rules').delete().eq('venue_id', venueId);
      }
      const wd = weekdayPaise || weekendPaise || 80000;
      const we = weekendPaise || weekdayPaise || 80000;
      const { error: rulesErr } = await supabase
        .from('price_rules')
        .insert(buildDefaultPriceRules(venueId, wd, we) as never);
      if (rulesErr) return { ok: false, error: rulesErr.message };
    }
  }

  if (options.includeBranding && !cv.published_branding_version_id && safeCover) {
    const brandingConfig = {
      theme: branding.theme || 'field-green',
      accent: branding.accent || '#0B241A',
      logoUrl: safeLogo,
      heroImage: safeCover,
      gallery: mergedGallery,
      sections: branding.sections || {},
      socials: safeSocials,
      seo: {
        title: venuePatch.seo_title || branding.seo_title || '',
        description: venuePatch.seo_description || branding.seo_description || '',
      },
    };
    const { data: version } = await supabase
      .from('venue_branding_versions')
      .insert({
        venue_id: venueId,
        version: 1,
        status: 'published',
        config: brandingConfig,
        published_at: new Date().toISOString(),
      } as never)
      .select('id')
      .maybeSingle();
    if ((version as { id?: string } | null)?.id) {
      await supabase
        .from('venues')
        .update({ published_branding_version_id: (version as { id: string }).id } as never)
        .eq('id', venueId);
    }
  }

  return { ok: true };
}

'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { z } from 'zod';
import { supabaseServerActionClient, type SupabaseClient } from '@/lib/supabase/clients';
import {
  isSafePublicImageUrl,
  safeExternalUrl,
  safeGoogleMapsEmbedUrl,
  safeGoogleMapsUrl,
  safeSocialUrl,
} from '@/lib/url-safety';
import {
  VENUE_SITE_PAGE_IDS,
  isVenueSitePageId,
  parseVenueWallTime,
} from '@/lib/venue-site/pages';
import { verifyVenueDomainForManager } from '@/lib/venue-domain/verify';
import { notifyIndexNowForVenue } from '@/lib/seo/indexnow';

export interface WebsiteActionState {
  ok?: boolean;
  error?: string;
  detail?: string;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

interface VenueContext {
  userId: string;
  slug: string;
  timezone: string;
}

function readVenueId(formData: FormData): string | null {
  const value = String(formData.get('venue_id') || '');
  return UUID_PATTERN.test(value) ? value : null;
}

async function loadVenueContext(
  supabase: SupabaseClient,
  venueId: string,
): Promise<VenueContext | { error: string }> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in again to continue.' };

  const { data: permission, error: permissionError } = await supabase.rpc('has_venue_permission', {
    p_venue_id: venueId,
    p_permission: 'manage_website',
  });
  if (permissionError) {
    return { error: 'The server could not verify your venue permission. Refresh and retry.' };
  }
  if (permission !== true) {
    return { error: 'Your venue role does not include website permission.' };
  }

  const { data: venue, error: venueError } = await supabase
    .from('venues')
    .select('slug, timezone')
    .eq('id', venueId)
    .maybeSingle();
  if (venueError || !venue) return { error: 'That venue was not found.' };

  const row = venue as { slug?: string | null; timezone?: string | null };
  return {
    userId: auth.user.id,
    slug: String(row.slug || ''),
    timezone: String(row.timezone || 'Asia/Kolkata'),
  };
}

async function writeAudit(
  supabase: SupabaseClient,
  input: {
    actor: string;
    action: string;
    venueId: string;
    metadata?: Record<string, unknown>;
  },
): Promise<void> {
  try {
    await supabase.from('audit_logs').insert({
      actor: input.actor,
      action: input.action,
      entity: 'venues',
      entity_id: input.venueId,
      venue_id: input.venueId,
      metadata: input.metadata ?? {},
    });
  } catch {
    // Auditing must not block a save that already passed permission checks.
  }
}

function revalidateWebsite(venueId: string, slug: string): void {
  revalidatePath(`/owner/venues/${venueId}/website`);
  revalidateTag('public-venues');
  if (slug) {
    revalidatePath(`/t/${slug}`);
    revalidatePath('/venues');
    void notifyIndexNowForVenue(slug);
  }
}

function optionalText(
  value: FormDataEntryValue | null,
  maxLength: number,
  label: string,
): { value: string | null; error?: string } {
  const text = String(value || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return { value: null };
  if (text.length > maxLength) {
    return { value: null, error: `${label} must be ${maxLength} characters or fewer.` };
  }
  return { value: text };
}

function optionalHttpUrl(
  value: FormDataEntryValue | null,
  label: string,
): { value: string | null; error?: string } {
  const raw = String(value || '').trim();
  if (!raw) return { value: null };
  try {
    const url = new URL(raw);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return { value: null, error: `${label} must be a full http or https link.` };
    }
    return { value: url.toString() };
  } catch {
    return { value: null, error: `${label} must be a full http or https link.` };
  }
}

export async function saveBrandingAssets(
  _prev: unknown,
  formData: FormData,
): Promise<WebsiteActionState> {
  const venueId = readVenueId(formData);
  if (!venueId) return { error: 'Invalid venue.' };

  const supabase = await supabaseServerActionClient();
  const context = await loadVenueContext(supabase, venueId);
  if ('error' in context) return { error: context.error };

  const logo = optionalHttpUrl(formData.get('logo_url'), 'Logo URL');
  const light = optionalHttpUrl(formData.get('logo_light_url'), 'Light logo URL');
  const dark = optionalHttpUrl(formData.get('logo_dark_url'), 'Dark logo URL');
  const favicon = optionalHttpUrl(formData.get('favicon_url'), 'Favicon URL');
  const invalid = logo.error || light.error || dark.error || favicon.error;
  if (invalid) return { error: invalid };

  const { error } = await supabase
    .from('venues')
    .update({
      logo_url: logo.value,
      logo_light_url: light.value,
      logo_dark_url: dark.value,
      favicon_url: favicon.value,
      updated_at: new Date().toISOString(),
    })
    .eq('id', venueId);
  if (error) return { error: 'The branding assets could not be saved. Try again.' };

  await writeAudit(supabase, {
    actor: context.userId,
    action: 'venue.branding_assets_updated',
    venueId,
    metadata: {
      has_logo: Boolean(logo.value),
      has_light_logo: Boolean(light.value),
      has_dark_logo: Boolean(dark.value),
      has_favicon: Boolean(favicon.value),
    },
  });

  revalidateWebsite(venueId, context.slug);
  return { ok: true };
}

export async function savePromotionalBanner(
  _prev: unknown,
  formData: FormData,
): Promise<WebsiteActionState> {
  const venueId = readVenueId(formData);
  if (!venueId) return { error: 'Invalid venue.' };

  const supabase = await supabaseServerActionClient();
  const context = await loadVenueContext(supabase, venueId);
  if ('error' in context) return { error: context.error };

  const isActive = ['on', 'true', '1'].includes(String(formData.get('is_active') || '').toLowerCase());
  const title = optionalText(formData.get('title'), 120, 'Banner title');
  const subtitle = optionalText(formData.get('subtitle'), 200, 'Banner subtitle');
  const image = optionalHttpUrl(formData.get('image_url'), 'Banner image URL');
  const ctaText = optionalText(formData.get('cta_text'), 40, 'CTA text');
  const cta = optionalHttpUrl(formData.get('cta_url'), 'CTA URL');
  const offerCode = optionalText(formData.get('offer_code'), 40, 'Offer code');
  const invalid =
    title.error || subtitle.error || image.error || ctaText.error || cta.error || offerCode.error;
  if (invalid) return { error: invalid };

  if (isActive && !title.value) return { error: 'Add a banner title before switching it on.' };
  if (cta.value && !ctaText.value) return { error: 'Add CTA text for the CTA link.' };
  if (ctaText.value && !cta.value) return { error: 'Add a CTA link for the CTA text.' };

  const rawStartsAt = String(formData.get('starts_at') || '').trim();
  const rawEndsAt = String(formData.get('ends_at') || '').trim();
  const startsAt = rawStartsAt ? parseVenueWallTime(rawStartsAt, context.timezone) : null;
  const endsAt = rawEndsAt ? parseVenueWallTime(rawEndsAt, context.timezone) : null;
  if (rawStartsAt && !startsAt) return { error: 'The start date and time is not valid.' };
  if (rawEndsAt && !endsAt) return { error: 'The end date and time is not valid.' };
  if (startsAt && endsAt && endsAt.getTime() <= startsAt.getTime()) {
    return { error: 'The end time must be after the start time.' };
  }

  const banner = {
    is_active: isActive,
    title: title.value,
    subtitle: subtitle.value,
    image_url: image.value,
    cta_text: ctaText.value,
    cta_url: cta.value,
    starts_at: startsAt ? startsAt.toISOString() : null,
    ends_at: endsAt ? endsAt.toISOString() : null,
    offer_code: offerCode.value,
  };

  const { error } = await supabase
    .from('venues')
    .update({ promotional_banner: banner, updated_at: new Date().toISOString() })
    .eq('id', venueId);
  if (error) return { error: 'The banner could not be saved. Try again.' };

  await writeAudit(supabase, {
    actor: context.userId,
    action: 'venue.promotional_banner_updated',
    venueId,
    metadata: {
      is_active: isActive,
      scheduled: Boolean(startsAt),
      expires: Boolean(endsAt),
      has_image: Boolean(image.value),
      has_cta: Boolean(cta.value),
    },
  });

  revalidateWebsite(venueId, context.slug);
  return { ok: true };
}

export async function saveSitePages(
  _prev: unknown,
  formData: FormData,
): Promise<WebsiteActionState> {
  const venueId = readVenueId(formData);
  if (!venueId) return { error: 'Invalid venue.' };

  const supabase = await supabaseServerActionClient();
  const context = await loadVenueContext(supabase, venueId);
  if ('error' in context) return { error: context.error };

  const requested = new Set(formData.getAll('enabled').map(String).filter(isVenueSitePageId));
  const enabled = VENUE_SITE_PAGE_IDS.filter((id) => requested.has(id));

  const { error } = await supabase
    .from('venues')
    .update({ site_pages: { enabled }, updated_at: new Date().toISOString() })
    .eq('id', venueId);
  if (error) return { error: 'The page settings could not be saved. Try again.' };

  await writeAudit(supabase, {
    actor: context.userId,
    action: 'venue.site_pages_updated',
    venueId,
    metadata: { enabled },
  });

  revalidateWebsite(venueId, context.slug);
  return { ok: true };
}

export async function saveWebsiteSettings(
  _prev: unknown,
  formData: FormData,
): Promise<WebsiteActionState> {
  const venueId = readVenueId(formData);
  if (!venueId) return { error: 'Invalid venue.' };

  const supabase = await supabaseServerActionClient();
  const context = await loadVenueContext(supabase, venueId);
  if ('error' in context) return { error: context.error };

  const color = String(formData.get('theme_color') || '#0B241A');
  if (!/^#[0-9a-fA-F]{6}$/.test(color)) return { error: 'Theme colour must be a hex value.' };

  const logo = optionalHttpUrl(formData.get('logo_url'), 'Logo URL');
  const light = optionalHttpUrl(formData.get('logo_light_url'), 'Light logo URL');
  const dark = optionalHttpUrl(formData.get('logo_dark_url'), 'Dark logo URL');
  const favicon = optionalHttpUrl(formData.get('favicon_url'), 'Favicon URL');
  const invalid = logo.error || light.error || dark.error || favicon.error;
  if (invalid) return { error: invalid };

  const instagram = String(formData.get('instagram') || '');
  const facebook = String(formData.get('facebook') || '');
  const website = String(formData.get('website') || '');
  const safeInstagram = instagram ? safeSocialUrl(instagram) : null;
  const safeFacebook = facebook ? safeSocialUrl(facebook) : null;
  const safeWebsite = website ? safeExternalUrl(website) : null;
  if (instagram && !safeInstagram) return { error: 'Instagram must be an HTTPS Instagram link.' };
  if (facebook && !safeFacebook) return { error: 'Facebook must be an HTTPS Facebook link.' };
  if (website && !safeWebsite) return { error: 'Website must be a public HTTPS link.' };

  const update: Record<string, unknown> = {
    theme_color: color,
    seo_title: String(formData.get('seo_title') || '') || null,
    seo_description: String(formData.get('seo_description') || '') || null,
    social_links: {
      instagram: safeInstagram || '',
      facebook: safeFacebook || '',
      website: safeWebsite || '',
    },
    updated_at: new Date().toISOString(),
  };

  // Asset fields are owned by the dedicated branding form. Only touch them when
  // this form actually submitted them, so saving theme or SEO never clears a
  // logo that was uploaded elsewhere.
  if (formData.has('logo_url')) update.logo_url = logo.value;
  if (formData.has('logo_light_url')) update.logo_light_url = light.value;
  if (formData.has('logo_dark_url')) update.logo_dark_url = dark.value;
  if (formData.has('favicon_url')) update.favicon_url = favicon.value;

  const { error } = await supabase
    .from('venues')
    .update(update)
    .eq('id', venueId);
  if (error) return { error: 'Website settings could not be saved. Try again.' };

  await writeAudit(supabase, {
    actor: context.userId,
    action: 'venue.website_settings_updated',
    venueId,
    metadata: { has_website: Boolean(safeWebsite) },
  });

  revalidateWebsite(venueId, context.slug);
  return { ok: true };
}

export async function verifyVenueDomain(
  _prev: unknown,
  formData: FormData,
): Promise<WebsiteActionState> {
  const domainId = String(formData.get('domain_id') || '');
  if (!z.string().uuid().safeParse(domainId).success) return { error: 'Invalid domain.' };

  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in again to continue.' };

  const result = await verifyVenueDomainForManager(supabase, domainId);
  if (!result.ok) return { error: result.detail };
  return { ok: true, detail: result.detail };
}

export async function saveVenueMediaAndTour(
  _prev: unknown,
  formData: FormData,
): Promise<WebsiteActionState> {
  const venueId = readVenueId(formData);
  if (!venueId) return { error: 'Invalid venue.' };

  const supabase = await supabaseServerActionClient();
  const context = await loadVenueContext(supabase, venueId);
  if ('error' in context) return { error: context.error };

  const rawCover = String(formData.get('cover_image') || '').trim();
  if (rawCover && !isSafePublicImageUrl(rawCover)) {
    return { error: 'Cover photo must come from BookTurfly / Cloudflare R2 or an approved image host.' };
  }

  const parsedGallery: string[] = [];
  const rawGalleryJson = String(formData.get('gallery_urls_json') || '[]');
  try {
    const arr = JSON.parse(rawGalleryJson);
    if (!Array.isArray(arr)) return { error: 'Invalid gallery list.' };
    for (const item of arr.slice(0, 8)) {
      const url = typeof item === 'string' ? item.trim() : '';
      if (!url) continue;
      if (!isSafePublicImageUrl(url)) {
        return { error: 'Every gallery photo must come from BookTurfly / Cloudflare R2 or an approved image host.' };
      }
      if (!parsedGallery.includes(url)) parsedGallery.push(url);
    }
  } catch {
    return { error: 'Could not read gallery photos.' };
  }

  const rawPanorama = String(formData.get('panorama_360_url') || '').trim();
  let safePanorama: string | null = null;
  if (rawPanorama) {
    const streetViewEmbed = safeGoogleMapsEmbedUrl(rawPanorama);
    if (streetViewEmbed) {
      safePanorama = streetViewEmbed;
    } else if (isSafePublicImageUrl(rawPanorama)) {
      safePanorama = rawPanorama;
    } else {
      return {
        error:
          '360 view must be an uploaded panorama photo (R2 / BookTurfly storage) or a Google Street View embed link.',
      };
    }
  }

  const rawMapEmbed = String(formData.get('google_maps_embed_url') || '').trim();
  let safeMapEmbed: string | null = null;
  if (rawMapEmbed) {
    safeMapEmbed = safeGoogleMapsEmbedUrl(rawMapEmbed);
    if (!safeMapEmbed) {
      return {
        error:
          'Paste a Google Maps Embed HTTPS URL or the iframe snippet from Google Maps Share -> Embed a map.',
      };
    }
  }

  const rawDirections = String(formData.get('google_maps_directions_url') || '').trim();
  let safeDirections: string | null = null;
  if (rawDirections) {
    safeDirections = safeGoogleMapsUrl(rawDirections);
    if (!safeDirections) {
      return { error: 'Directions URL must be an HTTPS Google Maps link.' };
    }
  }

  const coverUrl = rawCover || parsedGallery[0] || null;

  const fullUpdate: Record<string, unknown> = {
    cover_image: coverUrl,
    gallery_images: parsedGallery,
    gallery_urls: parsedGallery,
    panorama_360_url: safePanorama,
    google_maps_embed_url: safeMapEmbed,
    google_maps_directions_url: safeDirections,
    directions_url: safeDirections,
    updated_at: new Date().toISOString(),
  };

  let { error } = await supabase.from('venues').update(fullUpdate).eq('id', venueId);

  if (error && (error.code === '42703' || /column .* does not exist/i.test(error.message || ''))) {
    // Graceful fallback if the latest SQL migration has not yet been applied to Supabase.
    const legacy = await supabase
      .from('venues')
      .update({
        cover_image: coverUrl,
        gallery_images: parsedGallery,
        directions_url: safeDirections,
        updated_at: new Date().toISOString(),
      })
      .eq('id', venueId);
    error = legacy.error;
    if (!error) {
      revalidateWebsite(venueId, context.slug);
      return {
        ok: true,
        detail:
          'Cover and gallery saved. Run the latest Supabase migration (20260404000000_venue_media_r2_360_maps.sql) to persist 360 panorama and map embed URLs.',
      };
    }
  }

  if (error) {
    return { error: 'Could not save venue media and tour settings. Try again.' };
  }

  await writeAudit(supabase, {
    actor: context.userId,
    action: 'venue.media_and_tour_updated',
    venueId,
    metadata: {
      gallery_count: parsedGallery.length,
      has_panorama_360: Boolean(safePanorama),
      has_map_embed: Boolean(safeMapEmbed),
    },
  });

  revalidateWebsite(venueId, context.slug);
  return { ok: true, detail: 'Gallery, 360 pitch view, and Google Maps settings saved.' };
}

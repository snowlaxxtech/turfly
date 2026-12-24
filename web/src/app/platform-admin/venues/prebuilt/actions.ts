'use server';

import { createHash, randomBytes } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { BRAND_CONFIG } from '@/config/brand';
import { resolveAppUrl } from '@/lib/app-url';
import { requirePlatformAdmin } from '@/lib/auth/guards';
import { sendTransactionalEmail } from '@/lib/notifications/email';
import { buildDefaultPriceRules } from '@/lib/onboarding/sync-draft';
import { notifyIndexNowForVenue } from '@/lib/seo/indexnow';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import {
  isSafePublicImageUrl,
  safeGoogleMapsEmbedUrl,
  safeGoogleMapsUrl,
} from '@/lib/url-safety';

export interface PrebuiltVenueActionState {
  ok?: boolean;
  error?: string;
  venueId?: string;
  slug?: string;
  claimUrl?: string;
  emailSent?: boolean;
}

function slugify(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function normalizePhoneOrDefault(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return BRAND_CONFIG.phoneE164;
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return trimmed;
}

export async function createPrebuiltTurfAction(
  _prev: PrebuiltVenueActionState | null,
  formData: FormData
): Promise<PrebuiltVenueActionState> {
  const adminUser = await requirePlatformAdmin('/platform-admin/venues/prebuilt');
  if (!isServiceRoleConfigured()) {
    return { error: 'Server service role is not configured.' };
  }

  const rawVenueId = String(formData.get('venue_id') || '').trim();
  const parsedVenueId = z.string().uuid().safeParse(rawVenueId);

  const name = String(formData.get('name') || '').trim();
  const rawSlug = String(formData.get('slug') || '').trim();
  const slug = slugify(rawSlug || name);
  const city = String(formData.get('city') || '').trim();
  const locality = String(formData.get('locality') || '').trim();
  const state = String(formData.get('state') || '').trim() || 'Maharashtra';
  const address = String(formData.get('address') || '').trim() || `${locality || city}, ${city}`;
  const phone = String(formData.get('phone') || '').trim();
  const invitedEmail = String(formData.get('invited_email') || '').trim().toLowerCase();
  const courtCount = Math.max(1, Math.min(6, Number(formData.get('court_count') || 1) || 1));
  const priceRupees = Math.max(200, Math.min(20000, Number(formData.get('price_rupees') || 1000) || 1000));
  const fallbackSport = String(formData.get('sport') || 'box-cricket').trim() || 'box-cricket';
  const rawSportsJson = String(formData.get('sports_json') || '').trim();
  let sports = [fallbackSport];
  if (rawSportsJson) {
    try {
      const parsedSports = JSON.parse(rawSportsJson);
      if (Array.isArray(parsedSports)) {
        const cleaned = parsedSports
          .filter((item): item is string => typeof item === 'string')
          .map((item) => item.trim().toLowerCase())
          .filter((item) => /^[a-z0-9][a-z0-9-]{0,39}$/.test(item));
        if (cleaned.length > 0) {
          sports = Array.from(new Set(cleaned)).slice(0, 40);
        }
      }
    } catch {
      // Ignore malformed JSON and use fallback sport.
    }
  }

  const rawCover = String(formData.get('cover_image') || '').trim();
  if (rawCover && !isSafePublicImageUrl(rawCover)) {
    return { error: 'Cover photo must be an uploaded BookTurfly image or approved HTTPS photo URL.' };
  }

  const rawGalleryJson = String(formData.get('gallery_urls_json') || '').trim();
  const galleryUrls: string[] = [];
  if (rawGalleryJson) {
    try {
      const parsedGallery = JSON.parse(rawGalleryJson);
      if (Array.isArray(parsedGallery)) {
        for (const item of parsedGallery) {
          if (typeof item !== 'string') continue;
          const url = item.trim();
          if (!url) continue;
          if (!isSafePublicImageUrl(url)) {
            return { error: 'One or more gallery photo URLs are not from an approved HTTPS host.' };
          }
          if (!galleryUrls.includes(url)) galleryUrls.push(url);
        }
      }
    } catch {
      return { error: 'Could not read gallery photos list.' };
    }
  }
  const limitedGallery = galleryUrls.slice(0, 6);
  const resolvedCover = rawCover || limitedGallery[0] || '';
  if (resolvedCover && !limitedGallery.includes(resolvedCover)) {
    limitedGallery.unshift(resolvedCover);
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
          '360° view must be an uploaded panorama photo (WebP/JPG/PNG) or a Google Street View embed URL/iframe.',
      };
    }
  }

  const rawMapsUrl = String(formData.get('google_maps_url') || '').trim();
  const safeMapsUrl = rawMapsUrl ? safeGoogleMapsUrl(rawMapsUrl) : null;
  if (rawMapsUrl && !safeMapsUrl) {
    return { error: 'Google Maps link must be a valid HTTPS Google Maps URL.' };
  }

  if (name.length < 2 || !slug || !city) {
    return { error: 'Enter turf name, slug, and city.' };
  }

  const admin = supabaseAdminClient();
  const insertRow: Record<string, unknown> = {
    ...(parsedVenueId.success ? { id: parsedVenueId.data } : {}),
    name,
    slug,
    city,
    locality: locality || city,
    state,
    address,
    google_maps_url: safeMapsUrl,
    google_maps_directions_url: safeMapsUrl,
    public_phone: normalizePhoneOrDefault(phone),
    public_email: invitedEmail || null,
    sports,
    starting_price_paise: priceRupees * 100,
    cover_image: resolvedCover,
    gallery_images: limitedGallery,
    gallery_urls: limitedGallery,
    panorama_360_url: safePanorama,
    status: 'approved',
    verified: true,
    is_claimed: false,
    is_prebuilt_demo: true,
    claim_invited_email: invitedEmail || null,
    published_at: new Date().toISOString(),
  };

  let { data: createdVenue, error: venueErr } = await admin
    .from('venues')
    .insert(insertRow as never)
    .select('id, slug, name')
    .single();

  if (venueErr && (venueErr.code === '42703' || /column .* does not exist/i.test(venueErr.message || ''))) {
    // Fallback if optional media/directions columns haven't been migrated yet
    const fallbackRow: Record<string, unknown> = {
      ...(parsedVenueId.success ? { id: parsedVenueId.data } : {}),
      name,
      slug,
      city,
      locality: locality || city,
      state,
      address,
      google_maps_url: safeMapsUrl,
      public_phone: normalizePhoneOrDefault(phone),
      public_email: invitedEmail || null,
      sports,
      starting_price_paise: priceRupees * 100,
      cover_image: resolvedCover,
      gallery_images: limitedGallery,
      status: 'approved',
      verified: true,
      is_claimed: false,
      is_prebuilt_demo: true,
      claim_invited_email: invitedEmail || null,
      published_at: new Date().toISOString(),
    };
    const retry = await admin
      .from('venues')
      .insert(fallbackRow as never)
      .select('id, slug, name')
      .single();
    createdVenue = retry.data;
    venueErr = retry.error;
  }

  if (venueErr || !createdVenue) {
    if (venueErr?.code === '23505') {
      return { error: `Subdomain "${slug}" is already taken. Choose another slug.` };
    }
    return { error: venueErr?.message || 'Could not create pre-built turf.' };
  }

  const venueId = (createdVenue as { id: string }).id;

  // Assign temporary admin owner so admin can preview/manage before transfer
  await admin.from('venue_members').upsert(
    { venue_id: venueId, user_id: adminUser.id, role: 'owner' },
    { onConflict: 'venue_id,user_id' }
  );

  // Create default courts (Court A, Court B, ...)
  const courtRows = Array.from({ length: courtCount }, (_, idx) => ({
    venue_id: venueId,
    name: `Court ${String.fromCharCode(65 + idx)}`,
    supported_sports: sports,
    default_duration_minutes: 60,
    is_active: true,
  }));
  await admin.from('courts').insert(courtRows);

  // Create default 6 AM - 11 PM operating hours for all 7 days
  const hourRows = Array.from({ length: 7 }, (_, weekday) => ({
    venue_id: venueId,
    weekday,
    open_time: '06:00:00',
    close_time: '23:00:00',
    is_closed: false,
  }));
  await admin.from('operating_hours').insert(hourRows);

  // Seed default weekday/weekend pricing rules so live slots work immediately
  await admin
    .from('price_rules')
    .insert(buildDefaultPriceRules(venueId, priceRupees * 100, priceRupees * 100) as never);

  // Mint single-use 7-day claim token
  const rawToken = randomBytes(24).toString('base64url');
  const tokenHash = createHash('sha256').update(rawToken).digest('hex');
  const expiresAt = new Date(Date.now() + 7 * 86_400_000).toISOString();

  await admin.from('venue_claim_tokens').insert({
    venue_id: venueId,
    token_hash: tokenHash,
    invited_email: invitedEmail || null,
    expires_at: expiresAt,
    created_by: adminUser.id,
  });

  const claimUrl = `${resolveAppUrl().replace(/\/+$/, '')}/claim/${rawToken}`;
  let emailSent = false;
  if (invitedEmail && invitedEmail.includes('@')) {
    const emailRes = await sendTransactionalEmail({
      from: `Saivamshi · ${BRAND_CONFIG.name} <${BRAND_CONFIG.email}>`,
      replyTo: BRAND_CONFIG.email,
      to: invitedEmail,
      subject: `Your BookTurfly booking website for ${name} is ready to claim`,
      text: [
        `Hello ${name} team,`,
        ``,
        `We pre-built your direct booking website and live slot calendar on BookTurfly (0% commission).`,
        `Claim ownership in one click (valid for 7 days):`,
        claimUrl,
        ``,
        `BookTurfly Team`,
      ].join('\n'),
      idempotencyKey: `claim-invite:${venueId}:${tokenHash.slice(0, 12)}`,
    }).catch(() => ({ sent: false }));
    emailSent = Boolean(emailRes.sent);
  }

  revalidatePath('/platform-admin/venues');
  revalidatePath('/venues');
  revalidatePath(`/t/${slug}`);
  void notifyIndexNowForVenue(slug);

  return {
    ok: true,
    venueId,
    slug,
    claimUrl,
    emailSent,
  };
}

export async function generateClaimLinkForVenueAction(venueId: string, invitedEmail?: string) {
  const adminUser = await requirePlatformAdmin('/platform-admin/venues');
  if (!isServiceRoleConfigured()) {
    return { error: 'Server service role is not configured.' };
  }
  const admin = supabaseAdminClient();
  const { data: venue } = await admin
    .from('venues')
    .select('id, name, slug')
    .eq('id', venueId)
    .maybeSingle();
  if (!venue) return { error: 'Venue not found.' };

  const rawToken = randomBytes(24).toString('base64url');
  const tokenHash = createHash('sha256').update(rawToken).digest('hex');
  const expiresAt = new Date(Date.now() + 7 * 86_400_000).toISOString();

  const { error } = await admin.from('venue_claim_tokens').insert({
    venue_id: venueId,
    token_hash: tokenHash,
    invited_email: invitedEmail?.trim().toLowerCase() || null,
    expires_at: expiresAt,
    created_by: adminUser.id,
  });
  if (error) return { error: 'Could not generate claim token.' };

  const claimUrl = `${resolveAppUrl().replace(/\/+$/, '')}/claim/${rawToken}`;
  return { ok: true, claimUrl };
}

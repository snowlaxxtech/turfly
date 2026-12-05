'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import {
  buildReviewMessage,
  buildWhatsAppUrl,
  resolveReviewUrl,
  reviewTemplate,
  type ReviewLanguage,
} from '@/lib/reviews';

const languageSchema = z.enum(['en', 'hi', 'mr']);
const uuidSchema = z.string().uuid();

async function requireVenueManager(venueId: string) {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { supabase, user: null, error: 'Sign in again to continue.' };
  const { data: member } = await supabase
    .from('venue_members')
    .select('role')
    .eq('venue_id', venueId)
    .eq('user_id', auth.user.id)
    .maybeSingle();
  if (!member || !['owner', 'manager'].includes(String((member as any).role))) {
    return { supabase, user: null, error: 'Only a venue owner or manager can manage review requests.' };
  }
  return { supabase, user: auth.user, error: null };
}

function errorMessage(message: string): string {
  if (message.includes('review_not_eligible')) return 'This player is no longer eligible  -  check the delay, cooldown or opt-out.';
  if (message.includes('review_already_recorded')) return 'A review request was already recorded for this booking.';
  if (message.includes('not_authorized')) return 'You do not have permission for this venue.';
  return message.replace(/_/g, ' ');
}

export async function saveReviewSettings(prev: unknown, formData: FormData) {
  const venueId = uuidSchema.safeParse(String(formData.get('venue_id') || ''));
  if (!venueId.success) return { error: 'Invalid venue.' };
  const guard = await requireVenueManager(venueId.data);
  if (!guard.user) return { error: guard.error };
  const { supabase } = guard;

  const enabled = String(formData.get('enabled') || '') === 'on';
  const directUrl = String(formData.get('google_review_url') || '').trim();
  const placeId = String(formData.get('place_id') || '').trim();
  const language = languageSchema.safeParse(String(formData.get('default_language') || 'en'));
  const delayHours = Number(formData.get('delay_hours') || 2);
  const windowDays = Number(formData.get('window_days') || 14);
  const cooldownDays = Number(formData.get('cooldown_days') || 60);
  const customTemplate = String(formData.get('template_custom') || '').trim();

  if (!language.success) return { error: 'Choose a valid language.' };
  if (!Number.isInteger(delayHours) || delayHours < 0 || delayHours > 720) return { error: 'Delay must be 0-720 hours.' };
  if (!Number.isInteger(windowDays) || windowDays < 1 || windowDays > 90) return { error: 'Window must be 1-90 days.' };
  if (!Number.isInteger(cooldownDays) || cooldownDays < 0 || cooldownDays > 3650) return { error: 'Cooldown must be 0-3650 days.' };
  if (customTemplate.length > 4000) return { error: 'Keep the message under 4,000 characters.' };

  const resolved = directUrl ? resolveReviewUrl({ googleReviewUrl: directUrl }) : resolveReviewUrl({ placeId });
  if (enabled && !resolved.url) {
    return { error: resolved.error || 'Add a Google review link or Place ID before enabling requests.' };
  }
  if (!resolved.ok) return { error: resolved.error || 'That review link is not allowed.' };

  const { data: existing } = await supabase
    .from('review_settings')
    .select('templates')
    .eq('venue_id', venueId.data)
    .maybeSingle();
  const templates = { ...(((existing as any)?.templates as Record<string, string>) || {}) };
  if (customTemplate) templates[language.data] = customTemplate;
  else delete templates[language.data];

  const { error } = await supabase.from('review_settings').upsert({
    venue_id: venueId.data,
    enabled,
    google_review_url: directUrl || null,
    place_id: placeId || null,
    default_language: language.data,
    delay_hours: delayHours,
    window_days: windowDays,
    cooldown_days: cooldownDays,
    templates,
    updated_by: guard.user.id,
    updated_at: new Date().toISOString(),
  } as never, { onConflict: 'venue_id' });
  if (error) return { error: error.message };
  revalidatePath(`/owner/venues/${venueId.data}/review-requests`);
  return { ok: true };
}

export async function recordReviewOpened(venueId: string, bookingId: string, language: ReviewLanguage) {
  const venue = uuidSchema.safeParse(venueId);
  const booking = uuidSchema.safeParse(bookingId);
  const lang = languageSchema.safeParse(language);
  if (!venue.success || !booking.success || !lang.success) return { error: 'Invalid review request.' };
  const guard = await requireVenueManager(venue.data);
  if (!guard.user) return { error: guard.error };
  const { supabase } = guard;

  const [{ data: playerData, error: playerError }, { data: venueData }, { data: settings }] = await Promise.all([
    supabase.rpc('review_eligible_players', { p_venue_id: venue.data }),
    supabase.from('venues').select('name, slug').eq('id', venue.data).maybeSingle(),
    supabase.from('review_settings').select('templates, default_language').eq('venue_id', venue.data).maybeSingle(),
  ]);
  if (playerError) return { error: errorMessage(playerError.message) };
  const player = ((playerData as any[]) || []).find((row) => row.booking_id === booking.data);
  if (!player) return { error: 'This player is not eligible for a review request right now.' };
  const reviewUrl = player.google_review_url || resolveReviewUrl({}).url;
  if (!reviewUrl || !venueData) return { error: 'Add a valid Google review link in review settings first.' };

  const templateLanguage = (lang.data || (settings as any)?.default_language || 'en') as ReviewLanguage;
  const custom = ((settings as any)?.templates || {})[templateLanguage] || reviewTemplate(templateLanguage);
  const message = buildReviewMessage(templateLanguage, {
    customerName: player.customer_name,
    venueName: (venueData as any).name,
    sport: player.sport_slug || 'sport',
    resourceName: player.resource_name || 'your court',
    date: new Date(player.starts_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }),
    reviewUrl,
  }, custom);

  const { data, error } = await supabase.rpc('record_review_link_opened', {
    p_booking_id: booking.data,
    p_message_snapshot: message,
    p_channel: 'wa_me',
  });
  if (error) return { error: errorMessage(error.message) };

  const result = (Array.isArray(data) ? data[0] : data) as any;
  const url = buildWhatsAppUrl(result?.phone || player.customer_phone, message);
  if (!url) return { error: 'This booking has no valid mobile number.' };
  revalidatePath(`/owner/venues/${venue.data}/review-requests`);
  return { ok: true, url, message, customerName: player.customer_name };
}

export async function recordReviewStatus(venueId: string, bookingId: string, status: 'marked_sent' | 'skipped' | 'opted_out', reason?: string) {
  const venue = uuidSchema.safeParse(venueId);
  const booking = uuidSchema.safeParse(bookingId);
  if (!venue.success || !booking.success) return { error: 'Invalid review request.' };
  const guard = await requireVenueManager(venue.data);
  if (!guard.user) return { error: guard.error };
  const { data, error } = await guard.supabase.rpc('record_review_request_status', {
    p_booking_id: booking.data,
    p_status: status,
    p_reason: reason || null,
  });
  if (error) return { error: errorMessage(error.message) };
  revalidatePath(`/owner/venues/${venue.data}/review-requests`);
  return { ok: true, data };
}

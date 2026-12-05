'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';

export async function toggleFavorite(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in to save venues.', requireAuth: true };
  const venueId = z.string().uuid().safeParse(String(formData.get('venue_id') || ''));
  if (!venueId.success) return { error: 'Invalid venue.' };
  const { data: existing } = await supabase.from('venue_favorites').select('venue_id').eq('user_id', auth.user.id).eq('venue_id', venueId.data).maybeSingle();
  if (existing) {
    await supabase.from('venue_favorites').delete().eq('user_id', auth.user.id).eq('venue_id', venueId.data);
    revalidatePath('/account/saved');
    return { ok: true, saved: false };
  }
  const { error } = await supabase.from('venue_favorites').insert({ user_id: auth.user.id, venue_id: venueId.data } as never);
  if (error) return { error: error.message };
  revalidatePath('/account/saved');
  return { ok: true, saved: true };
}

export async function submitReview(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in first.' };
  const parsed = z.object({
    booking_id: z.string().uuid(),
    rating: z.number().int().min(1).max(5),
    comment: z.string().max(1000),
  }).safeParse({
    booking_id: String(formData.get('booking_id') || ''),
    rating: Number(formData.get('rating') || 0),
    comment: String(formData.get('comment') || ''),
  });
  if (!parsed.success) return { error: 'Choose a rating and write a short review.' };

  const { data: booking } = await supabase
    .from('bookings')
    .select('id, venue_id, user_id, status, public_code')
    .eq('id', parsed.data.booking_id)
    .eq('user_id', auth.user.id)
    .maybeSingle();
  if (!booking) return { error: 'Booking not found.' };
  if ((booking as any).status !== 'completed') return { error: 'You can review after the match is marked completed.' };

  const { data: profile } = await supabase.from('profiles').select('full_name').eq('id', auth.user.id).maybeSingle();
  const { error } = await supabase.from('reviews').insert({
    venue_id: (booking as any).venue_id,
    booking_id: (booking as any).id,
    customer_id: auth.user.id,
    customer_name: (profile as any)?.full_name || 'BookTurfly player',
    rating: parsed.data.rating,
    comment: parsed.data.comment || null,
    verified_booking: true,
  } as never);
  if (error) return { error: error.message.includes('duplicate') ? 'You already reviewed this booking.' : error.message };
  revalidatePath('/account/reviews');
  revalidatePath('/account/bookings');
  return { ok: true };
}

export async function openSupportTicket(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in first.' };
  const parsed = z.object({
    subject: z.string().min(3).max(120),
    message: z.string().min(10).max(2000),
    venue_id: z.string().uuid().optional(),
  }).safeParse({
    subject: String(formData.get('subject') || ''),
    message: String(formData.get('message') || ''),
    venue_id: String(formData.get('venue_id') || '') || undefined,
  });
  if (!parsed.success) return { error: 'Enter a subject and a message (10+ characters).' };
  const { error } = await supabase.from('support_tickets').insert({
    opened_by: auth.user.id,
    venue_id: parsed.data.venue_id || null,
    subject: parsed.data.subject,
    message: parsed.data.message,
  } as never);
  if (error) return { error: error.message };
  revalidatePath('/account/support');
  return { ok: true };
}

export async function updateNotificationPrefs(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in first.' };
  const { error } = await supabase.from('profiles').upsert({
    id: auth.user.id,
    booking_updates: formData.get('booking_updates') === 'on',
    email_updates: formData.get('email_updates') === 'on',
    marketing_consent: formData.get('marketing_consent') === 'on',
  } as never);
  if (error) return { error: error.message };
  revalidatePath('/account/notifications');
  return { ok: true };
}

export async function guestCancelBooking(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const token = z.string().min(20).safeParse(String(formData.get('token') || ''));
  if (!token.success) return { error: 'Invalid pass link.' };
  const res = await supabase.rpc('cancel_booking_by_token', { p_lookup_token: token.data, p_reason: 'guest cancelled' });
  if (res.error) {
    const m = res.error.message || '';
    return { error: m.includes('invalid_state') ? 'This booking can no longer be cancelled.' : m };
  }
  return { ok: true, refund_paise: (res.data as any)?.refund_paise ?? 0 };
}
export async function rescheduleBookingAction(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in first.' };
  const parsed = z.object({
    booking_id: z.string().uuid(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    start_time: z.string().regex(/^\d{2}:\d{2}$/),
    duration_minutes: z.number().int().min(15).max(300),
  }).safeParse({
    booking_id: String(formData.get('booking_id') || ''),
    date: String(formData.get('date') || ''),
    start_time: String(formData.get('start_time') || ''),
    duration_minutes: Number(formData.get('duration_minutes') || 60),
  });
  if (!parsed.success) return { error: 'Choose a new date and time.' };
  const res = await supabase.rpc('reschedule_booking', {
    p_booking_id: parsed.data.booking_id,
    p_date: parsed.data.date,
    p_start_time: parsed.data.start_time,
    p_duration_minutes: parsed.data.duration_minutes,
  });
  if (res.error) {
    const map: Record<string, string> = {
      slot_not_available: 'That slot is taken or blocked.',
      outside_operating_hours: 'The venue is closed at that time.',
      reschedule_window_closed: 'Rescheduling is closed for this booking (inside the cancellation window).',
      paid_reschedule_price_mismatch: 'This paid booking cannot move to a differently priced slot; cancel and rebook instead.',
      invalid_state: 'Only confirmed bookings can be rescheduled.',
      invalid_time_window: 'Choose a future time.',
      venue_not_published: 'This venue is not currently accepting changes.',
      not_authorized: 'You cannot change this booking.',
    };
    return { error: map[res.error.message] || res.error.message };
  }
  revalidatePath(`/account/bookings/${parsed.data.booking_id}`);
  revalidatePath('/account/bookings');
  return { ok: true, result: res.data };
}
export async function cancelBookingAction(prev: unknown, formData: FormData) {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return { error: 'Sign in first.' };
  const bookingId = z.string().uuid().safeParse(String(formData.get('booking_id') || ''));
  const reason = z.string().max(300).optional().safeParse(String(formData.get('reason') || ''));
  if (!bookingId.success) return { error: 'Invalid booking.' };

  const res = await supabase.rpc('cancel_own_booking', {
    p_booking_id: bookingId.data,
    p_reason: reason.success ? reason.data || 'customer cancelled' : 'customer cancelled',
  });
  if (res.error) {
    const m = res.error.message || 'Cancellation not allowed';
    return { error: m.includes('invalid_state') ? 'This booking can no longer be cancelled from your side. Contact the venue.' : m };
  }
  revalidatePath('/account/bookings');
  const data = Array.isArray(res.data) ? res.data[0] : res.data;
  return { ok: true, refund: (data as any)?.refund_paise ?? 0 };
}

/**
 * Signed deep-link token for guest booking manage links (HMAC = f(booking id, secret)).
 * Booking confirmation returns a lookup_token instead; this helper validates those links.
 */

import { NextResponse } from 'next/server';
import { verifyWorkerRequest } from '@/lib/jobs/auth';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import {
  sendPostMatchReviewWhatsApp,
  sendPreMatchReminderWhatsApp,
} from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Scheduled WhatsApp Lifecycle Worker (run every 15 minutes):
 * 1. Pre-Match Reminders (1.5-2h before start, guarded by `reminder_sent_at`).
 * 2. Post-Match Google Review Pings (30-90 mins after end, guarded by
 *    `review_ping_sent_at` AND `venues.whatsapp_growth_addon = true`).
 */
async function runLifecycle(request: Request) {
  const auth = verifyWorkerRequest(request.headers);
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.reason === 'not_configured' ? 'Worker secret not configured.' : 'Unauthorized' },
      { status: auth.reason === 'not_configured' ? 503 : 401 }
    );
  }
  if (!isServiceRoleConfigured()) {
    return NextResponse.json({ error: 'Server database configuration incomplete.' }, { status: 503 });
  }

  const admin = supabaseAdminClient();
  const now = Date.now();
  const reminderFrom = new Date(now + 90 * 60_000).toISOString();
  const reminderTo = new Date(now + 125 * 60_000).toISOString();
  const reviewFrom = new Date(now - 90 * 60_000).toISOString();
  const reviewTo = new Date(now - 30 * 60_000).toISOString();

  const [upcomingRes, completedRes] = await Promise.all([
    admin
      .from('bookings')
      .select(
        'id, venue_id, customer_phone, starts_at, ends_at, total_amount_paise, amount_paise, payment_status, courts(name), venues(id, name, whatsapp_number, contact_phone, public_phone)'
      )
      .in('status', ['confirmed', 'checked_in'])
      .is('reminder_sent_at', null)
      .gte('starts_at', reminderFrom)
      .lte('starts_at', reminderTo)
      .limit(100),
    admin
      .from('bookings')
      .select(
        'id, venue_id, customer_phone, ends_at, venues(id, name, whatsapp_growth_addon, whatsapp_monthly_marketing_quota, google_review_url, google_maps_url)'
      )
      .in('status', ['confirmed', 'checked_in', 'completed'])
      .is('review_ping_sent_at', null)
      .gte('ends_at', reviewFrom)
      .lte('ends_at', reviewTo)
      .limit(100),
  ]);

  let remindersSent = 0;
  let reviewsSent = 0;

  for (const row of (upcomingRes.data as any[]) || []) {
    if (!row.customer_phone) continue;
    const venue = Array.isArray(row.venues) ? row.venues[0] : row.venues;
    const court = Array.isArray(row.courts) ? row.courts[0] : row.courts;
    if (!venue) continue;

    const timeLabel = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(row.starts_at));

    const total = Number(row.total_amount_paise ?? row.amount_paise ?? 0);
    const balance = row.payment_status === 'paid' ? 0 : total;

    await sendPreMatchReminderWhatsApp({
      venueId: venue.id,
      bookingId: row.id,
      venueName: venue.name,
      ownerPhone: venue.whatsapp_number || venue.contact_phone || venue.public_phone,
      toPhone: row.customer_phone,
      courtName: court?.name || 'Turf Court',
      timeLabel,
      balanceDuePaise: balance,
    });

    await admin
      .from('bookings')
      .update({ reminder_sent_at: new Date().toISOString() })
      .eq('id', row.id);
    remindersSent += 1;
  }

  for (const row of (completedRes.data as any[]) || []) {
    if (!row.customer_phone) continue;
    const venue = Array.isArray(row.venues) ? row.venues[0] : row.venues;
    if (!venue || !venue.whatsapp_growth_addon) continue;

    const reviewUrl = venue.google_review_url || venue.google_maps_url || '';
    const res = await sendPostMatchReviewWhatsApp({
      venueId: venue.id,
      bookingId: row.id,
      venueName: venue.name,
      toPhone: row.customer_phone,
      googleReviewUrl: reviewUrl,
      growthAddonEnabled: Boolean(venue.whatsapp_growth_addon),
      monthlyQuota: Number(venue.whatsapp_monthly_marketing_quota || 300),
    });

    if (!('skipped' in res)) {
      await admin
        .from('bookings')
        .update({ review_ping_sent_at: new Date().toISOString() })
        .eq('id', row.id);
      reviewsSent += 1;
    }
  }

  return NextResponse.json({
    ok: true,
    reminders_processed: remindersSent,
    reviews_processed: reviewsSent,
  });
}

export async function GET(request: Request) {
  return runLifecycle(request);
}

export async function POST(request: Request) {
  return runLifecycle(request);
}

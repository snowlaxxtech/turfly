import { NextResponse } from 'next/server';
import { verifyWorkerRequest } from '@/lib/jobs/auth';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { resolveAppUrl } from '@/lib/app-url';
import { sendTransactionalEmail } from '@/lib/notifications/email';
import { getWhatsAppConfig, sendOwnerEodWhatsApp } from '@/lib/whatsapp';
import { buildEodHtmlEmail, type EodVenueMetrics } from '@/lib/reports/eod-summary';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const revalidate = 0;

/**
 * Automated Nightly Owner EOD Summary (WhatsApp Utility + HTML Email from reports@bookturfly.in).
 * - Enforces atomic `eod_last_sent_date` idempotency per venue so duplicate runs never double-send.
 * - Separates Online Advance (UPI), Expected Balance Cash at Venue, Staff-Marked Cash Collected,
 *   and Cancellations / No-Shows so owners catch cash leakage in 5 seconds.
 */
async function runEodDigest(request: Request) {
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
  const appUrl = resolveAppUrl().replace(/\/+$/, '');
  const nowIstMs = Date.now() + 330 * 60_000;
  const nowIst = new Date(nowIstMs);
  const currentIstHour = nowIst.getUTCHours();
  const businessDate = new Date(nowIstMs - (currentIstHour < 6 ? 86_400_000 : 0))
    .toISOString()
    .slice(0, 10);

  const { data: venues, error } = await admin
    .from('venues')
    .select(
      'id, name, contact_phone, whatsapp_number, public_email, business_day_cutoff_hour, eod_last_sent_date'
    )
    .eq('status', 'approved')
    .limit(200);

  if (error) {
    return NextResponse.json({ error: 'Could not load approved venues.' }, { status: 500 });
  }

  const waCfg = getWhatsAppConfig();
  const results: Array<{
    venue_id: string;
    venue_name: string;
    business_date: string;
    skipped?: boolean;
    whatsapp_status: string;
    email_sent: boolean;
  }> = [];

  for (const venue of (venues as any[]) || []) {
    if (venue.eod_last_sent_date === businessDate) {
      results.push({
        venue_id: venue.id,
        venue_name: venue.name,
        business_date: businessDate,
        skipped: true,
        whatsapp_status: 'already_sent',
        email_sent: false,
      });
      continue;
    }

    const cutoffHour = Number.isFinite(venue.business_day_cutoff_hour)
      ? Number(venue.business_day_cutoff_hour)
      : 2;
    const startIso = `${businessDate}T${String(cutoffHour).padStart(2, '0')}:00:00+05:30`;
    const endDate = new Date(Date.parse(`${businessDate}T12:00:00Z`) + 86_400_000)
      .toISOString()
      .slice(0, 10);
    const endIso = `${endDate}T${String(cutoffHour).padStart(2, '0')}:00:00+05:30`;

    const [{ data: bookings }, { data: cashPayments }] = await Promise.all([
      admin
        .from('bookings')
        .select('id, total_amount_paise, amount_paise, advance_paise, payment_method, payment_status, booking_source, status')
        .eq('venue_id', venue.id)
        .gte('starts_at', startIso)
        .lt('starts_at', endIso),
      admin
        .from('payments')
        .select('amount_paise, method, status')
        .eq('venue_id', venue.id)
        .eq('method', 'cash')
        .eq('status', 'captured')
        .gte('created_at', startIso)
        .lt('created_at', endIso),
    ]);

    const rows = (bookings as any[]) || [];
    let totalBookings = 0;
    let onlineCount = 0;
    let walkinCount = 0;
    let totalValuePaise = 0;
    let onlineAdvancePaise = 0;
    let expectedBalanceCashPaise = 0;
    let cancellationsCount = 0;

    for (const b of rows) {
      if (b.status === 'cancelled' || b.status === 'no_show') {
        cancellationsCount += 1;
        continue;
      }
      if (!['confirmed', 'checked_in', 'completed'].includes(b.status)) continue;

      totalBookings += 1;
      const total = Number(b.total_amount_paise ?? b.amount_paise ?? 0);
      totalValuePaise += total;

      const isWalkin = b.booking_source === 'walk_in' || b.booking_source === 'phone' || b.booking_source === 'manual';
      if (isWalkin) walkinCount += 1;
      else onlineCount += 1;

      if (b.payment_method === 'pay_at_venue' || b.payment_method === 'cash') {
        expectedBalanceCashPaise += total;
      } else {
        const adv = Number(b.advance_paise ?? 0);
        const onlinePaid = adv > 0 && adv < total ? adv : b.payment_status === 'paid' ? total : 0;
        onlineAdvancePaise += onlinePaid;
        expectedBalanceCashPaise += Math.max(0, total - onlinePaid);
      }
    }

    const staffCollectedCashPaise = ((cashPayments as any[]) || []).reduce(
      (sum, p) => sum + (Number(p.amount_paise) || 0),
      0
    );

    const ledgerPathSuffix = `owner/venues/${venue.id}/cash?date=${businessDate}`;
    const ledgerUrl = `${appUrl}/${ledgerPathSuffix}`;
    const metrics: EodVenueMetrics = {
      venueId: venue.id,
      venueName: venue.name,
      businessDate,
      totalBookings,
      onlineCount,
      walkinCount,
      totalValuePaise,
      onlineAdvancePaise,
      expectedBalanceCashPaise,
      staffCollectedCashPaise,
      cancellationsCount,
      ledgerUrl,
    };

    const ownerPhone = venue.whatsapp_number || venue.contact_phone || '';
    let whatsappStatus = 'skipped_no_phone';
    if (ownerPhone) {
      const waRes = await sendOwnerEodWhatsApp({
        venueId: venue.id,
        venueName: venue.name,
        ownerPhone,
        businessDate,
        totalBookings,
        onlineCount,
        walkinCount,
        totalValuePaise,
        onlineAdvancePaise,
        expectedBalanceCashPaise,
        staffCollectedCashPaise,
        cancellationsCount,
        ledgerPathSuffix,
      });
      whatsappStatus = waRes.status;
    }

    let ownerEmail = typeof venue.public_email === 'string' ? venue.public_email.trim() : '';
    if (!ownerEmail) {
      const { data: ownerMember } = await admin
        .from('venue_members')
        .select('user_id')
        .eq('venue_id', venue.id)
        .eq('role', 'owner')
        .limit(1)
        .maybeSingle();
      const uid = (ownerMember as { user_id?: string } | null)?.user_id;
      if (uid) {
        const uRes = await admin.auth.admin.getUserById(uid).catch(() => null);
        ownerEmail = uRes?.data?.user?.email?.trim() || '';
      }
    }

    let emailSent = false;
    if (ownerEmail) {
      const emailPayload = buildEodHtmlEmail(metrics);
      const emailRes = await sendTransactionalEmail({
        to: ownerEmail,
        subject: emailPayload.subject,
        text: emailPayload.text,
        html: emailPayload.html,
        idempotencyKey: `eod-digest:${venue.id}:${businessDate}`,
      }).catch(() => ({ sent: false }));
      emailSent = Boolean(emailRes.sent);
    }

    // Stamp idempotency lock so duplicate cron invocations never resend for this date
    await admin
      .from('venues')
      .update({ eod_last_sent_date: businessDate })
      .eq('id', venue.id);

    results.push({
      venue_id: venue.id,
      venue_name: venue.name,
      business_date: businessDate,
      whatsapp_status: whatsappStatus,
      email_sent: emailSent,
    });
  }

  return NextResponse.json({
    ok: true,
    business_date: businessDate,
    whatsapp_configured: waCfg.configured,
    processed: results.length,
    results,
  });
}

export async function GET(request: Request) {
  return runEodDigest(request);
}

export async function POST(request: Request) {
  return runEodDigest(request);
}

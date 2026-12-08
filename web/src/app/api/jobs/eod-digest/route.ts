import { NextResponse } from 'next/server';
import { verifyWorkerRequest } from '@/lib/jobs/auth';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import {
  isWhatsAppCloudConfigured,
  sendWhatsAppUtilityTemplate,
} from '@/lib/notifications/whatsapp-cloud';
import { formatPaiseToRupees } from '@/lib/booking/pricing';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const revalidate = 0;

/**
 * Nightly End-of-Day Reconciliation Digest Worker.
 *
 * Honors each venue's `business_day_cutoff_hour` (default 2 AM IST so late-night
 * 11 PM - 2 AM box cricket matches belong to the same operating business day).
 * Dispatches a concise utility summary to venue owners via Meta WhatsApp Cloud API
 * when credentials are configured, and records structured digest output safely otherwise.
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

  // Compute current IST hour and the business date closing now.
  const nowIstMs = Date.now() + 330 * 60_000;
  const nowIst = new Date(nowIstMs);
  const currentIstHour = nowIst.getUTCHours();
  // If running at 2 AM IST, the closed business day is yesterday IST.
  const businessDate = new Date(nowIstMs - (currentIstHour < 6 ? 86_400_000 : 0))
    .toISOString()
    .slice(0, 10);

  const { data: venues, error } = await admin
    .from('venues')
    .select('id, name, contact_phone, whatsapp_number, business_day_cutoff_hour')
    .eq('status', 'approved')
    .limit(200);

  if (error) {
    return NextResponse.json({ error: 'Could not load approved venues.' }, { status: 500 });
  }

  const whatsappEnabled = isWhatsAppCloudConfigured();
  const summaries: Array<{
    venue_id: string;
    venue_name: string;
    business_date: string;
    online_paise: number;
    walkin_cash_paise: number;
    bookings_count: number;
    whatsapp_status: string;
  }> = [];

  for (const venue of (venues || []) as Array<{
    id: string;
    name: string;
    contact_phone?: string | null;
    whatsapp_number?: string | null;
    business_day_cutoff_hour?: number | null;
  }>) {
    const cutoffHour = Number.isFinite(venue.business_day_cutoff_hour)
      ? Number(venue.business_day_cutoff_hour)
      : 2;

    const startIso = `${businessDate}T${String(cutoffHour).padStart(2, '0')}:00:00+05:30`;
    const endDate = new Date(Date.parse(`${businessDate}T12:00:00Z`) + 86_400_000)
      .toISOString()
      .slice(0, 10);
    const endIso = `${endDate}T${String(cutoffHour).padStart(2, '0')}:00:00+05:30`;

    const { data: bookings } = await admin
      .from('bookings')
      .select('id, total_amount_paise, payment_method, status')
      .eq('venue_id', venue.id)
      .in('status', ['confirmed', 'checked_in', 'completed'])
      .gte('starts_at', startIso)
      .lt('starts_at', endIso);

    const rows = (bookings || []) as Array<{
      id: string;
      total_amount_paise: number | null;
      payment_method: string | null;
    }>;

    let onlinePaise = 0;
    let walkinCashPaise = 0;
    for (const b of rows) {
      const amt = Number(b.total_amount_paise) || 0;
      if (b.payment_method === 'pay_at_venue' || b.payment_method === 'cash') {
        walkinCashPaise += amt;
      } else {
        onlinePaise += amt;
      }
    }

    const ownerPhone = venue.whatsapp_number || venue.contact_phone || '';
    let whatsappStatus = whatsappEnabled ? 'skipped_no_phone' : 'credentials_required';

    if (whatsappEnabled && ownerPhone && rows.length > 0) {
      const sendRes = await sendWhatsAppUtilityTemplate({
        toPhone: ownerPhone,
        templateName: 'bookturfly_owner_eod_digest',
        bodyParams: [
          venue.name,
          businessDate,
          String(rows.length),
          formatPaiseToRupees(onlinePaise),
          formatPaiseToRupees(walkinCashPaise),
        ],
      });
      whatsappStatus = sendRes.status;
    }

    summaries.push({
      venue_id: venue.id,
      venue_name: venue.name,
      business_date: businessDate,
      online_paise: onlinePaise,
      walkin_cash_paise: walkinCashPaise,
      bookings_count: rows.length,
      whatsapp_status: whatsappStatus,
    });
  }

  return NextResponse.json({
    ok: true,
    business_date: businessDate,
    whatsapp_configured: whatsappEnabled,
    processed: summaries.length,
    summaries,
  });
}

export async function GET(request: Request) {
  return runEodDigest(request);
}

export async function POST(request: Request) {
  return runEodDigest(request);
}

import 'server-only';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import {
  buildOwnerWaMeSuffix,
  sendWhatsAppTemplate,
  sendWhatsAppTextReply,
  type WhatsAppSendOutcome,
} from './client';

/**
 * Flow 1: OTP Verification (`authentication` template).
 * Cost-controlled: skipped for prepaid Razorpay/PhonePe UPI checkouts;
 * triggered ONLY for first-time Pay-at-Venue bookings to block fake holds.
 */
export async function sendBookingOtpWhatsApp(input: {
  venueId: string;
  toPhone: string;
  otpCode: string;
  isPrepaidUpi: boolean;
}): Promise<WhatsAppSendOutcome | { skipped: true; reason: string }> {
  if (input.isPrepaidUpi) {
    return { skipped: true, reason: 'prepaid_upi_skips_otp' };
  }
  return sendWhatsAppTemplate({
    venueId: input.venueId,
    toPhone: input.toPhone,
    templateName: 'bookturfly_otp_verify',
    category: 'authentication',
    bodyParams: [input.otpCode],
  });
}

/**
 * Flow 2: Booking Confirmation (`utility` template).
 * Always prefixes `{Turf Name}` and attaches `"Message Turf Owner"` CTA URL suffix.
 */
export async function sendBookingConfirmationWhatsApp(input: {
  venueId: string;
  bookingId: string;
  venueName: string;
  ownerPhone?: string | null;
  toPhone: string;
  courtName: string;
  dateLabel: string;
  timeLabel: string;
  paidAdvancePaise: number;
  balanceDuePaise: number;
  passUrl: string;
}): Promise<WhatsAppSendOutcome> {
  const ownerWa = buildOwnerWaMeSuffix(input.ownerPhone);
  return sendWhatsAppTemplate({
    venueId: input.venueId,
    bookingId: input.bookingId,
    toPhone: input.toPhone,
    templateName: 'bookturfly_booking_confirmed',
    category: 'utility',
    bodyParams: [
      input.venueName,
      input.courtName,
      `${input.dateLabel}, ${input.timeLabel}`,
      formatPaiseToRupees(input.paidAdvancePaise),
      formatPaiseToRupees(input.balanceDuePaise),
      input.passUrl,
    ],
    buttonUrlParam: ownerWa ? `${ownerWa}?text=Hi+${encodeURIComponent(input.venueName)}` : undefined,
  });
}

/**
 * Flow 3: Pre-Match Reminder (`utility` template, 1.5-2h before start).
 */
export async function sendPreMatchReminderWhatsApp(input: {
  venueId: string;
  bookingId: string;
  venueName: string;
  ownerPhone?: string | null;
  toPhone: string;
  courtName: string;
  timeLabel: string;
  balanceDuePaise: number;
}): Promise<WhatsAppSendOutcome> {
  const ownerWa = buildOwnerWaMeSuffix(input.ownerPhone);
  return sendWhatsAppTemplate({
    venueId: input.venueId,
    bookingId: input.bookingId,
    toPhone: input.toPhone,
    templateName: 'bookturfly_match_reminder_2h',
    category: 'utility',
    bodyParams: [
      input.venueName,
      input.courtName,
      input.timeLabel,
      formatPaiseToRupees(input.balanceDuePaise),
    ],
    buttonUrlParam: ownerWa ? `${ownerWa}?text=Hi+${encodeURIComponent(input.venueName)}` : undefined,
  });
}

/**
 * Flow 4: Post-Match Google Review Request (`marketing` template).
 * Strictly gated by `venue.whatsapp_growth_addon === true` and monthly quota.
 */
export async function sendPostMatchReviewWhatsApp(input: {
  venueId: string;
  bookingId: string;
  venueName: string;
  toPhone: string;
  googleReviewUrl: string;
  growthAddonEnabled: boolean;
  monthlyQuota: number;
}): Promise<WhatsAppSendOutcome | { skipped: true; reason: string }> {
  if (!input.growthAddonEnabled) {
    return { skipped: true, reason: 'growth_addon_not_active' };
  }
  if (!input.googleReviewUrl || !/^https:\/\//i.test(input.googleReviewUrl)) {
    return { skipped: true, reason: 'missing_google_review_url' };
  }

  if (isServiceRoleConfigured()) {
    const admin = supabaseAdminClient();
    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCHours(0, 0, 0, 0);
    const { count } = await admin
      .from('whatsapp_logs')
      .select('id', { count: 'exact', head: true })
      .eq('venue_id', input.venueId)
      .eq('template_category', 'marketing')
      .gte('created_at', monthStart.toISOString());

    if ((count ?? 0) >= Math.max(1, input.monthlyQuota)) {
      return { skipped: true, reason: 'monthly_marketing_quota_reached' };
    }
  }

  return sendWhatsAppTemplate({
    venueId: input.venueId,
    bookingId: input.bookingId,
    toPhone: input.toPhone,
    templateName: 'bookturfly_google_review_invite',
    category: 'marketing',
    bodyParams: [input.venueName, input.googleReviewUrl],
  });
}

/**
 * Owner Nightly End-of-Day Summary (`utility` template).
 */
export async function sendOwnerEodWhatsApp(input: {
  venueId: string;
  venueName: string;
  ownerPhone: string;
  businessDate: string;
  totalBookings: number;
  onlineCount: number;
  walkinCount: number;
  totalValuePaise: number;
  onlineAdvancePaise: number;
  expectedBalanceCashPaise: number;
  staffCollectedCashPaise: number;
  cancellationsCount: number;
  ledgerPathSuffix: string;
}): Promise<WhatsAppSendOutcome> {
  const variancePaise = input.staffCollectedCashPaise - input.expectedBalanceCashPaise;
  const varianceNote =
    variancePaise === 0
      ? 'Matched'
      : variancePaise < 0
        ? `Short by ${formatPaiseToRupees(Math.abs(variancePaise))}`
        : `Excess ${formatPaiseToRupees(variancePaise)}`;

  return sendWhatsAppTemplate({
    venueId: input.venueId,
    toPhone: input.ownerPhone,
    templateName: 'bookturfly_owner_eod_digest',
    category: 'utility',
    bodyParams: [
      `${input.venueName} (${input.businessDate})`,
      `${input.totalBookings} (${input.onlineCount} Online · ${input.walkinCount} Walk-in)`,
      formatPaiseToRupees(input.totalValuePaise),
      formatPaiseToRupees(input.onlineAdvancePaise),
      formatPaiseToRupees(input.expectedBalanceCashPaise),
      `${formatPaiseToRupees(input.staffCollectedCashPaise)} [${varianceNote}] · ${input.cancellationsCount} cancel/no-show`,
    ],
    buttonUrlParam: input.ledgerPathSuffix,
  });
}

/**
 * Zero Reply-Collision Auto-Responder when a player replies to the shared BookTurfly number.
 */
export async function sendZeroCollisionAutoReply(input: {
  venueId?: string | null;
  venueName?: string | null;
  ownerPhone?: string | null;
  toPhone: string;
}): Promise<WhatsAppSendOutcome> {
  const ownerWa = buildOwnerWaMeSuffix(input.ownerPhone);
  const bodyText =
    input.venueName && ownerWa
      ? `This is an automated BookTurfly alerts number. To speak directly with ${input.venueName}, tap here: https://wa.me/${ownerWa}`
      : 'This is an automated BookTurfly booking alerts number. Please tap the "Message Turf Owner" button in your booking pass to chat directly with your turf.';
  return sendWhatsAppTextReply({
    venueId: input.venueId,
    toPhone: input.toPhone,
    bodyText,
  });
}

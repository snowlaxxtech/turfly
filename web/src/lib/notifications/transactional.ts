import 'server-only';
import { EmailService, escapeHtml, type EmailResult } from './email';

/**
 * High-level transactional email senders backed by Resend (primary) + Brevo (failover).
 * Reads RESEND_API_KEY and EMAIL_FROM from process.env; returns { configured: false, sent: false }
 * cleanly when credentials are missing (never claims fake delivery).
 */
export async function sendBookingConfirmationEmail(params: {
  to: string;
  customerName: string;
  venueName: string;
  courtName: string;
  bookingCode: string;
  whenLabel: string;
  amountLabel: string;
  passUrl?: string;
}): Promise<EmailResult> {
  const service = new EmailService();
  const subject = `Booking confirmed: ${params.venueName} (${params.bookingCode})`;
  const text = [
    `Hi ${params.customerName},`,
    '',
    `Your turf slot at ${params.venueName} is confirmed.`,
    `Booking Code: ${params.bookingCode}`,
    `Court: ${params.courtName}`,
    `When: ${params.whenLabel}`,
    `Amount: ${params.amountLabel}`,
    params.passUrl ? `Digital Pass: ${params.passUrl}` : '',
    '',
    'Show your booking code or QR pass at the turf desk.',
  ]
    .filter(Boolean)
    .join('\n');

  const html = `
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#f7f5f0;color:#121d17;border-radius:16px">
      <p style="font-size:12px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#13573d;margin:0">BookTurfly Pass</p>
      <h1 style="font-size:22px;margin:8px 0 4px">Booking Confirmed</h1>
      <p style="font-size:14px;color:#4b5563;margin:0 0 16px">Hi ${escapeHtml(params.customerName)}, your slot is locked in.</p>
      <div style="background:#ffffff;border:1px solid #e2ddd2;border-radius:12px;padding:16px">
        <p style="font-family:monospace;font-size:20px;font-weight:700;letter-spacing:0.15em;color:#13573d;margin:0 0 12px">${escapeHtml(params.bookingCode)}</p>
        <p style="margin:4px 0;font-size:14px"><strong>Venue:</strong> ${escapeHtml(params.venueName)}</p>
        <p style="margin:4px 0;font-size:14px"><strong>Court:</strong> ${escapeHtml(params.courtName)}</p>
        <p style="margin:4px 0;font-size:14px"><strong>Time:</strong> ${escapeHtml(params.whenLabel)}</p>
        <p style="margin:4px 0;font-size:14px"><strong>Amount:</strong> ${escapeHtml(params.amountLabel)}</p>
      </div>
      ${
        params.passUrl
          ? `<p style="margin:18px 0 0"><a href="${escapeHtml(params.passUrl)}" style="display:inline-block;background:#13573d;color:#ffffff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:700;font-size:14px">Open Digital Pass</a></p>`
          : ''
      }
    </div>
  `;

  return service.send({
    to: params.to,
    subject,
    text,
    html,
    idempotencyKey: `booking-confirm:${params.bookingCode}`,
  });
}

export async function sendOwnerWelcomeEmail(params: {
  to: string;
  ownerName: string;
  venueName?: string;
  dashboardUrl: string;
}): Promise<EmailResult> {
  const service = new EmailService();
  const subject = 'Welcome to BookTurfly - Set up your turf website';
  const text = [
    `Hi ${params.ownerName},`,
    '',
    params.venueName
      ? `Your owner workspace for ${params.venueName} is ready.`
      : 'Your BookTurfly owner workspace is ready.',
    `Open your dashboard: ${params.dashboardUrl}`,
  ].join('\n');

  return service.send({
    to: params.to,
    subject,
    text,
    idempotencyKey: `owner-welcome:${params.to.toLowerCase()}`,
  });
}

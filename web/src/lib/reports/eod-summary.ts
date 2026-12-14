import { formatPaiseToRupees } from '@/lib/booking/pricing';

export interface EodVenueMetrics {
  venueId: string;
  venueName: string;
  businessDate: string;
  totalBookings: number;
  onlineCount: number;
  walkinCount: number;
  totalValuePaise: number;
  onlineAdvancePaise: number;
  expectedBalanceCashPaise: number;
  staffCollectedCashPaise: number;
  cancellationsCount: number;
  ledgerUrl: string;
}

export function buildEodHtmlEmail(m: EodVenueMetrics): { subject: string; text: string; html: string } {
  const variance = m.staffCollectedCashPaise - m.expectedBalanceCashPaise;
  const mismatch = variance !== 0;
  const varianceText =
    variance === 0
      ? 'Matched (₹0 variance)'
      : variance < 0
        ? `Cash Short by ${formatPaiseToRupees(Math.abs(variance))}`
        : `Cash Excess by ${formatPaiseToRupees(variance)}`;

  const subject = `[EOD] ${m.venueName} (${m.businessDate}) - ${m.totalBookings} bookings · ${formatPaiseToRupees(m.totalValuePaise)}`;

  const text = [
    `${m.venueName} - Daily End-of-Day Summary (${m.businessDate})`,
    `--------------------------------------------------`,
    `Confirmed Bookings: ${m.totalBookings} (${m.onlineCount} Online / ${m.walkinCount} Walk-in)`,
    `Total Booking Value: ${formatPaiseToRupees(m.totalValuePaise)}`,
    `Advance Collected Online (UPI): ${formatPaiseToRupees(m.onlineAdvancePaise)}`,
    `Expected Balance Cash at Venue: ${formatPaiseToRupees(m.expectedBalanceCashPaise)}`,
    `Cash Marked Collected by Staff: ${formatPaiseToRupees(m.staffCollectedCashPaise)} (${varianceText})`,
    `Cancellations / No-Shows: ${m.cancellationsCount}`,
    ``,
    `Open full daily ledger: ${m.ledgerUrl}`,
  ].join('\n');

  const html = `<!doctype html>
<html>
<body style="margin:0;padding:20px;background:#F8FAFC;font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#0F172A;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;">
    <div style="background:#0B3D2E;color:#FFFFFF;padding:18px 22px;">
      <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#4ADE80;">BookTurfly Daily EOD Report</p>
      <h1 style="margin:6px 0 0;font-size:20px;font-weight:800;">${m.venueName}</h1>
      <p style="margin:4px 0 0;font-size:12px;color:#CBD5E1;">Business Date: ${m.businessDate}</p>
    </div>
    <div style="padding:20px 22px;">
      <table style="width:100%;border-collapse:collapse;font-size:13px;">
        <tr><td style="padding:8px 0;color:#475569;border-bottom:1px solid #E2E8F0;">Total Confirmed Bookings</td><td style="padding:8px 0;text-align:right;font-weight:700;border-bottom:1px solid #E2E8F0;">${m.totalBookings} (${m.onlineCount} Online · ${m.walkinCount} Walk-in)</td></tr>
        <tr><td style="padding:8px 0;color:#475569;border-bottom:1px solid #E2E8F0;">Total Booking Value</td><td style="padding:8px 0;text-align:right;font-weight:800;border-bottom:1px solid #E2E8F0;">${formatPaiseToRupees(m.totalValuePaise)}</td></tr>
        <tr><td style="padding:8px 0;color:#475569;border-bottom:1px solid #E2E8F0;">Advance Collected Online (UPI)</td><td style="padding:8px 0;text-align:right;font-weight:700;color:#14532D;border-bottom:1px solid #E2E8F0;">${formatPaiseToRupees(m.onlineAdvancePaise)}</td></tr>
        <tr><td style="padding:8px 0;color:#475569;border-bottom:1px solid #E2E8F0;">Expected Balance Cash at Venue</td><td style="padding:8px 0;text-align:right;font-weight:700;border-bottom:1px solid #E2E8F0;">${formatPaiseToRupees(m.expectedBalanceCashPaise)}</td></tr>
        <tr><td style="padding:8px 0;color:#475569;border-bottom:1px solid #E2E8F0;">Cash Marked Collected by Staff</td><td style="padding:8px 0;text-align:right;font-weight:800;color:${mismatch ? '#B91C1C' : '#14532D'};border-bottom:1px solid #E2E8F0;">${formatPaiseToRupees(m.staffCollectedCashPaise)}</td></tr>
        <tr><td style="padding:8px 0;color:#475569;">Cancellations / No-Shows</td><td style="padding:8px 0;text-align:right;font-weight:700;">${m.cancellationsCount}</td></tr>
      </table>
      ${mismatch ? `<div style="margin-top:14px;padding:10px 12px;border-radius:10px;background:#FEF2F2;border:1px solid #FECACA;color:#991B1B;font-size:12px;font-weight:700;">Cash Mismatch Alert: ${varianceText}. Review staff entries in your ledger.</div>` : ''}
      <div style="margin-top:18px;text-align:center;">
        <a href="${m.ledgerUrl}" style="display:inline-block;padding:11px 20px;border-radius:10px;background:#16A34A;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:700;">Open Full Daily Ledger</a>
      </div>
    </div>
    <div style="padding:12px 22px;background:#F1F5F9;font-size:11px;color:#64748B;text-align:center;">
      Sent automatically by BookTurfly.in · Zero-Commission Turf Booking OS
    </div>
  </div>
</body>
</html>`;

  return { subject, text, html };
}

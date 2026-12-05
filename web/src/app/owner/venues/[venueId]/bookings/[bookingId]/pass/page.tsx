import Link from 'next/link';
import { notFound } from 'next/navigation';
import { toDataURL as qrCodeToDataURL } from 'qrcode';
import { ArrowLeft, QrCode, ShieldAlert } from 'lucide-react';
import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { CopyReference } from '@/components/owner/cash/CopyReference';
import { PrintButton } from '@/components/booking/PrintButton';
import { StatusBadge } from '@/components/shell/StatusBadge';
import {
  isQrPassEligible,
  mapQrIssueError,
  parseQrIssueResult,
} from '@/lib/check-in/check-in';
import { formatInr } from '@/lib/cash/money';
import { formatDate } from '@/lib/utils';

export const metadata = { title: 'Booking pass', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const formatIstTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });

export default async function OwnerBookingPassPage({
  params,
}: {
  params: Promise<{ venueId: string; bookingId: string }>;
}) {
  const { venueId, bookingId } = await params;
  await requireVenueAccess(venueId, `/owner/venues/${venueId}/bookings/${bookingId}/pass`);
  const supabase = await supabaseServerReadClient();

  const { data } = await supabase
    .from('bookings')
    .select(
      'id, public_code, customer_name, customer_phone, starts_at, ends_at, status, payment_status, total_amount_paise, venue_id, venues(name, slug, address, locality, city, state, pincode, public_phone, logo_url, logo_light_url), courts(name)'
    )
    .eq('id', bookingId)
    .eq('venue_id', venueId)
    .maybeSingle();
  if (!data) notFound();

  const booking = data as any;
  const venue = booking.venues as
    | {
        name?: string | null;
        address?: string | null;
        locality?: string | null;
        city?: string | null;
        state?: string | null;
        pincode?: string | null;
        public_phone?: string | null;
        logo_url?: string | null;
        logo_light_url?: string | null;
      }
    | null;
  const logoUrl = venue?.logo_light_url || venue?.logo_url || null;
  const addressLines = [
    venue?.address,
    [venue?.locality, venue?.city, venue?.state, venue?.pincode].filter(Boolean).join(', '),
  ].filter(Boolean);
  const eligible = isQrPassEligible({ status: String(booking.status), endsAt: String(booking.ends_at) });
  let qrPass: { dataUrl: string; expiresAt: string } | null = null;
  let qrError: string | null = null;

  if (eligible) {
    const issued = await supabase.rpc('issue_booking_qr', { p_booking_id: booking.id });
    if (issued.error) {
      qrError = mapQrIssueError(issued.error.message);
    } else {
      const parsed = parseQrIssueResult(issued.data);
      if (!parsed) {
        qrError = 'The check-in pass could not be prepared. Show the booking code at the gate.';
      } else {
        try {
          const dataUrl = await qrCodeToDataURL(parsed.token, {
            errorCorrectionLevel: 'M',
            margin: 2,
            width: 640,
            color: { dark: '#04120c', light: '#ffffff' },
          });
          qrPass = { dataUrl, expiresAt: parsed.expiresAt };
        } catch {
          qrError = 'The QR image could not be rendered. Reload this page to try again.';
        }
      }
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link
        href={`/owner/venues/${venueId}/bookings?q=${encodeURIComponent(booking.public_code)}`}
        className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary print:hidden"
      >
        <ArrowLeft className="size-3.5" aria-hidden /> Back to bookings
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <p className="text-[11px] text-muted-foreground">Print this pass or save it as a PDF for the gate.</p>
        <PrintButton />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-lg font-bold tracking-[0.18em] text-primary">{booking.public_code}</span>
        <StatusBadge status={booking.status} />
        <StatusBadge status={booking.payment_status} />
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card print:rounded-none print:border-0">
        <div className="border-b border-border bg-[#04120c] px-5 py-4 text-white print:bg-white print:text-black">
          <div className="flex items-center gap-3">
            {logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoUrl}
                alt={`${venue?.name || 'Venue'} logo`}
                width={44}
                height={44}
                className="size-11 shrink-0 rounded-lg border border-white/10 bg-white object-contain p-1"
              />
            )}
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/50 print:text-gray-600">Booking pass</p>
              <h1 className="mt-1 font-display text-xl font-semibold">{venue?.name || 'Venue'}</h1>
            </div>
          </div>
          {addressLines.length > 0 && (
            <p className="mt-2 text-xs leading-5 text-white/60 print:text-gray-800">
              {addressLines.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </p>
          )}
          {venue?.public_phone && (
            <p className="mt-1 text-[11px] text-white/50 print:text-gray-700">{venue.public_phone}</p>
          )}
        </div>

        <dl className="grid gap-x-6 gap-y-3 p-5 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Customer</dt>
            <dd className="mt-1 font-semibold text-foreground">{booking.customer_name}</dd>
            <dd className="text-xs text-muted-foreground">{booking.customer_phone}</dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Court</dt>
            <dd className="mt-1 font-semibold text-foreground">{booking.courts?.name || 'Court'}</dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Date</dt>
            <dd className="mt-1 font-semibold text-foreground">
              {formatDate(booking.starts_at, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' })}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Time</dt>
            <dd className="mt-1 font-semibold tabular-nums text-foreground">
              {formatIstTime(booking.starts_at)} to {formatIstTime(booking.ends_at)}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Amount</dt>
            <dd className="mt-1 font-semibold tabular-nums text-foreground">{formatInr(Number(booking.total_amount_paise) || 0, 2)}</dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Payment</dt>
            <dd className="mt-1 font-semibold capitalize text-foreground">{String(booking.payment_status).replace(/_/g, ' ')}</dd>
          </div>
        </dl>

        <div className="border-t border-border p-5">
          {qrPass ? (
            <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
              <div className="rounded-lg bg-white p-3 shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrPass.dataUrl}
                  alt={`Check-in QR code for booking ${booking.public_code}`}
                  width={240}
                  height={240}
                  className="size-56"
                />
              </div>
              <div className="min-w-0 space-y-2 text-xs text-muted-foreground">
                <p className="flex items-center gap-1.5 font-semibold text-foreground">
                  <QrCode className="size-4 text-primary" aria-hidden /> Scan at the gate
                </p>
                <p className="leading-relaxed">
                  This pass is valid until {formatDate(qrPass.expiresAt, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })}.
                  Opening this page issues a fresh pass and replaces the previous one.
                </p>
                <CopyReference value={booking.public_code} label="Copy booking code" />
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3 rounded-lg border border-amber-500/25 bg-amber-500/[0.06] p-4">
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden />
              <div className="text-xs leading-relaxed text-muted-foreground">
                <p className="font-semibold text-foreground">
                  {eligible ? 'Pass could not be prepared' : 'No pass for this booking state'}
                </p>
                <p className="mt-1">
                  {qrError || 'A QR pass is available only for confirmed or checked-in bookings before the pass window closes.'}
                </p>
                <p className="mt-2">Show the booking code at the gate instead.</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

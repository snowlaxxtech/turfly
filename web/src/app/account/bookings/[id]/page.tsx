import Link from 'next/link';
import { notFound } from 'next/navigation';
import { toDataURL as qrCodeToDataURL } from 'qrcode';
import { requireUser } from '@/lib/auth/guards';
import { canonicalVenueBase, getRequestHostContext } from '@/lib/host';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { Badge } from '@/components/ui/badge';
import CancelBookingButton from '@/components/account/CancelBookingButton';
import { ReviewForm } from '@/components/account/AccountForms';
import { RescheduleForm } from '@/components/owner/OwnerExtras';
import { icsHrefFromIso } from '@/lib/calendar/ics';
import { resolveMapsHref } from '@/lib/maps';
import { buildBookingShareUrl } from '@/components/growth/share';
import {
  isQrPassEligible,
  mapQrIssueError,
  parseQrIssueResult,
} from '@/lib/check-in/check-in';
import { formatDate, formatTime } from '@/lib/utils';
import { AlertCircle, CheckCircle2, Download, MapPin, QrCode, Share2, ShieldCheck } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function BookingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/account/bookings/${id}`);
  const hostContext = await getRequestHostContext();
  const supabase = await supabaseServerReadClient();
  const { data: booking } = await supabase
    .from('bookings')
    .select(
      '*, venues(name, slug, locality, city, state, pincode, address, public_phone, google_maps_url, directions_url, lat, lng, logo_url, logo_light_url), courts(name)'
    )
    .eq('id', id)
    .eq('user_id', user.id)
    .maybeSingle();
  if (!booking) notFound();

  const b: any = booking;
  const venue = b.venues as
    | {
        name?: string | null;
        slug?: string | null;
        locality?: string | null;
        city?: string | null;
        state?: string | null;
        pincode?: string | null;
        address?: string | null;
        public_phone?: string | null;
        google_maps_url?: string | null;
        directions_url?: string | null;
        lat?: number | string | null;
        lng?: number | string | null;
        logo_url?: string | null;
        logo_light_url?: string | null;
      }
    | null;
  const addressLine = [venue?.address, venue?.locality, venue?.city, venue?.state, venue?.pincode]
    .filter(Boolean)
    .join(', ');
  const mapsHref = resolveMapsHref(venue);
  const calendarHref = icsHrefFromIso({
    code: b.public_code,
    startsAt: b.starts_at,
    endsAt: b.ends_at,
    courtName: b.courts?.name,
    venueName: venue?.name,
    location: [venue?.name, addressLine].filter(Boolean).join(', '),
    url: venue?.slug ? canonicalVenueBase(hostContext, venue.slug) : null,
  });
  const venueUrl = venue?.slug ? canonicalVenueBase(hostContext, venue.slug) : '';
  const shareUrl = buildBookingShareUrl({
    venueName: venue?.name || 'the venue',
    venueUrl,
    bookingReference: b.public_code,
    whenLabel: `${formatDate(b.starts_at, { weekday: 'short', day: 'numeric', month: 'short' })}, ${formatTime(b.starts_at)} to ${formatTime(b.ends_at)}`,
  });
  const logoUrl = venue?.logo_light_url || venue?.logo_url || null;
  const { data: review } = await supabase.from('reviews').select('id').eq('booking_id', b.id).maybeSingle();
  const upcoming = new Date(b.starts_at).getTime() > Date.now() && !String(b.status).startsWith('cancelled');

  const passEligible = isQrPassEligible({ status: String(b.status), endsAt: String(b.ends_at) });
  let qrPass: { dataUrl: string; expiresAt: Date; reissued: boolean } | null = null;
  let qrPassError: string | null = null;

  if (b.status === 'confirmed' && passEligible) {
    const issued = await supabase.rpc('issue_booking_qr', { p_booking_id: b.id });
    if (issued.error) {
      qrPassError = mapQrIssueError(issued.error.message);
    } else {
      const parsed = parseQrIssueResult(issued.data);
      if (!parsed) {
        qrPassError =
          'The check-in pass could not be prepared. Show this booking code at the venue.';
      } else {
        try {
          const dataUrl = await qrCodeToDataURL(parsed.token, {
            errorCorrectionLevel: 'M',
            margin: 2,
            width: 520,
            color: { dark: '#04120c', light: '#ffffff' },
          });
          qrPass = {
            dataUrl,
            expiresAt: new Date(parsed.expiresAt),
            reissued: parsed.reissued,
          };
        } catch {
          // The raw token is never logged; the booking code remains usable.
          qrPassError =
            'The QR image could not be rendered. Reload this page to try again, or show your booking code at the venue.';
        }
      }
    }
  }

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <Link href="/account/bookings" className="text-[11px] font-bold text-muted-foreground hover:text-primary">← All bookings</Link>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="font-mono text-lg font-black tracking-[0.2em] text-primary">{b.public_code}</span>
          <Badge variant={String(b.status).startsWith('cancelled') ? 'danger' : 'default'}>{b.status.replace(/_/g, ' ')}</Badge>
          <Badge variant="secondary">{b.payment_status.replace(/_/g, ' ')}</Badge>
        </div>
        <div className="mt-3 flex items-center gap-3">
          {logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoUrl}
              alt={`${venue?.name || 'Venue'} logo`}
              width={48}
              height={48}
              className="size-12 shrink-0 rounded-xl border border-border bg-white object-contain p-1"
            />
          )}
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-bold text-foreground">{venue?.name}</h1>
            {addressLine && (
              <p className="mt-1 flex items-start gap-1 text-xs leading-5 text-muted-foreground">
                <MapPin className="mt-0.5 size-3.5 shrink-0" /> {addressLine}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl bg-[#04120c] text-white">
        <div className="border-b border-white/10 px-4 py-3 text-[9px] font-black uppercase tracking-[0.18em] text-white/40">Booking pass</div>
        <div className="space-y-2 p-4 text-xs">
          <div className="flex items-center justify-between"><span className="text-white/50">Court</span><span className="font-bold">{b.courts?.name}</span></div>
          <div className="flex items-center justify-between"><span className="text-white/50">Date</span><span className="font-bold">{formatDate(b.starts_at, { weekday: 'short', day: 'numeric', month: 'short' })}</span></div>
          <div className="flex items-center justify-between"><span className="text-white/50">Time</span><span className="font-bold tabular-nums">{formatTime(b.starts_at)} - {formatTime(b.ends_at)}</span></div>
          <div className="flex items-center justify-between"><span className="text-white/50">Amount</span><span className="font-bold tabular-nums">₹{(b.total_amount_paise / 100).toFixed(0)}</span></div>
        </div>

        <div className="border-t border-white/10 p-4">
          {b.status === 'checked_in' ? (
            <div className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/20 text-primary">
                <CheckCircle2 className="size-4" aria-hidden />
              </span>
              <div className="text-xs">
                <p className="font-bold text-white">You&apos;re checked in</p>
                <p className="mt-1 leading-relaxed text-white/60">
                  {b.checked_in_at ? `Checked in at ${formatTime(b.checked_in_at)}. ` : ''}
                  This cannot be undone from your booking page. Contact the venue if this is wrong.
                </p>
              </div>
            </div>
          ) : b.status === 'confirmed' && passEligible ? (
            qrPass ? (
              <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                <div className="rounded-2xl bg-white p-2.5 shadow-lg">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrPass.dataUrl}
                    alt={`Check-in QR code for booking ${b.public_code}`}
                    width={208}
                    height={208}
                    className="size-44 sm:size-52"
                  />
                </div>
                <div className="min-w-0 text-xs">
                  <p className="flex items-center gap-1.5 font-bold text-white">
                    <QrCode className="size-4 text-primary" aria-hidden /> Show this at the venue
                  </p>
                  <p className="mt-1.5 leading-relaxed text-white/60">
                    Staff scan this pass to check you in. Check-in opens 60 minutes before your
                    slot starts.
                  </p>
                  <p className="mt-2 leading-relaxed text-white/60">
                    Valid until{' '}
                    <span className="font-bold text-white/85">
                      {qrPass.expiresAt.toLocaleString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </span>
                    .
                  </p>
                  {qrPass.reissued && (
                    <p className="mt-2 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[10px] leading-relaxed text-white/45">
                      This is the latest pass. An earlier screenshot may no longer work.
                    </p>
                  )}
                  <p className="mt-2 text-[10px] leading-relaxed text-white/40">
                    Keep this page private. The QR is your check-in credential. Opening this page
                    again refreshes the pass, so always use the latest QR.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3" role="status">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-amber-400/15 text-amber-300">
                  <AlertCircle className="size-4" aria-hidden />
                </span>
                <div className="text-xs">
                  <p className="font-bold text-white">Check-in pass unavailable</p>
                  <p className="mt-1 leading-relaxed text-white/60">
                    {qrPassError ||
                      'The check-in pass could not be prepared. Show your booking code at the venue.'}
                  </p>
                </div>
              </div>
            )
          ) : b.status === 'confirmed' ? (
            <div className="flex items-start gap-3" role="status">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10 text-white/60">
                <AlertCircle className="size-4" aria-hidden />
              </span>
              <div className="text-xs">
                <p className="font-bold text-white">Check-in pass expired</p>
                <p className="mt-1 leading-relaxed text-white/60">
                  This booking&apos;s pass closed 24 hours after the slot ended. Show your booking
                  code at the venue if you still need help.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3" role="status">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10 text-white/60">
                <AlertCircle className="size-4" aria-hidden />
              </span>
              <div className="text-xs">
                <p className="font-bold text-white">Check-in not available</p>
                <p className="mt-1 leading-relaxed text-white/60">
                  A check-in pass is only available for confirmed bookings. This booking is{' '}
                  {String(b.status).replace(/_/g, ' ')}.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
        <a
          href={calendarHref}
          download="turfly-booking.ics"
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border px-3 text-[11px] font-bold"
        >
          <Download className="size-3.5" /> Calendar
        </a>
        {mapsHref && (
          <a
            href={mapsHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border px-3 text-[11px] font-bold"
          >
            <MapPin className="size-3.5" /> Directions
          </a>
        )}
        <a
          href={shareUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border px-3 text-[11px] font-bold"
        >
          <Share2 className="size-3.5" /> Share
        </a>
        {venue?.public_phone && (
          <a
            href={`tel:${String(venue.public_phone).replace(/\s/g, '')}`}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border px-3 text-[11px] font-bold"
          >
            Call venue
          </a>
        )}
        {upcoming && <RescheduleForm bookingId={b.id} defaultDate={b.starts_at.slice(0, 10)} defaultTime={b.starts_at.slice(11, 16)} duration={Math.round((new Date(b.ends_at).getTime() - new Date(b.starts_at).getTime()) / 60000)} />}
        {upcoming && <CancelBookingButton bookingId={b.id} />}
      </div>

      {b.status === 'completed' && !review && (
        <div className="rounded-2xl border border-border bg-card p-4">
          <h2 className="font-display text-sm font-bold text-foreground">Review this venue</h2>
          <p className="mt-1 text-[11px] text-muted-foreground">Only completed bookings can review. Your review is labeled verified.</p>
          <ReviewForm bookingId={b.id} />
        </div>
      )}

      <p className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
        <ShieldCheck className="size-3 text-primary" /> Booking data is visible only to you and the venue team.
      </p>
    </div>
  );
}

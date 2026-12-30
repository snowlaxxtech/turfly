import { CalendarDays, Download, MapPin, MessageCircle, Phone, Share2, Star, Ticket } from 'lucide-react';
import { buildBookingShareUrl } from '@/components/growth/share';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import { NumberOdometer } from '@/components/ui/NumberOdometer';
import { icsHrefFromIso } from '@/lib/calendar/ics';
import { resolveMapsHref } from '@/lib/maps';
import { CopyPassLink } from './CopyPassLink';
import { PrintButton } from './PrintButton';
import { QrImage } from './QrImage';

export interface BookingPassVenue {
  id: string;
  name: string;
  slug: string;
  address: string | null;
  locality: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  landmark: string | null;
  phone: string | null;
  logo_url: string | null;
  favicon_url: string | null;
  theme_color: string | null;
  maps_url: string | null;
  google_review_url?: string | null;
  timezone: string | null;
  cancellation_hours: number | null;
  refund_percentage: number | null;
  rain_policy: string | null;
  reschedule_hours: number | null;
}

export interface BookingPassData {
  code: string;
  pass_token?: string | null;
  status: string;
  payment_status: string;
  payment_method: string | null;
  starts_at: string;
  ends_at: string;
  court_name: string | null;
  sport: string | null;
  customer_name: string | null;
  total_paise: number;
  discount_paise: number;
  tax_paise: number;
  collected_paise: number;
  balance_paise: number;
  venue: BookingPassVenue;
}

function formatPassDate(iso: string, options: Intl.DateTimeFormatOptions): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', ...options }).format(date);
}

function label(value: string | null | undefined, fallback = ''): string {
  const text = (value || '').replace(/_/g, ' ').trim();
  return text || fallback;
}

function money(paise: number | null | undefined): string {
  return formatPaiseToRupees(Number(paise) || 0);
}

function addressLines(venue: BookingPassVenue): string[] {
  const lines: string[] = [];
  if (venue.address) lines.push(venue.address);
  const tail = [venue.locality, venue.city, venue.state, venue.pincode].filter(Boolean).join(', ');
  if (tail) lines.push(tail);
  if (venue.landmark) lines.push(venue.landmark);
  return lines;
}

function policyLines(venue: BookingPassVenue): string[] {
  const lines: string[] = [];
  if (typeof venue.cancellation_hours === 'number' && venue.cancellation_hours > 0) {
    lines.push(`You can cancel up to ${venue.cancellation_hours} hours before the slot starts.`);
  }
  if (typeof venue.refund_percentage === 'number') {
    lines.push(`Cancellations inside the allowed window are refunded at ${venue.refund_percentage}%.`);
  }
  if (typeof venue.reschedule_hours === 'number' && venue.reschedule_hours > 0) {
    lines.push(`Reschedule at least ${venue.reschedule_hours} hours before the slot starts.`);
  }
  if (venue.rain_policy) lines.push(`Rain policy: ${venue.rain_policy}`);
  if (lines.length === 0) lines.push('Contact the venue for cancellation, refund and reschedule terms.');
  return lines;
}

export function BookingPass({ pass, venueUrl }: { pass: BookingPassData; venueUrl?: string | null }) {
  const venue = pass.venue;
  const lines = addressLines(venue);
  const policies = policyLines(venue);
  const dateText = formatPassDate(pass.starts_at, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const startText = formatPassDate(pass.starts_at, { hour: 'numeric', minute: '2-digit', hour12: true });
  const endText = formatPassDate(pass.ends_at, { hour: 'numeric', minute: '2-digit', hour12: true });
  const whenLabel = [dateText, `${startText} to ${endText}`].filter(Boolean).join(', ');
  const shareUrl = buildBookingShareUrl({
    venueName: venue.name,
    venueUrl: venueUrl || '',
    bookingReference: pass.code,
    whenLabel,
  });
  const mapsHref = resolveMapsHref({
    google_maps_url: venue.maps_url,
    name: venue.name,
    address: venue.address,
    city: venue.city,
  });
  const calendarHref = icsHrefFromIso({
    code: pass.code,
    startsAt: pass.starts_at,
    endsAt: pass.ends_at,
    courtName: pass.court_name,
    venueName: venue.name,
    location: lines.join(', '),
    url: venueUrl || null,
  });
  const qrPayload = JSON.stringify({
    code: pass.code,
    ...(pass.pass_token ? { pass: pass.pass_token } : {}),
    venue: venue.name,
    ...(pass.court_name ? { court: pass.court_name } : {}),
    ...(pass.sport ? { sport: label(pass.sport) } : {}),
    date: dateText,
    time: `${startText} - ${endText}`,
    ...(pass.customer_name ? { player: pass.customer_name } : {}),
    total: money(pass.total_paise),
    paid: money(pass.collected_paise),
    balance: money(pass.balance_paise),
    status: label(pass.status, 'Confirmed'),
  });
  const phoneHref = venue.phone ? `tel:${venue.phone.replace(/[^+\d]/g, '')}` : null;
  const venueWaDigits = (() => {
    const d = (venue.phone || '').replace(/\D/g, '');
    if (d.length === 10 && /^[6-9]/.test(d)) return `91${d}`;
    if (d.length === 12 && d.startsWith('91')) return d;
    return null;
  })();
  const contactTurfWaHref = venueWaDigits
    ? `https://wa.me/${venueWaDigits}?text=${encodeURIComponent(
        `Hi ${venue.name}, regarding my booking ${pass.code} (${whenLabel}).`
      )}`
    : null;
  const reviewHref = venue.google_review_url || mapsHref;

  return (
    <div className="mx-auto w-full max-w-md print:max-w-none">
      <article className="overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-sm print:rounded-none print:border-0 print:bg-white print:text-black print:shadow-none">
        <header className="border-b border-border px-4 py-4 min-[375px]:px-5 min-[375px]:py-5 sm:px-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              {venue.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={venue.logo_url}
                  alt={`${venue.name} logo`}
                  width={56}
                  height={56}
                  className="size-12 shrink-0 rounded-xl border border-border bg-white object-contain p-1"
                />
              ) : (
                <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Ticket className="size-5" aria-hidden />
                </span>
              )}
              <div className="min-w-0">
                <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Booking receipt</p>
                <h1 className="mt-0.5 truncate font-display text-lg font-bold leading-tight text-foreground">{venue.name}</h1>
              </div>
            </div>
            <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-primary">
              {label(pass.status, 'Confirmed')}
            </span>
          </div>

          {lines.length > 0 && (
            <p className="mt-3 text-[11px] leading-5 text-muted-foreground">
              {lines.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </p>
          )}
          {venue.phone && phoneHref && (
            <a href={phoneHref} className="mt-1 inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-primary">
              <Phone className="size-3.5" aria-hidden /> {venue.phone}
            </a>
          )}
        </header>

        <div className="space-y-4 px-4 py-4 min-[375px]:px-5 min-[375px]:py-5 sm:px-6">
          <div className="flex flex-col-reverse items-start gap-3 min-[360px]:flex-row min-[360px]:items-center min-[360px]:justify-between sm:gap-4">
            <div className="min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Booking code</p>
              <p className="mt-1 break-all font-mono text-lg font-black tracking-[0.14em] text-primary min-[375px]:text-xl min-[375px]:tracking-[0.22em]">{pass.code}</p>
              {pass.pass_token ? (
                <p className="mt-1 font-mono text-[10px] font-semibold text-muted-foreground">
                  Pass ID: {pass.pass_token.slice(0, 12)}…
                </p>
              ) : null}
              <p className="mt-2 text-[10px] leading-4 text-muted-foreground">
                Show this QR code or booking code at the turf counter. Staff scans it to confirm your name, sport, paid amount, and balance.
              </p>
            </div>
            <div className="shrink-0 rounded-xl border border-border bg-white p-2">
              <QrImage
                value={qrPayload}
                label={`Venue check-in QR pass for ${pass.code}`}
                size={128}
              />
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-4 text-xs">
            <div className="col-span-2">
              <dt className="text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Date</dt>
              <dd className="mt-0.5 font-semibold text-foreground">{dateText}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Time (IST)</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-foreground">
                {startText} to {endText}
              </dd>
            </div>
            <div>
              <dt className="text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Court</dt>
              <dd className="mt-0.5 font-semibold text-foreground">{pass.court_name || 'Court'}</dd>
            </div>
            <div>
              <dt className="text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Sport</dt>
              <dd className="mt-0.5 font-semibold capitalize text-foreground">{label(pass.sport, 'Sport')}</dd>
            </div>
            <div>
              <dt className="text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Total</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-foreground">
                <NumberOdometer value={money(pass.total_paise)} />
              </dd>
            </div>
            <div>
              <dt className="text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Advance paid</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-foreground">
                <NumberOdometer value={money(pass.collected_paise)} />
              </dd>
            </div>
            <div>
              <dt className="text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Balance due</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-foreground">
                <NumberOdometer value={money(pass.balance_paise)} />
              </dd>
            </div>
            <div>
              <dt className="text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Payment</dt>
              <dd className="mt-0.5 font-semibold capitalize text-foreground">
                {label(pass.payment_status)}
                {pass.payment_method ? `, ${label(pass.payment_method)}` : ''}
              </dd>
            </div>
          </dl>

          <div className="border-t border-border pt-4">
            <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Cancellation and reschedule</p>
            <ul className="mt-1.5 space-y-1 text-[11px] leading-5 text-muted-foreground">
              {policies.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-lg bg-muted/60 px-3 py-2.5 text-[10px] leading-4 text-muted-foreground">
            <p className="font-semibold text-foreground">Booking receipt, not a tax invoice.</p>
            <p className="mt-0.5">A tax invoice is issued separately by the venue when applicable.</p>
          </div>

          <p className="text-[10px] leading-4 text-muted-foreground">
            This pass is private. Anyone with this link can see the booking details.
          </p>
        </div>
      </article>

      <div className="mt-4 grid grid-cols-2 gap-2 print:hidden">
        <a
          href={shareUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 text-[11px] font-semibold text-foreground transition-colors hover:border-primary/40"
        >
          <Share2 className="size-3.5" aria-hidden /> WhatsApp
        </a>
        <CopyPassLink />
        <a
          href={calendarHref}
          download="turfly-booking.ics"
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 text-[11px] font-semibold text-foreground transition-colors hover:border-primary/40"
        >
          <CalendarDays className="size-3.5" aria-hidden /> Add to calendar
        </a>
        {mapsHref ? (
          <a
            href={mapsHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 text-[11px] font-semibold text-foreground transition-colors hover:border-primary/40"
          >
            <MapPin className="size-3.5" aria-hidden /> Directions
          </a>
        ) : (
          <span className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-dashed border-border px-3 text-[11px] font-semibold text-muted-foreground">
            <MapPin className="size-3.5" aria-hidden /> No directions
          </span>
        )}
        <PrintButton className="col-span-2" />
        {contactTurfWaHref ? (
          <a
            href={contactTurfWaHref}
            target="_blank"
            rel="noopener noreferrer"
            className="col-span-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#16A34A] px-3 text-xs font-bold text-white transition-opacity hover:opacity-95"
          >
            <MessageCircle className="size-4" aria-hidden /> Contact Turf on WhatsApp
          </a>
        ) : null}
        {reviewHref ? (
          <a
            href={reviewHref}
            target="_blank"
            rel="noopener noreferrer"
            className="col-span-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 text-xs font-bold text-amber-900 transition-colors hover:bg-amber-500/15 dark:text-amber-200"
          >
            <Star className="size-4 fill-amber-400 text-amber-400" aria-hidden /> Rate Your Match on Google
          </a>
        ) : null}
      </div>

      <p className="mt-3 flex items-center justify-center gap-1.5 text-[10px] font-medium text-muted-foreground print:hidden">
        <Download className="size-3" aria-hidden /> Use Print / save PDF to keep an offline copy.
      </p>
    </div>
  );
}

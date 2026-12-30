'use client';

import * as React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  Clock,
  Download,
  ExternalLink,
  Lock,
  MapPin,
  Printer,
  Share2,
  Smartphone,
  Star,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { CheckmarkDraw } from '@/components/ui/CheckmarkDraw';
import { CountdownRing } from '@/components/ui/CountdownRing';
import { NumberOdometer } from '@/components/ui/NumberOdometer';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import { icsHref } from '@/lib/calendar/ics';
import { buildBookingShareUrl } from '@/components/growth/share';
import { cn } from '@/lib/utils';
import { InstallHint } from './InstallHint';
import { QrImage } from './QrImage';
import { RazorpayUpiCheckout } from './RazorpayUpiCheckout';
import { SquadSplitCard } from './SquadSplitCard';
import { buildUpiAppLinks, isHttpUrl, isUpiUri, openCashfreeCheckout } from './checkout';
import { dateLabel, timeLabel } from './dates';
import type { ConfirmedBooking, PendingBooking } from './types';

function paymentStatusLabel(status: string): string {
  if (status === 'pay_at_venue') return 'Pay at venue';
  if (status === 'paid') return 'Paid online';
  if (status === 'pending') return 'Payment pending';
  if (status === 'failed') return 'Payment failed';
  if (status === 'refunded') return 'Refunded';
  return status.replace(/_/g, ' ');
}

function venuePageUrl(slug: string): string {
  if (!slug) return typeof window === 'undefined' ? '/' : window.location.origin + '/';
  if (typeof window === 'undefined') return `/t/${slug}`;
  const path = window.location.pathname;
  const onTenantSite =
    !path.startsWith('/t/') &&
    !path.startsWith('/booking') &&
    !path.startsWith('/account') &&
    !path.startsWith('/b') &&
    !path.startsWith('/pass');
  return new URL(onTenantSite ? '/' : `/t/${slug}`, window.location.origin).toString();
}

export function ConfirmedPanel({
  booking,
  slug,
  onAnother,
}: {
  booking: ConfirmedBooking;
  slug: string;
  onAnother: () => void;
}) {
  const [now, setNow] = React.useState(() => Date.now());
  const [passHref, setPassHref] = React.useState<string | null>(null);
  React.useEffect(() => {
    setNow(Date.now());
    if (!booking.endsAtMs || booking.endsAtMs <= Date.now()) return;
    const interval = window.setInterval(() => {
      setNow(Date.now());
      if (booking.endsAtMs && Date.now() >= booking.endsAtMs) window.clearInterval(interval);
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [booking.endsAtMs]);

  React.useEffect(() => {
    if (!booking.lookupToken || typeof window === 'undefined') {
      setPassHref(null);
      return;
    }
    setPassHref(new URL(`/pass/${encodeURIComponent(booking.lookupToken)}`, window.location.origin).toString());
  }, [booking.lookupToken]);

  const passPath = booking.lookupToken ? `/pass/${encodeURIComponent(booking.lookupToken)}` : null;
  const mapsUrl = isHttpUrl(booking.mapsUrl) ? booking.mapsUrl : null;
  const addressLine = [booking.address, booking.locality, booking.city].filter(Boolean).join(', ');
  const qrValue = passHref || booking.code;
  const qrLabel = passHref ? 'Open your pass' : `Booking code ${booking.code}`;
  const reviewVisible =
    Boolean(booking.reviewUrl) &&
    Boolean(booking.endsAtMs) &&
    now >= (booking.endsAtMs || 0);
  const dateText = dateLabel(booking.dateStr, { weekday: 'short', day: 'numeric', month: 'short' });
  const timeText = `${timeLabel(booking.startTime)} to ${timeLabel(booking.endTime)}`;
  const shareUrl = buildBookingShareUrl({
    venueName: booking.venueName || 'the venue',
    venueUrl: venuePageUrl(slug),
    bookingReference: booking.code,
    whenLabel: `${dateText} ${timeText}`,
  });

  return (
    <div className="rounded-lg border border-border bg-card p-5 sm:p-6">
      <div className="text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
          <CheckmarkDraw size={26} tone="primary" />
        </div>
        <h3 id="booking-confirmed-title" tabIndex={-1} className="mt-4 font-display text-2xl font-semibold text-foreground">
          Booking confirmed
        </h3>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Show this pass at the venue. It is also saved to your account when you are signed in.
        </p>
      </div>

      <div className="mt-5 overflow-hidden rounded-lg bg-[#04120c] text-white">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-white/40">Booking code</span>
          <span className="rounded-full bg-emerald-400/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.14em] text-emerald-300">
            {booking.status === 'checked_in' ? 'Checked in' : 'Confirmed'}
          </span>
        </div>
        <div className="flex flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="font-mono text-xl font-semibold tracking-[0.25em] text-emerald-300">{booking.code}</p>
            <div className="mt-2 flex items-center gap-2">
              {booking.logoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={booking.logoUrl}
                  alt={`${booking.venueName} logo`}
                  width={32}
                  height={32}
                  className="size-8 shrink-0 rounded-md border border-white/10 bg-white object-contain p-0.5"
                />
              )}
              <p className="min-w-0 truncate text-sm font-semibold text-white">{booking.venueName}</p>
            </div>
            {addressLine && <p className="mt-1 text-[11px] leading-4 text-white/50">{addressLine}</p>}
            <p className="mt-1 flex items-center gap-1.5 text-[11px] text-white/60">
              <CalendarDays className="size-3.5 shrink-0 text-emerald-400" aria-hidden />
              {dateText}, {timeText}
            </p>
            <p className="mt-1 text-[11px] text-white/50">
              {booking.courtName}
              {booking.paymentMethod ? `, ${booking.paymentMethod.replace(/_/g, ' ')}` : ''}
            </p>
            <p className="mt-2 text-sm font-semibold tabular-nums text-white">
              <NumberOdometer value={formatPaiseToRupees(booking.amountPaise)} />
            </p>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/35">
              Payment: {paymentStatusLabel(booking.paymentStatus)}
            </p>
            {booking.balancePaise && booking.balancePaise > 0 ? (
              <p className="mt-1 text-[10px] font-semibold text-amber-300">
                Balance at venue: {formatPaiseToRupees(booking.balancePaise)}
              </p>
            ) : null}
          </div>
          <div className="flex shrink-0 flex-col items-center gap-1.5 rounded-lg bg-white p-2">
            <QrImage value={qrValue} label={qrLabel} size={132} />
            <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-black/50">
              {passHref ? 'Open your pass' : 'Booking reference'}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <a
          href={icsHref(
            booking.code,
            booking.dateStr,
            booking.startTime,
            booking.endTime,
            slug,
            booking.courtName
          )}
          download="turfly-booking.ics"
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-2 text-[11px] font-semibold transition-colors hover:border-primary/40 sm:text-xs"
        >
          <Download className="size-3.5" aria-hidden /> Calendar
        </a>
        <a
          href={shareUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-2 text-[11px] font-semibold transition-colors hover:border-primary/40 sm:text-xs"
        >
          <Share2 className="size-3.5" aria-hidden /> Share pass
        </a>
        {mapsUrl && (
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-2 text-[11px] font-semibold transition-colors hover:border-primary/40 sm:text-xs"
          >
            <MapPin className="size-3.5" aria-hidden /> Directions
          </a>
        )}
        {passPath && (
          <a
            href={passPath}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-2 text-[11px] font-semibold text-primary transition-colors hover:border-primary/40 sm:text-xs"
          >
            <Lock className="size-3.5" aria-hidden /> Secure pass
          </a>
        )}
        {passPath && (
          <a
            href={passPath}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-2 text-[11px] font-semibold transition-colors hover:border-primary/40 sm:text-xs"
          >
            <Printer className="size-3.5" aria-hidden /> Print / save PDF
          </a>
        )}
        {passPath && (
          <a
            href={passPath}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-2 text-[11px] font-semibold transition-colors hover:border-primary/40 sm:text-xs"
            title="Open the receipt page to print or save it"
          >
            <Download className="size-3.5" aria-hidden /> Download receipt
          </a>
        )}
      </div>

      <div className="mt-4">
        <SquadSplitCard
          mode="confirmed"
          venueName={booking.venueName || 'BookTurfly Venue'}
          venueUrl={venuePageUrl(slug)}
          passUrl={passHref}
          bookingCode={booking.code}
          totalPriceRupees={Math.round(booking.amountPaise / 100)}
          courtName={booking.courtName || 'Court 1'}
          statusLabel={booking.status === 'checked_in' ? 'Checked In' : 'Slot Confirmed'}
          formattedDate={dateText}
          slotTime={`${timeLabel(booking.startTime)} - ${timeLabel(booking.endTime)}`}
          googleMapsUrl={mapsUrl}
        />
      </div>

      {reviewVisible && booking.reviewUrl && (
        <a
          href={booking.reviewUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 flex min-h-11 items-center justify-center gap-1.5 rounded-md bg-primary/[0.06] px-4 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
        >
          <Star className="size-3.5" aria-hidden /> Review this venue on Google
        </a>
      )}

      <button
        type="button"
        onClick={onAnother}
        className="mt-3 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-md border border-border bg-background text-xs font-semibold text-foreground transition-colors hover:border-primary/40"
      >
        Book another slot <ArrowRight className="size-3.5" aria-hidden />
      </button>

      <InstallHint />
      <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] font-medium text-muted-foreground">
        <Lock className="size-3.5" aria-hidden /> Pass link is private. Do not post it publicly.
      </p>
    </div>
  );
}

function UpiPayPanel({ uri, amountPaise }: { uri: string; amountPaise: number }) {
  const links = buildUpiAppLinks(uri);
  return (
    <div className="mt-4 rounded-lg border border-border bg-background p-3.5">
      <p className="text-xs font-semibold text-foreground">Pay {formatPaiseToRupees(amountPaise)} with UPI</p>
      <p className="mt-0.5 text-[11px] leading-5 text-muted-foreground">
        Open your UPI app and pay the exact amount. Keep this page open.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {links.map((link) => (
          <a
            key={link.id}
            href={link.href}
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-md border border-border bg-card px-2 text-[11px] font-semibold text-foreground transition-colors hover:border-primary/40"
          >
            <Smartphone className="size-3.5" aria-hidden /> {link.label}
          </a>
        ))}
      </div>
      <div className="mt-3 flex flex-col items-center rounded-xl border border-border/60 bg-white p-4">
        <QrImage value={uri} label="Scan to pay with any UPI app" size={240} />
        <p className="mt-2.5 text-[11px] font-semibold text-black/65">Scan on a phone, or use the buttons above.</p>
      </div>
    </div>
  );
}

export function PendingPanel({
  pending,
  slug = '',
  onCheck,
  onExpire,
  onChooseAnother,
  checking,
  note: externalNote,
}: {
  pending: PendingBooking;
  slug?: string;
  onCheck: () => void;
  onExpire: () => void;
  onChooseAnother: () => void;
  checking: boolean;
  note?: string;
}) {
  const [localNote, setLocalNote] = React.useState('');
  const upiUri = isUpiUri(pending.payment?.upi_uri)
    ? pending.payment?.upi_uri
    : isUpiUri(pending.payment?.checkout_url)
      ? pending.payment?.checkout_url
      : null;
  const externalUrl = isHttpUrl(pending.payment?.checkout_url) ? pending.payment?.checkout_url : null;
  const deadline = pending.expiresAt ? Date.parse(pending.expiresAt) : null;
  const paidNow = pending.payment?.amount_paise ?? pending.amountPaise;
  const isAdvance = paidNow < pending.amountPaise;
  const balanceAtVenue =
    pending.balancePaise ?? Math.max(pending.amountPaise - paidNow, 0);
  const isRazorpayPartner =
    pending.payment?.provider === 'razorpay_partner_upi' &&
    typeof pending.payment.config?.venue_id === 'string';
  const cashfreeSession =
    typeof pending.payment?.config?.payment_session_id === 'string'
      ? pending.payment.config.payment_session_id
      : null;
  const cashfreeMode = pending.payment?.config?.mode === 'sandbox' ? 'sandbox' : 'production';

  return (
    <div className="rounded-lg border border-amber-600/30 bg-card p-5 sm:p-6">
      <div className="text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-400">
          <Clock className="size-5" aria-hidden />
        </div>
        <h3 id="booking-pending-title" tabIndex={-1} className="mt-4 font-display text-2xl font-semibold text-foreground">
          {isRazorpayPartner
            ? 'Complete UPI payment'
            : isAdvance
              ? 'Advance verification pending'
              : 'Payment pending'}
        </h3>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          {isRazorpayPartner ? (
            <>
              Slot reserved under code{' '}
              <span className="font-mono font-semibold text-primary">{pending.code}</span>. Pay with any UPI app or scan
              the QR below to confirm instantly.
            </>
          ) : isAdvance ? (
            <>
              Your slot is confirmed under code{' '}
              <span className="font-mono font-semibold text-primary">{pending.code}</span>. The venue verifies your
              advance from its bank statement. Pay the balance at the venue.
            </>
          ) : (
            <>
              Your slot is held under code{' '}
              <span className="font-mono font-semibold text-primary">{pending.code}</span>. We confirm it only after the
              payment provider or venue verifies the payment.
            </>
          )}
        </p>
        <p className="mt-2 text-sm font-semibold tabular-nums text-foreground">
          {formatPaiseToRupees(pending.amountPaise)}
        </p>
        {pending.dateStr && pending.startTime && (
          <p className="mt-1 text-[11px] font-medium text-muted-foreground">
            {dateLabel(pending.dateStr, { weekday: 'short', day: 'numeric', month: 'short' })},{' '}
            {timeLabel(pending.startTime)} to {timeLabel(pending.endTime)}
            {pending.courtName ? `, ${pending.courtName}` : ''}
          </p>
        )}
      </div>

      {isAdvance && (
        <div className="mx-auto mt-3 max-w-sm rounded-md border border-border bg-background px-3 py-2 text-center text-[11px] leading-5 text-muted-foreground">
          Advance due now <span className="font-semibold text-foreground">{formatPaiseToRupees(paidNow)}</span>
          {', '}balance at venue{' '}
          <span className="font-semibold text-foreground">{formatPaiseToRupees(balanceAtVenue)}</span>.
        </div>
      )}

      {!isRazorpayPartner && deadline && deadline > Date.now() && (
        <div className="mx-auto mt-4 w-fit rounded-md border border-border bg-background px-3 py-2">
          <CountdownRing
            deadline={deadline}
            label={isAdvance ? 'UPI QR expires in' : 'Payment window closes in'}
            onExpire={onExpire}
          />
        </div>
      )}

      {isRazorpayPartner && typeof pending.payment?.config?.venue_id === 'string' ? (
        <div className="mt-4">
          <RazorpayUpiCheckout
            merchantId={pending.payment.config.venue_id}
            bookingId={
              typeof pending.payment.config.booking_id === 'string'
                ? pending.payment.config.booking_id
                : undefined
            }
            receiptId={
              typeof pending.payment.config.receipt_id === 'string'
                ? pending.payment.config.receipt_id
                : pending.code
            }
            amountPaise={paidNow}
            description={`${pending.venueName || 'BookTurfly'} booking ${pending.code}`}
            customerEmail={
              typeof pending.payment.config.customer_email === 'string'
                ? pending.payment.config.customer_email
                : undefined
            }
            customerPhone={
              typeof pending.payment.config.customer_phone === 'string'
                ? pending.payment.config.customer_phone
                : undefined
            }
            onPaid={() => onCheck()}
          />
        </div>
      ) : null}

      {upiUri && <UpiPayPanel uri={upiUri} amountPaise={paidNow} />}

      {externalUrl && !upiUri && (
        <div className="mt-4 rounded-lg border border-border bg-background p-3.5">
          <p className="text-[11px] leading-5 text-muted-foreground">
            Complete the secure checkout in the provider window. If it closed before you finished, check the status or
            open it again.
          </p>
          <a
            href={externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-md bg-primary px-4 text-xs font-semibold text-primary-foreground"
          >
            Open secure checkout <ExternalLink className="size-3.5" aria-hidden />
          </a>
        </div>
      )}

      {cashfreeSession && (
        <button
          type="button"
          onClick={async () => {
            try {
              const opened = await openCashfreeCheckout(cashfreeMode, cashfreeSession);
              setLocalNote(
                opened
                  ? 'Checkout opened. Finish the payment there.'
                  : 'Checkout could not open. Use the provider link or check status.'
              );
            } catch {
              setLocalNote('Checkout could not open. Use the provider link or check status.');
            }
          }}
          className="mt-2 inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-md border border-border bg-background px-4 text-xs font-semibold text-foreground"
        >
          Open Cashfree checkout
        </button>
      )}

      {externalNote || localNote ? (<p className="mt-2 text-center text-[11px] font-medium text-muted-foreground">{externalNote || localNote}</p>) : null}

      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <Button type="button" variant="outline" size="default" onClick={onCheck} loading={checking}>
          {!checking && 'Check payment status'}
        </Button>
        {pending.lookupToken && (
          <a
            href={`/pass/${encodeURIComponent(pending.lookupToken)}`}
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-4 text-xs font-semibold text-primary"
          >
            <Lock className="size-3.5" aria-hidden /> Open match pass
          </a>
        )}
        {pending.lookupToken && (
          <a
            href={`/booking/status?token=${encodeURIComponent(pending.lookupToken)}`}
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-4 text-xs font-semibold text-foreground"
          >
            Open status page
          </a>
        )}
        <Button type="button" variant="ghost" size="default" onClick={onChooseAnother}>
          Choose another time
        </Button>
      </div>

      <div className="mt-4">
        <SquadSplitCard
          mode="held"
          venueName={pending.venueName || 'BookTurfly Venue'}
          venueUrl={venuePageUrl(slug)}
          totalPriceRupees={Math.round(pending.amountPaise / 100)}
          courtName={pending.courtName || 'Court 1'}
          formattedDate={
            pending.dateStr
              ? dateLabel(pending.dateStr, { weekday: 'short', day: 'numeric', month: 'short' })
              : 'Today'
          }
          slotTime={
            pending.startTime && pending.endTime
              ? `${timeLabel(pending.startTime)} to ${timeLabel(pending.endTime)}`
              : 'Selected slot'
          }
          compact
        />
      </div>

      <p className="mt-3 text-center text-[11px] font-medium text-muted-foreground">
        {isAdvance
          ? 'Your slot is confirmed. Keep this page open after paying and the venue will verify the advance.'
          : upiUri
            ? 'Keep this page open after paying. The venue confirms the payment from its bank statement.'
            : 'This page checks the status automatically while it is open.'}
      </p>
      {!isAdvance && (
        <p className="mt-1 text-center text-[10px] text-muted-foreground">
          Choosing another time does not cancel this payment window. It expires on its own.
        </p>
      )}
    </div>
  );
}

export function ClosedPanel({
  status,
  onChooseAnother,
}: {
  status: 'expired' | 'failed' | 'cancelled';
  onChooseAnother: () => void;
}) {
  const copy =
    status === 'cancelled'
      ? {
          title: 'Booking cancelled',
          body: 'This booking is no longer active. Pick another time if you still want to play.',
        }
      : status === 'failed'
        ? {
            title: 'Payment did not complete',
            body: 'The payment was not successful, so the slot was not confirmed. Pick another time or try again.',
          }
        : {
            title: 'Payment window expired',
            body: 'The held time was released because the payment window closed. Your details are still here.',
          };

  return (
    <div className="rounded-lg border border-border bg-card p-5 sm:p-6">
      <div className="text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-full bg-destructive/10 text-destructive">
          <AlertTriangle className="size-5" aria-hidden />
        </div>
        <h3 id="booking-pending-title" tabIndex={-1} className="mt-4 font-display text-2xl font-semibold text-foreground">
          {copy.title}
        </h3>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">{copy.body}</p>
      </div>
      <Button type="button" variant="premium" size="lg" className="mt-5 w-full" onClick={onChooseAnother}>
        Choose another time <ArrowRight aria-hidden />
      </Button>
      <p className={cn('mt-3 text-center text-[11px] font-medium text-muted-foreground')}>
        <Smartphone className="mr-1 inline size-3.5 align-[-2px]" aria-hidden />
        {status === 'expired'
          ? 'If money left your account, contact the venue with your booking reference.'
          : status === 'cancelled'
            ? 'Check your booking pass for the latest payment and refund status.'
            : 'Nothing is charged unless the payment provider reports a successful payment.'}
      </p>
    </div>
  );
}

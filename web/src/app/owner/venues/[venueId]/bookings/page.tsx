import Link from 'next/link';
import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { OwnerBookingStatusForm } from '@/components/owner/OwnerForms';
import {
  BookingCancelForm,
  BookingCollectForm,
  BookingRescheduleForm,
} from '@/components/owner/BookingActions';
import { StatusBadge } from '@/components/shell/StatusBadge';
import { BookingChannelBadge, BookingSourcesCard } from '@/components/owner/BookingSourcesCard';
import { aggregateBookingChannels } from '@/lib/analytics/booking-channels';
import { resolveAppUrl } from '@/lib/app-url';
import { venueSubdomainUrl } from '@/lib/brand';
import { ButtonLink } from '@/components/ui/Button';
import { formatInr } from '@/lib/cash/money';
import { formatDate } from '@/lib/utils';
import { CalendarRange, MessageCircle, Phone, RefreshCw, ScanLine, Ticket } from 'lucide-react';

export const metadata = { title: 'Bookings' };
export const dynamic = 'force-dynamic';

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

const fieldClass = `h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground shadow-sm focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/15 ${focusRing}`;

const formatIstTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });

const istDateInput = (iso: string) =>
  new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

const istTimeInput = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Kolkata',
  });

const durationMinutes = (startsAt: string, endsAt: string) =>
  Math.max(15, Math.round((new Date(endsAt).getTime() - new Date(startsAt).getTime()) / 60_000));

export default async function OwnerBookingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ venueId: string }>;
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const { venueId } = await params;
  const { q, status } = await searchParams;
  await requireVenueAccess(venueId, `/owner/venues/${venueId}/bookings`);
  const supabase = await supabaseServerReadClient();

  const [manageRes, cancelRes, collectRes, venueRes] = await Promise.all([
    supabase.rpc('has_venue_permission', { p_venue_id: venueId, p_permission: 'manage_bookings' }),
    supabase.rpc('has_venue_permission', { p_venue_id: venueId, p_permission: 'cancel_bookings' }),
    supabase.rpc('has_venue_permission', { p_venue_id: venueId, p_permission: 'mark_collected' }),
    supabase.from('venues').select('slug').eq('id', venueId).maybeSingle(),
  ]);
  const venueSlug = (venueRes.data as { slug?: string | null } | null)?.slug || '';
  const appUrl = resolveAppUrl();
  const rootDomain = (process.env.ROOT_DOMAIN || process.env.NEXT_PUBLIC_ROOT_DOMAIN || '').trim();
  const venueBaseUrl =
    venueSlug && rootDomain
      ? `https://${venueSlug}.${rootDomain}`
      : venueSlug
        ? venueSubdomainUrl(venueSlug)
        : appUrl;
  const permissionError = manageRes.error?.message || cancelRes.error?.message || collectRes.error?.message || null;
  const canManage = manageRes.data === true;
  const canCancel = cancelRes.data === true;
  const canCollect = collectRes.data === true || canManage;

  const safeQ = q && /^[A-Za-z0-9 @._+-]{1,60}$/.test(q) ? q : '';
  let query = supabase
    .from('bookings')
    .select('*, courts(name)')
    .eq('venue_id', venueId)
    .order('starts_at', { ascending: false })
    .limit(100);
  if (status) query = query.eq('status', status as any);
  if (safeQ) {
    query = query.or(
      `public_code.ilike.%${safeQ}%,customer_name.ilike.%${safeQ}%,customer_phone.ilike.%${safeQ}%`
    );
  }

  const { data: bookings, error: bookingsError } = await query;
  const rows = (bookings as any[]) || [];
  const sourceSummary = aggregateBookingChannels(rows);

  const balanceEntries = await Promise.all(
    rows.map(async (booking) => {
      if (
        !['confirmed', 'checked_in', 'completed'].includes(String(booking.status)) ||
        booking.payment_status === 'paid'
      ) {
        return [booking.id, null] as const;
      }
      const result = await supabase.rpc('booking_payment_summary', { p_booking_id: booking.id });
      if (result.error || !result.data) return [booking.id, null] as const;
      return [booking.id, Number((result.data as any).outstanding_paise) || 0] as const;
    })
  );
  const balanceByBooking = new Map<string, number | null>(balanceEntries);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">Bookings</h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
            Search by code, customer name or phone. Status changes, cancellations, collections and reschedules are recorded against your staff account.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={`/owner/venues/${venueId}/calendar`} variant="outline" className="h-11">
            <CalendarRange /> Calendar
          </ButtonLink>
          <ButtonLink href={`/owner/check-in?venue=${venueId}`} variant="outline" className="h-11">
            <ScanLine /> Check-in
          </ButtonLink>
        </div>
      </div>

      <BookingSourcesCard
        venueBaseUrl={venueBaseUrl}
        totalBookings={sourceSummary.totalBookings}
        totalRevenuePaise={sourceSummary.totalRevenuePaise}
        rows={sourceSummary.rows}
      />

      <form method="get" className="rounded-lg border border-border bg-card p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
          <label className="min-w-0 flex-1 sm:min-w-56">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Search</span>
            <input name="q" defaultValue={q || ''} placeholder="Code, name or phone" className={fieldClass} />
          </label>
          <label className="sm:w-52">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Status</span>
            <select name="status" defaultValue={status || ''} className={fieldClass}>
              <option value="">All statuses</option>
              {['confirmed', 'pending_payment', 'checked_in', 'completed', 'cancelled_by_customer', 'cancelled_by_venue', 'no_show', 'expired'].map((value) => (
                <option key={value} value={value}>{value.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={`inline-flex h-11 items-center justify-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 ${focusRing}`}>
              Filter
            </button>
            {(q || status) && (
              <Link href={`/owner/venues/${venueId}/bookings`} className={`inline-flex h-11 items-center justify-center rounded-lg border border-border px-4 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground ${focusRing}`}>
                Clear
              </Link>
            )}
          </div>
        </div>
      </form>

      {permissionError && (
        <div className="rounded-lg border border-amber-500/25 bg-amber-500/[0.06] px-4 py-3 text-xs font-medium text-amber-800 dark:text-amber-300">
          Booking permissions could not be verified. Actions stay server-authorized and will be rejected if your role lacks access.
        </div>
      )}

      {bookingsError ? (
        <div role="alert" className="rounded-lg border border-destructive/25 bg-destructive/[0.06] px-5 py-10 text-center">
          <p className="font-display text-base font-semibold text-foreground">Bookings could not load</p>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
            The list is hidden rather than shown as empty. Check the connection and try again.
          </p>
          <div className="mt-4">
            <ButtonLink href={`/owner/venues/${venueId}/bookings`} variant="outline" className="h-11">
              <RefreshCw /> Try again
            </ButtonLink>
          </div>
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border px-5 py-12 text-center">
          <p className="text-sm font-semibold text-foreground">{q || status ? 'No bookings match these filters' : 'No bookings yet'}</p>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
            {q || status
              ? 'Clear the filters to see the full booking list for this venue.'
              : 'Online and manual bookings appear here. Open the calendar to add a booking or block a slot.'}
          </p>
          <div className="mt-4">
            <ButtonLink href={q || status ? `/owner/venues/${venueId}/bookings` : `/owner/venues/${venueId}/calendar`} variant="outline" className="h-11">
              {q || status ? 'Clear filters' : <><CalendarRange /> Open calendar</>}
            </ButtonLink>
          </div>
        </div>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            Showing {rows.length} booking{rows.length === 1 ? '' : 's'}
            {q || status ? ' matching these filters' : ''}.
          </p>
          <div className="space-y-3">
            {rows.map((booking) => {
              const outstanding = balanceByBooking.get(booking.id);
              const cancellable = ['pending_payment', 'held', 'confirmed'].includes(String(booking.status));
              const collectable =
                canCollect &&
                outstanding !== null &&
                outstanding !== undefined &&
                outstanding > 0 &&
                ['confirmed', 'checked_in', 'completed'].includes(String(booking.status));
              return (
                <article key={booking.id} className="rounded-lg border border-border bg-card p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-primary">{booking.public_code}</span>
                        <StatusBadge status={booking.status} />
                        <StatusBadge status={booking.payment_status} />
                        <BookingChannelBadge
                          trafficChannel={booking.traffic_channel}
                          utmSource={booking.utm_source}
                          utmMedium={booking.utm_medium}
                          referrerHost={booking.referrer_host}
                          bookingSource={booking.booking_source}
                        />
                      </div>
                      <p className="mt-2 text-sm font-semibold text-foreground">{booking.customer_name}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{booking.customer_phone || 'No phone recorded'}</p>
                      {booking.customer_phone ? (
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          <a
                            href={`tel:${String(booking.customer_phone).replace(/[^+\d]/g, '')}`}
                            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                          >
                            <Phone className="size-3.5 text-primary" aria-hidden />
                            Call
                          </a>
                          <a
                            href={`https://wa.me/${String(booking.customer_phone).replace(/\D/g, '').replace(/^0+/, '').replace(/^(\d{10})$/, '91$1')}?text=${encodeURIComponent(`Hi ${booking.customer_name || ''}, your booking ${booking.public_code} at ${booking.courts?.name || 'our turf'} is confirmed for ${formatDate(booking.starts_at, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })} at ${formatIstTime(booking.starts_at)}.`)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:border-primary/40 hover:text-primary"
                          >
                            <MessageCircle className="size-3.5 text-primary" aria-hidden />
                            WhatsApp
                          </a>
                        </div>
                      ) : null}
                      <p className="mt-2 text-xs text-muted-foreground">
                        {booking.courts?.name || 'Court'} | {formatDate(booking.starts_at, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })} | {formatIstTime(booking.starts_at)} to {formatIstTime(booking.ends_at)}
                      </p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Channel: {booking.referrer_host ? `via ${booking.referrer_host}` : String(booking.utm_source || booking.booking_source || 'direct').replace(/_/g, ' ')}
                        {booking.utm_campaign ? ` | Campaign ID: ${booking.utm_campaign}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                      <p className="text-sm font-semibold tabular-nums text-foreground">{formatInr(Number(booking.total_amount_paise || 0), 2)}</p>
                      {outstanding !== null && outstanding !== undefined && outstanding > 0 && (
                        <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                          Balance {formatInr(outstanding, 2)}
                        </p>
                      )}
                      <OwnerBookingStatusForm bookingId={booking.id} status={booking.status} />
                      {collectable && (
                        <BookingCollectForm
                          venueId={venueId}
                          bookingId={booking.id}
                          outstandingPaise={outstanding ?? 0}
                          canCollect={canCollect}
                        />
                      )}
                      {booking.status === 'confirmed' && canManage && (
                        <BookingRescheduleForm
                          bookingId={booking.id}
                          defaultDate={istDateInput(booking.starts_at)}
                          defaultTime={istTimeInput(booking.starts_at)}
                          duration={durationMinutes(booking.starts_at, booking.ends_at)}
                          canReschedule={canManage}
                        />
                      )}
                      {cancellable && canCancel && (
                        <BookingCancelForm bookingId={booking.id} canCancel={canCancel} />
                      )}
                      {['confirmed', 'checked_in'].includes(String(booking.status)) && (
                        <ButtonLink
                          href={`/owner/venues/${venueId}/bookings/${booking.id}/pass`}
                          variant="outline"
                          size="sm"
                          className="h-11"
                        >
                          <Ticket /> View pass
                        </ButtonLink>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

import Link from 'next/link';
import { requireOwner } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { DashboardShell, type ShellNavItem } from '@/components/shell/DashboardShell';
import { StatusBadge } from '@/components/shell/StatusBadge';
import { ButtonLink } from '@/components/ui/Button';
import { WalkInBookingPanel, WalkInQuickAction } from '@/components/owner/WalkInBookingPanel';
import { OwnerTodayPulseVisual } from '@/components/owner/OwnerVisualCharts';
import { NumberOdometer } from '@/components/ui/NumberOdometer';
import { getVenueFreeSlotSummary } from '@/app/owner/dashboard/availability-summary';
import { formatInr } from '@/lib/cash/money';
import { todayInIst } from '@/lib/cash/date';
import type { VenueOperationsSummary } from '@/lib/cash/types';
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  CalendarRange,
  CheckCircle2,
  Landmark,
  MapPin,
  Plus,
  ReceiptText,
  ScanLine,
  Share2,
  type LucideIcon,
} from 'lucide-react';

export const metadata = { title: 'Owner dashboard', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const NAV: ShellNavItem[] = [
  { label: 'Overview', href: '/owner/dashboard', icon: 'overview', exact: true },
  { label: 'Check-in', href: '/owner/check-in', icon: 'passes' },
  { label: 'My venues', href: '/owner/venues', icon: 'venues' },
  { label: 'Add venue', href: '/owner/onboarding?new=1', icon: 'add' },
  { label: 'Subscription', href: '/owner/subscription', icon: 'payments' },
];

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

const formatIstTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });

const formatIstDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });

interface DashboardVenue {
  id: string;
  name: string;
  slug: string;
  status: string;
  city: string | null;
  locality: string | null;
  cover_image: string | null;
  timezone: string | null;
}

interface SummaryResult {
  venueId: string;
  data: VenueOperationsSummary | null;
  error: string | null;
}

function isLiveBooking(status: string): boolean {
  return status !== 'expired' && status !== 'no_show' && !status.startsWith('cancelled');
}

function missingFunction(message: string | null): boolean {
  const text = (message || '').toLowerCase();
  return text.includes('could not find the function') || text.includes('schema cache');
}

export default async function OwnerDashboard({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; venue?: string; razorpay?: string; razorpay_error?: string }>;
}) {
  const search = await searchParams;
  const { user, memberships, isPlatformAdmin } = await requireOwner();
  const supabase = await supabaseServerReadClient();

  const ids = memberships.map((membership) => membership.venue_id);
  const day = todayInIst();
  const start = `${day}T00:00:00+05:30`;
  const end = `${day}T23:59:59+05:30`;
  const nowIso = new Date().toISOString();

  const venuesRes = ids.length
    ? await supabase
        .from('venues')
        .select('id, name, slug, status, city, locality, cover_image, timezone')
        .in('id', ids)
        .order('created_at')
    : { data: [] as DashboardVenue[] };
  const venues = ((venuesRes.data as DashboardVenue[] | null) || []) as DashboardVenue[];

  const requestedVenueId = typeof search.venue === 'string' ? search.venue : null;
  const selectedVenueId = venues.some((venue) => venue.id === requestedVenueId)
    ? requestedVenueId
    : null;
  const scopedIds = selectedVenueId ? [selectedVenueId] : ids;

  const [todayRes, upcomingRes, pendingRes, subsRes, reviewRes, upiRes, courtsRes] = await Promise.all([
    scopedIds.length
      ? supabase
          .from('bookings')
          .select('id, public_code, customer_name, total_amount_paise, status, payment_status, starts_at, ends_at, court_id, venue_id, venues(name), courts(name)')
          .in('venue_id', scopedIds)
          .gte('starts_at', start)
          .lte('starts_at', end)
          .order('starts_at')
      : Promise.resolve({ data: [] as any[] }),
    scopedIds.length
      ? supabase
          .from('bookings')
          .select('id, public_code, customer_name, starts_at, ends_at, status, payment_status, venue_id, venues(name), courts(name)')
          .in('venue_id', scopedIds)
          .gte('starts_at', nowIso)
          .in('status', ['confirmed', 'checked_in'])
          .order('starts_at')
          .limit(6)
      : Promise.resolve({ data: [] as any[] }),
    scopedIds.length
      ? supabase
          .from('bookings')
          .select('id', { count: 'exact', head: true })
          .in('venue_id', scopedIds)
          .in('status', ['pending_payment', 'held'])
      : Promise.resolve({ count: 0 }),
    scopedIds.length
      ? supabase.from('subscriptions').select('venue_id, plan, status').in('venue_id', scopedIds)
      : Promise.resolve({ data: [] as any[] }),
    scopedIds.length
      ? supabase
          .from('review_requests')
          .select('id', { count: 'exact', head: true })
          .in('venue_id', scopedIds)
          .eq('status', 'eligible')
      : Promise.resolve({ count: 0, error: null }),
    scopedIds.length
      ? supabase
          .from('payments')
          .select('id, amount_paise, created_at, expires_at, provider_order_id, bookings!inner(id, public_code, customer_name, customer_phone, venue_id)')
          .eq('provider', 'upi_qr')
          .eq('status', 'created')
          .eq('verification_status', 'pending')
          .in('bookings.venue_id', scopedIds)
          .order('created_at', { ascending: true })
          .limit(20)
      : Promise.resolve({ data: [] as any[], error: null }),
    scopedIds.length
      ? supabase
          .from('courts')
          .select('id, name, venue_id, supported_sports, default_duration_minutes')
          .in('venue_id', scopedIds)
          .eq('is_active', true)
          .order('name')
      : Promise.resolve({ data: [] as any[] }),
  ]);

  const today = ((todayRes.data as any[]) || []);
  const upcoming = ((upcomingRes.data as any[]) || []);
  const courts = ((courtsRes.data as any[]) || []);
  const subByVenue: Record<string, any> = {};
  ((subsRes.data as any[]) || []).forEach((subscription) => {
    subByVenue[subscription.venue_id] = subscription;
  });

  const [summaries, availability] = await Promise.all([
    Promise.all(
      scopedIds.map(async (venueId): Promise<SummaryResult> => {
        const result = await supabase.rpc('venue_operations_summary', {
          p_venue_id: venueId,
          p_date: day,
        });
        return {
          venueId,
          data: result.error ? null : (result.data as unknown as VenueOperationsSummary),
          error: result.error?.message || null,
        };
      })
    ),
    Promise.all(
      scopedIds.map((venueId) =>
        getVenueFreeSlotSummary(
          supabase,
          venueId,
          day,
          venues.find((venue) => venue.id === venueId)?.timezone
        )
      )
    ),
  ]);

  const liveToday = today.filter((booking) => isLiveBooking(String(booking.status)));
  const confirmedToday = liveToday.filter(
    (booking) => booking.status === 'confirmed' || booking.status === 'checked_in'
  ).length;
  const awaitingPayment = pendingRes.count ?? 0;
  const approvedVenues = venues.filter((venue) => venue.status === 'approved').length;

  const financeRows = summaries.filter((summary) => summary.data?.totals);
  const financeError = summaries.find((summary) => summary.error)?.error || null;
  const totals = financeRows.reduce(
    (acc, summary) => {
      const value = summary.data!.totals;
      acc.cash += Number(value.cash_collections_paise) || 0;
      acc.upi += Number(value.upi_collections_paise) || 0;
      acc.card += Number(value.card_collections_paise) || 0;
      acc.offline += Number(value.offline_collections_paise) || 0;
      acc.online += Number(value.online_captured_paise) || 0;
      acc.outstanding += Number(value.bookings_outstanding_paise) || 0;
      acc.handovers += Number(summary.data!.pending_handovers_count) || 0;
      return acc;
    },
    { cash: 0, upi: 0, card: 0, offline: 0, online: 0, outstanding: 0, handovers: 0 }
  );
  const pendingClosings = summaries.filter(
    (summary) => summary.data && summary.data.closing?.status !== 'approved'
  ).length;
  const availabilityUnavailable = availability.some((result) => !result.ok);
  const freeSlots = availability.reduce((sum, result) => (result.ok ? sum + result.free : sum), 0);
  const totalSlots = availability.reduce((sum, result) => (result.ok ? sum + result.total : sum), 0);
  const reviewWaiting = reviewRes.error ? null : reviewRes.count ?? 0;
  const pendingUpiRows = upiRes.error ? [] : ((upiRes.data as any[]) || []);
  const pendingUpi = pendingUpiRows.length;

  const alertVenueId = selectedVenueId || venues[0]?.id || '';
  const alerts: { title: string; hint: string; href: string; cta: string }[] = [];
  if (pendingUpi > 0 && alertVenueId) {
    alerts.push({
      title: `${pendingUpi} manual UPI payment${pendingUpi === 1 ? '' : 's'} waiting`,
      hint: 'Match the bank/UPI UTR before marking the booking paid.',
      href: `/owner/venues/${alertVenueId}/payments/upi-queue`,
      cta: 'Review UPI queue',
    });
  }
  if (pendingClosings > 0 && alertVenueId) {
    alerts.push({
      title: `${pendingClosings} day closing${pendingClosings === 1 ? '' : 's'} not approved`,
      hint: 'Count cash and approve the closing for each open business day.',
      href: `/owner/venues/${alertVenueId}/cash`,
      cta: 'Open cash and closing',
    });
  }
  if (totals.handovers > 0 && alertVenueId) {
    alerts.push({
      title: `${totals.handovers} cash handover${totals.handovers === 1 ? '' : 's'} requested`,
      hint: 'A handover needs an owner or manager decision.',
      href: `/owner/venues/${alertVenueId}/cash`,
      cta: 'Decide handover',
    });
  }
  if (totals.outstanding > 0 && alertVenueId) {
    alerts.push({
      title: `${formatInr(totals.outstanding, 0)} outstanding on bookings`,
      hint: 'Collect balances from the booking row or the payments page.',
      href: `/owner/venues/${alertVenueId}/payments`,
      cta: 'Open payments',
    });
  }
  if ((reviewWaiting ?? 0) > 0 && alertVenueId) {
    alerts.push({
      title: `${reviewWaiting} review request${reviewWaiting === 1 ? '' : 's'} ready`,
      hint: 'Open the WhatsApp review flow for players who already played.',
      href: `/owner/venues/${alertVenueId}/review-requests`,
      cta: 'Open review requests',
    });
  }

  const firstVenue = selectedVenueId ? venues.find((venue) => venue.id === selectedVenueId) : venues[0];
  const calendarHref = firstVenue ? `/owner/venues/${firstVenue.id}/calendar` : '/owner/onboarding?new=1';
  const checkInHref = firstVenue ? `/owner/check-in?venue=${firstVenue.id}` : '/owner/check-in';
  const walkInVenue = firstVenue || null;
  const walkInAvailability = walkInVenue
    ? availability.find((result, index) => scopedIds[index] === walkInVenue.id)
    : null;
  const walkInPermission = walkInVenue
    ? await supabase.rpc('has_venue_permission', {
        p_venue_id: walkInVenue.id,
        p_permission: 'manage_bookings',
      })
    : null;
  const canWalkIn = walkInPermission?.data === true;
  const walkInCourts = walkInVenue
    ? courts
        .filter((court) => court.venue_id === walkInVenue.id)
        .map((court) => ({
          id: court.id,
          name: court.name,
          supported_sports:
            Array.isArray(court.supported_sports) && court.supported_sports.length > 0
              ? (court.supported_sports as string[])
              : [String(court.sport || 'football-5')],
          default_duration_minutes: Number(court.default_duration_minutes) || 60,
        }))
    : [];
  const nextSlot = walkInAvailability?.ok ? walkInAvailability.nextSlot : null;
  const walkInPreset =
    nextSlot && walkInVenue
      ? {
          court_id: nextSlot.court_id,
          court_name: nextSlot.court_name,
          sport_slug:
            walkInCourts.find((court) => court.id === nextSlot.court_id)?.supported_sports[0] || 'football',
          date: nextSlot.date_str,
          start_time: nextSlot.start_time,
          duration_minutes: nextSlot.duration_minutes,
          price_paise: nextSlot.price_paise,
        }
      : null;

  const todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'Asia/Kolkata',
  });

  const pendingReviewVenues = venues.filter((venue) => venue.status === 'pending_review');
  const unpaidVenues = venues.filter((venue) => {
    const status = String(subByVenue[venue.id]?.status || '').toLowerCase();
    return status !== 'active' && status !== 'trialing';
  });

  return (
    <DashboardShell
      user={{ full_name: user.full_name, email: user.email }}
      nav={
        isPlatformAdmin
          ? [...NAV, { label: 'Platform admin', href: '/platform-admin/overview', icon: 'audit' }]
          : NAV
      }
      eyebrow="Owner console"
      title="Overview"
      venues={venues.map((venue) => ({
        id: venue.id,
        name: venue.name,
        slug: venue.slug,
        status: venue.status,
      }))}
      actions={
        <ButtonLink href="/owner/onboarding?new=1" size="sm" className="h-11">
          <Plus className="size-3.5" /> New venue
        </ButtonLink>
      }
    >
      <div className="space-y-8">
        {search.error === 'access_denied' && (
          <div className="rounded-lg border border-destructive/25 bg-destructive/[0.06] px-4 py-3 text-sm font-medium text-destructive">
            You do not have access to that venue.
          </div>
        )}
        {search.razorpay_error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-destructive/[0.08] px-4 py-3 text-xs font-semibold text-destructive"
          >
            <span>
              {search.razorpay_error === 'missing_state' || search.razorpay_error === 'invalid_state'
                ? 'Razorpay OAuth security state did not validate. Open Payment Setup for your venue and click Connect with Razorpay to retry.'
                : search.razorpay_error === 'app_mode_mismatch'
                  ? 'Razorpay Partner App mode mismatch: ensure Vercel Production has Live RAZORPAY_CLIENT_ID & RAZORPAY_CLIENT_SECRET, then reconnect Razorpay.'
                  : `Could not complete Razorpay connection (${search.razorpay_error.replace(/_/g, ' ')}). Open Payment Setup to try again.`}
            </span>
            {venues[0]?.id ? (
              <ButtonLink
                href={`/owner/venues/${venues[0].id}/payments/setup`}
                variant="outline"
                size="sm"
                className="h-9 shrink-0"
              >
                Open Payment Setup
              </ButtonLink>
            ) : null}
          </div>
        )}

        {venues.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-primary/25 bg-primary/[0.05] p-5">
            <div className="max-w-xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
                Welcome to BookTurfly
              </p>
              <h2 className="mt-1 font-display text-lg font-bold text-foreground">
                Create your venue to launch your booking site
              </h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Add your courts, weekday/weekend pricing, and photos in minutes. Once submitted, our team reviews and approves your live booking page.
              </p>
            </div>
            <ButtonLink href="/owner/onboarding?new=1" variant="premium" className="h-11 shrink-0">
              <Plus className="size-4" /> Set up my turf
            </ButtonLink>
          </div>
        ) : null}

        {pendingReviewVenues.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/[0.08] px-4 py-3.5 text-xs text-amber-950 dark:text-amber-200">
            <div className="min-w-0">
              <p className="font-bold">
                Venue under review ({pendingReviewVenues.map((v) => v.name).join(', ')})
              </p>
              <p className="mt-0.5 leading-5 opacity-90">
                Your venue is currently under review and will be accepted by the BookTurfly team shortly. You can continue configuring courts, pricing, photos, and Razorpay payouts right now.
              </p>
            </div>
            <ButtonLink
              href={`/owner/venues/${pendingReviewVenues[0].id}/payments/setup`}
              variant="outline"
              size="sm"
              className="h-10 shrink-0"
            >
              Connect Razorpay payouts
            </ButtonLink>
          </div>
        ) : null}

        {unpaidVenues.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-card px-4 py-3.5 text-xs shadow-xs">
            <div className="min-w-0">
              <p className="font-bold text-foreground">
                Activate your BookTurfly plan ({unpaidVenues.map((v) => v.name).join(', ')})
              </p>
              <p className="mt-0.5 leading-5 text-muted-foreground">
                Pay via Razorpay to enable live public bookings as soon as our team approves your venue.
              </p>
            </div>
            <ButtonLink href="/owner/subscription" variant="premium" size="sm" className="h-10 shrink-0">
              Activate subscription <ArrowRight className="size-3.5" />
            </ButtonLink>
          </div>
        ) : null}

        <nav aria-label="Venue filter" className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Venue
          </span>
          <Link
            href="/owner/dashboard"
            aria-current={!selectedVenueId ? 'page' : undefined}
            className={`inline-flex min-h-11 items-center rounded-full border px-3 text-xs font-semibold transition-colors ${focusRing} ${
              !selectedVenueId
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground'
            }`}
          >
            All venues
          </Link>
          {venues.map((venue) => (
            <Link
              key={venue.id}
              href={`/owner/dashboard?venue=${venue.id}`}
              aria-current={selectedVenueId === venue.id ? 'page' : undefined}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors ${focusRing} ${
                selectedVenueId === venue.id
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground'
              }`}
            >
              <span
                className={`size-1.5 rounded-full ${
                  venue.status === 'approved' ? 'bg-primary' : 'bg-amber-500'
                }`}
                aria-hidden
              />
              {venue.name}
            </Link>
          ))}
        </nav>

        <section aria-labelledby="today-heading" className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border p-5 sm:p-6">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">Today</p>
              <h2 id="today-heading" className="mt-1 font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                {todayLabel}
              </h2>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                {venues.length === 0
                  ? 'Create a venue to start taking bookings and managing a calendar.'
                  : selectedVenueId
                    ? `${firstVenue?.name}. ${approvedVenues ? 'Approved and taking bookings.' : 'Not public yet.'} Asia/Kolkata business day.`
                    : `${venues.length} venue${venues.length === 1 ? '' : 's'}${approvedVenues ? `, ${approvedVenues} approved` : ''}. Asia/Kolkata business day.`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <ButtonLink href={calendarHref} variant="premium" className="h-11">
                <CalendarRange /> Open calendar
              </ButtonLink>
              {firstVenue && (
                <ButtonLink href={checkInHref} variant="outline" className="h-11">
                  <ScanLine /> Check-in desk
                </ButtonLink>
              )}
            </div>
          </div>

          <OwnerTodayPulseVisual
            confirmedToday={confirmedToday}
            freeSlots={freeSlots}
            totalSlots={totalSlots}
            onlinePaise={totals.online}
            cashCounterPaise={totals.cash + totals.card}
            upiCounterPaise={totals.upi}
            outstandingPaise={totals.outstanding}
            availabilityUnavailable={availabilityUnavailable}
            financeUnavailable={financeRows.length === 0}
          />

          <dl className="grid grid-cols-2 gap-3 border-b border-border bg-background/40 p-4 sm:grid-cols-3 xl:grid-cols-6 sm:p-5">
            <TodayMetric
              label="Booked today"
              value={String(confirmedToday)}
              hint={`${liveToday.length} active match${liveToday.length === 1 ? '' : 'es'} today`}
            />
            <TodayMetric
              label="Empty slots left"
              value={availabilityUnavailable ? 'Needs access' : String(freeSlots)}
              hint={
                availabilityUnavailable
                  ? 'Needs view bookings access'
                  : `Out of ${totalSlots} total slots today`
              }
              tone={freeSlots === 0 && !availabilityUnavailable ? 'warn' : 'default'}
            />
            <TodayMetric
              label="Money received"
              value={financeRows.length ? formatInr(totals.offline + totals.online, 0) : 'Needs finance'}
              hint={
                financeRows.length
                  ? `Cash ${formatInr(totals.cash, 0)} · Gate UPI ${formatInr(totals.upi, 0)} · Online ${formatInr(totals.online, 0)}`
                  : 'View finance permission required'
              }
            />
            <TodayMetric
              label="To collect"
              value={financeRows.length ? formatInr(totals.outstanding, 0) : 'Needs finance'}
              hint={financeRows.length ? 'Balance cash due at gate' : 'View finance permission required'}
              tone={totals.outstanding > 0 ? 'warn' : 'default'}
            />
            <TodayMetric
              label="UPI to check"
              value={upiRes.error ? 'Needs access' : String(pendingUpi)}
              hint={upiRes.error ? 'View finance permission required' : 'UTR screenshots/refs pending'}
              tone={pendingUpi > 0 ? 'warn' : 'default'}
            />
            <TodayMetric
              label="Daily closing"
              value={financeRows.length ? `${pendingClosings} open` : 'Needs finance'}
              hint={financeRows.length ? `${totals.handovers} staff cash handover pending` : 'View finance permission required'}
              tone={pendingClosings > 0 || totals.handovers > 0 ? 'warn' : 'default'}
            />
          </dl>

          {financeError && (
            <div className="border-b border-border px-5 py-4 sm:px-6">
              <p className="rounded-lg border border-amber-500/25 bg-amber-500/[0.06] px-3 py-2 text-xs font-medium text-amber-800 dark:text-amber-300">
                {missingFunction(financeError)
                  ? 'Finance totals are unavailable because the owner operations migration is not applied.'
                  : 'Finance totals need the View finance permission for every selected venue.'}
              </p>
            </div>
          )}

          {alerts.length > 0 && (
            <div className="border-b border-border px-5 py-4 sm:px-6">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Needs attention</h3>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {alerts.map((alert) => (
                  <li key={alert.title}>
                    <Link
                      href={alert.href}
                      className={`flex min-h-16 items-start gap-3 rounded-lg border border-amber-500/25 bg-amber-500/[0.05] p-3 transition-colors hover:border-amber-500/50 ${focusRing}`}
                    >
                      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-foreground">{alert.title}</span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{alert.hint}</span>
                        <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-primary">
                          {alert.cta} <ArrowRight className="size-3" aria-hidden />
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {alerts.length === 0 && venues.length > 0 && (
            <div className="flex items-center gap-2 border-b border-border px-5 py-4 text-xs font-medium text-primary sm:px-6">
              <CheckCircle2 className="size-4" aria-hidden /> No urgent owner actions right now.
            </div>
          )}

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 sm:px-6">
              <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Today&apos;s schedule</h3>
              {firstVenue && (
                <Link
                  href={`/owner/venues/${firstVenue.id}/bookings`}
                  className={`inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-primary underline-offset-4 hover:underline ${focusRing}`}
                >
                  All bookings <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              )}
            </div>

            {liveToday.length === 0 ? (
              <div className="px-5 pb-6 sm:px-6">
                <div className="rounded-lg border border-dashed border-border bg-background/50 px-4 py-10 text-center">
                  <CalendarRange className="mx-auto size-5 text-muted-foreground" aria-hidden />
                  <p className="mt-3 text-sm font-semibold text-foreground">No bookings today</p>
                  <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
                    {venues.length === 0
                      ? 'Create your first venue, then open its calendar to add a manual booking or block a slot.'
                      : 'Open the calendar to add a manual booking or block time for maintenance.'}
                  </p>
                  <div className="mt-4">
                    <ButtonLink href={calendarHref} variant="outline" className="h-11">
                      {venues.length === 0 ? <><Plus /> Create venue</> : <><CalendarRange /> Open calendar</>}
                    </ButtonLink>
                  </div>
                </div>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {liveToday.map((booking) => (
                  <li key={booking.id}>
                    <Link
                      href={`/owner/venues/${booking.venue_id}/bookings?q=${encodeURIComponent(booking.public_code)}`}
                      className={`flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3 transition-colors hover:bg-muted/40 sm:px-6 ${focusRing}`}
                    >
                      <span className="w-16 shrink-0 text-xs font-semibold tabular-nums text-foreground">
                        {formatIstTime(booking.starts_at)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-mono text-[11px] font-semibold text-primary">{booking.public_code}</span>
                        <span className="mt-0.5 block truncate text-sm font-semibold text-foreground">{booking.customer_name}</span>
                        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                          {booking.venues?.name}
                          {booking.courts?.name ? ` | ${booking.courts.name}` : ''}
                        </span>
                      </span>
                      <span className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={booking.status} />
                        <StatusBadge status={booking.payment_status} />
                      </span>
                      <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section aria-label="Quick actions" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
          <QuickAction
            href={firstVenue ? `/owner/venues/${firstVenue.id}/finance` : '/owner/onboarding?new=1'}
            icon={Landmark}
            label="Money"
            hint="Collections, dues and reports"
          />
          <WalkInQuickAction />
          <QuickAction href={calendarHref} icon={Ban} label="Block slot" hint="Maintenance or offline time" />
          <QuickAction href={checkInHref} icon={ScanLine} label="Scan QR" hint="Open the check-in desk" />
          <QuickAction
            href={firstVenue ? `/t/${firstVenue.slug}` : '/owner/onboarding?new=1'}
            icon={Share2}
            label="Share link"
            hint={firstVenue ? 'Public booking page' : 'Create a venue first'}
          />
          <QuickAction
            href={firstVenue ? `/owner/venues/${firstVenue.id}/expenses` : '/owner/onboarding?new=1'}
            icon={ReceiptText}
            label="Add expense"
            hint="Cash or business expense"
          />
        </section>

        {walkInVenue && canWalkIn && (
          <section id="walk-in" aria-label="Walk-in booking">
            <WalkInBookingPanel
              venueId={walkInVenue.id}
              venueName={walkInVenue.name}
              today={day}
              courts={walkInCourts}
              preset={walkInPreset}
            />
          </section>
        )}

        {walkInVenue && !canWalkIn && (
          <div className="rounded-lg border border-border bg-card p-4 text-xs text-muted-foreground">
            Your role can view this dashboard but not create bookings. Ask the owner for <strong>Manage bookings</strong> to take walk-ins.
          </div>
        )}

        <section aria-labelledby="upcoming-heading">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-3">
            <div>
              <h2 id="upcoming-heading" className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Next bookings</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {awaitingPayment > 0 ? `${awaitingPayment} held or pending payment booking${awaitingPayment === 1 ? '' : 's'}.` : 'Confirmed and checked-in bookings coming up.'}
              </p>
            </div>
            {firstVenue && (
              <Link href={`/owner/venues/${firstVenue.id}/bookings`} className={`inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-primary underline-offset-4 hover:underline ${focusRing}`}>
                All bookings <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            )}
          </div>
          <div className="mt-5 overflow-hidden rounded-lg border border-border bg-card">
            <ul className="divide-y divide-border">
              {upcoming.map((booking) => (
                <li key={booking.id}>
                  <Link
                    href={`/owner/venues/${booking.venue_id}/bookings?q=${encodeURIComponent(booking.public_code)}`}
                    className={`flex min-h-16 flex-wrap items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-muted/40 ${focusRing}`}
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-semibold text-primary">{booking.public_code}</p>
                      <p className="mt-1 text-sm text-foreground">
                        {booking.venues?.name}
                        {booking.courts?.name ? ` | ${booking.courts.name}` : ''}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{booking.customer_name}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={booking.status} />
                      <span className="text-xs font-semibold tabular-nums text-foreground">
                        {formatIstDateTime(booking.starts_at)}
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
              {upcoming.length === 0 && (
                <li className="px-5 py-10 text-center text-sm text-muted-foreground">No upcoming bookings yet.</li>
              )}
            </ul>
          </div>
        </section>

        <section aria-labelledby="venues-heading">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-3">
            <div>
              <h2 id="venues-heading" className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Your venues</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {venues.length === 0 ? 'No venues yet.' : `${venues.length} venue${venues.length === 1 ? '' : 's'} in your workspace.`}
              </p>
            </div>
            <Link href="/owner/venues" className={`inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-primary underline-offset-4 hover:underline ${focusRing}`}>
              Manage all <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>

          {venues.length === 0 ? (
            <div className="mt-5 rounded-lg border border-dashed border-border bg-card/50 px-5 py-16 text-center">
              <span className="mx-auto grid size-12 place-items-center rounded-lg bg-primary/[0.07] text-primary"><MapPin className="size-5" /></span>
              <h3 className="mt-4 font-display text-xl font-semibold text-foreground">Create your first venue</h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                Drafts are unlimited and stay private until BookTurfly reviews and approves the listing.
              </p>
              <div className="mt-6"><ButtonLink href="/owner/onboarding?new=1"><Plus /> Create venue</ButtonLink></div>
            </div>
          ) : (
            <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {venues.map((venue) => {
                const subscription = subByVenue[venue.id];
                return (
                  <Link key={venue.id} href={`/owner/venues/${venue.id}/calendar`} className={`group flex flex-col overflow-hidden rounded-lg border border-border bg-card transition-colors hover:border-primary/40 ${focusRing}`}>
                    <div className="h-28 bg-muted">
                      {venue.cover_image && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={venue.cover_image} alt="" className="size-full object-cover" />
                      )}
                    </div>
                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-display text-base font-semibold text-foreground">{venue.name}</p>
                        <ArrowRight className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
                      </div>
                      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground"><MapPin className="size-3.5" /> {venue.locality}, {venue.city}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <StatusBadge status={venue.status} />
                        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                          {subscription?.plan || 'No plan'}
                        </span>
                        {subscription && <StatusBadge status={subscription.status} />}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </DashboardShell>
  );
}

function TodayMetric({
  label,
  value,
  hint,
  tone = 'default',
}: {
  label: string;
  value: string;
  hint: string;
  tone?: 'default' | 'warn';
}) {
  return (
    <div className="flex flex-col justify-between rounded-xl border border-border bg-card p-3.5 sm:p-4">
      <dt className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{label}</dt>
      <dd className={`mt-2 font-display text-2xl font-bold leading-none tracking-tight tabular-nums ${tone === 'warn' ? 'text-amber-700 dark:text-amber-400' : 'text-foreground'}`}>
        <NumberOdometer value={value} />
      </dd>
      <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{hint}</p>
    </div>
  );
}

function QuickAction({
  href,
  icon: Icon,
  label,
  hint,
}: {
  href: string;
  icon: LucideIcon;
  label: string;
  hint: string;
}) {
  return (
    <Link
      href={href}
      className={`group flex min-h-20 items-center gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/40 ${focusRing}`}
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/[0.08] text-primary">
        <Icon className="size-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-foreground">{label}</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{hint}</span>
      </span>
      <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
    </Link>
  );
}

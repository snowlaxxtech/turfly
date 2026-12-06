import { Suspense } from 'react';
import Link from 'next/link';
import { Download, RefreshCw } from 'lucide-react';
import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { ButtonLink } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/skeleton';
import { DateRangeControls } from '@/components/reports/DateRangeControls';
import { BookingSourcesCard } from '@/components/owner/BookingSourcesCard';
import { aggregateBookingChannels } from '@/lib/analytics/booking-channels';
import { resolveAppUrl } from '@/lib/app-url';
import { venueSubdomainUrl } from '@/lib/brand';
import { TrendChart, UtilisationTable, PeakHoursHeatmap, MixTable } from '@/components/reports/charts';
import { BookingDetailTable, ExpenseBreakdownTable, RefundBreakdownTable, StatusBreakdownTable } from '@/components/reports/owner-report-tables';
import { Definitions, EmptyState, ReportCard, ReportError, ReportKpi, ReportWarning } from '@/components/reports/report-ui';
import { addDaysIso, formatCount, formatInr, formatIstTimestamp, formatMinutes, formatPercent, todayInIst } from '@/components/reports/report-format';
import {
  buildOwnerReport,
  resolveReportRange,
  type ReportDateRange,
  type ReportBooking,
  type ReportCourt,
  type ReportExpense,
  type ReportRefund,
  type SpecialHour,
  type OperatingHour,
} from '@/components/reports/owner-report-data';
import { chunkArray, fetchAllRows } from '@/components/reports/query-utils';

export const metadata = { title: 'Reports' };
export const dynamic = 'force-dynamic';

const EXPORT_ROLES = ['owner', 'manager'];

function rangeHref(venueId: string, range: ReportDateRange): string {
  if (range.preset === 'custom') {
    return `/owner/venues/${venueId}/reports?range=custom&from=${range.from}&to=${range.to}`;
  }
  return `/owner/venues/${venueId}/reports?range=${range.preset}`;
}

export default async function VenueReportsPage({
  params,
  searchParams,
}: {
  params: Promise<{ venueId: string }>;
  searchParams: Promise<{ range?: string; from?: string; to?: string }>;
}) {
  const { venueId } = await params;
  const search = await searchParams;
  const { role } = await requireVenueAccess(venueId, `/owner/venues/${venueId}/reports`);
  const { range, error } = resolveReportRange(search, todayInIst());
  const canExport = EXPORT_ROLES.includes(role);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">Reports</h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
            Booking, collection and occupancy reports from this venue&apos;s own rows  -  Asia/Kolkata dates, no synthetic data.
          </p>
        </div>
        {canExport && (
          <ButtonLink
            href={`/api/owner/reports/export?venue_id=${venueId}&from=${range.from}&to=${range.to}`}
            variant="outline"
            className="h-11"
          >
            <Download />
            Export CSV
          </ButtonLink>
        )}
      </div>

      <DateRangeControls venueId={venueId} range={range} error={error} />

      <Suspense fallback={<ReportsSkeleton />}>
        <ReportsBody venueId={venueId} range={range} />
      </Suspense>
    </div>
  );
}

function ReportsSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-live="polite">
      <span className="sr-only">Loading venue reports</span>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <Skeleton key={index} className="h-24 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-72 rounded-2xl" />
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}

async function ReportsBody({ venueId, range }: { venueId: string; range: ReportDateRange }) {
  const supabase = await supabaseServerReadClient();
  const fromIso = `${range.from}T00:00:00+05:30`;
  const toExclusiveIso = `${addDaysIso(range.to, 1)}T00:00:00+05:30`;
  const specialFrom = addDaysIso(range.from, -1);

  type ReportBookingWithAttribution = ReportBooking & {
    traffic_channel?: string | null;
    utm_source?: string | null;
    utm_medium?: string | null;
    utm_campaign?: string | null;
    referrer_host?: string | null;
  };

  const [venueRes, courtsResult, hoursResult, specialResult, initialBookingsResult, expensesResult] = await Promise.all([
    supabase.from('venues').select('slug').eq('id', venueId).maybeSingle(),
    fetchAllRows<ReportCourt>((offset, limit) =>
      supabase
        .from('courts')
        .select('id, name, is_active')
        .eq('venue_id', venueId)
        .order('name')
        .range(offset, offset + limit - 1)
    ),
    fetchAllRows<OperatingHour>((offset, limit) =>
      supabase
        .from('operating_hours')
        .select('court_id, weekday, open_time, close_time, is_closed')
        .eq('venue_id', venueId)
        .range(offset, offset + limit - 1)
    ),
    fetchAllRows<SpecialHour>((offset, limit) =>
      supabase
        .from('special_hours')
        .select('court_id, date, open_time, close_time, is_closed')
        .eq('venue_id', venueId)
        .gte('date', specialFrom)
        .lte('date', range.to)
        .range(offset, offset + limit - 1)
    ),
    fetchAllRows<ReportBookingWithAttribution>((offset, limit) =>
      supabase
        .from('bookings')
        .select('id, public_code, court_id, sport_slug, starts_at, ends_at, status, payment_status, payment_method, booking_source, traffic_channel, utm_source, utm_medium, utm_campaign, referrer_host, total_amount_paise, amount_paise, created_at, cancelled_at')
        .eq('venue_id', venueId)
        .gte('starts_at', fromIso)
        .lt('starts_at', toExclusiveIso)
        .order('starts_at', { ascending: false })
        .range(offset, offset + limit - 1)
    ),
    fetchAllRows<ReportExpense>((offset, limit) =>
      supabase
        .from('expenses')
        .select('spent_on, category, amount_paise')
        .eq('venue_id', venueId)
        .gte('spent_on', range.from)
        .lte('spent_on', range.to)
        .range(offset, offset + limit - 1)
    ),
  ]);

  let bookingsResult = initialBookingsResult;
  if (
    bookingsResult.error &&
    /traffic_channel|utm_source|utm_medium|utm_campaign|referrer_host/i.test(
      bookingsResult.error.message || ''
    )
  ) {
    bookingsResult = await fetchAllRows<ReportBookingWithAttribution>((offset, limit) =>
      supabase
        .from('bookings')
        .select('id, public_code, court_id, sport_slug, starts_at, ends_at, status, payment_status, payment_method, booking_source, total_amount_paise, amount_paise, created_at, cancelled_at')
        .eq('venue_id', venueId)
        .gte('starts_at', fromIso)
        .lt('starts_at', toExclusiveIso)
        .order('starts_at', { ascending: false })
        .range(offset, offset + limit - 1)
    );
  }

  const venueSlug = (venueRes.data as { slug?: string | null } | null)?.slug || '';
  const rootDomain = (process.env.ROOT_DOMAIN || process.env.NEXT_PUBLIC_ROOT_DOMAIN || '').trim();
  const venueBaseUrl =
    venueSlug && rootDomain
      ? `https://${venueSlug}.${rootDomain}`
      : venueSlug
        ? venueSubdomainUrl(venueSlug)
        : resolveAppUrl();

  if (bookingsResult.error) {
    return (
      <ReportError
        title="Bookings could not be loaded"
        description="The report reads directly from the venue bookings table. Nothing is estimated or filled in. Check the connection and try again."
        action={
          <Link
            href={rangeHref(venueId, range)}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 text-xs font-bold text-foreground hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <RefreshCw className="size-4" /> Try again
          </Link>
        }
      />
    );
  }

  const warnings: string[] = [];
  if (expensesResult.error) warnings.push('Expense rows could not be read, so the operating estimate excludes expenses.');
  if (courtsResult.error || hoursResult.error || specialResult.error) {
    warnings.push('Operating hours or resources could not be read, so occupancy is incomplete.');
  }

  const bookings = bookingsResult.rows;
  const sourceSummary = aggregateBookingChannels(bookings);
  const bookingIds = bookings.map((booking) => booking.id);
  type PaymentRow = { id: string; booking_id: string; amount_paise: number | string | null; status: string };
  const paymentRows: PaymentRow[] = [];
  let refundReadError = false;

  if (bookingIds.length > 0) {
    for (const chunk of chunkArray(bookingIds, 150)) {
      const paymentsResult = await fetchAllRows<PaymentRow>((offset, limit) =>
        supabase
          .from('payments')
          .select('id, booking_id, amount_paise, status')
          .in('booking_id', chunk)
          .range(offset, offset + limit - 1)
      );
      if (paymentsResult.error) {
        refundReadError = true;
        break;
      }
      paymentRows.push(...paymentsResult.rows);
    }
  }

  const paymentToBooking = new Map(paymentRows.map((payment) => [payment.id, payment.booking_id]));
  const refunds: ReportRefund[] = [];

  if (!refundReadError && paymentRows.length > 0) {
    for (const chunk of chunkArray(paymentRows.map((payment) => payment.id), 150)) {
      const refundsResult = await fetchAllRows<{ payment_id: string; amount_paise: number | string | null; status: string }>(
        (offset, limit) =>
          supabase
            .from('refunds')
            .select('payment_id, amount_paise, status')
            .in('payment_id', chunk)
            .range(offset, offset + limit - 1)
      );
      if (refundsResult.error) {
        refundReadError = true;
        break;
      }
      for (const refund of refundsResult.rows) {
        const bookingId = paymentToBooking.get(refund.payment_id);
        if (!bookingId) continue;
        refunds.push({ booking_id: bookingId, amount_paise: refund.amount_paise, status: refund.status });
      }
    }
  }

  if (refundReadError) warnings.push('Refund records could not be read, so the refund KPI may be incomplete.');

  const collectedByBooking = new Map<string, number>();
  for (const payment of paymentRows) {
    if (payment.status !== 'captured') continue;
    const amount = Number(payment.amount_paise) || 0;
    if (amount <= 0) continue;
    collectedByBooking.set(payment.booking_id, (collectedByBooking.get(payment.booking_id) ?? 0) + amount);
  }

  let offlineCollectionsError = false;
  if (bookingIds.length > 0) {
    const ledgerResult = await supabase.rpc('list_venue_ledger', {
      p_venue_id: venueId,
      p_from: range.from,
      p_to: range.to,
      p_entry_type: 'collection',
      p_method: null,
      p_limit: 1000,
    });
    if (ledgerResult.error) {
      offlineCollectionsError = true;
    } else {
      const entries = (ledgerResult.data as Array<{ booking_id?: string | null; amount_paise?: number | string | null }> | null) ?? [];
      for (const entry of entries) {
        if (!entry.booking_id) continue;
        const amount = Number(entry.amount_paise) || 0;
        if (amount <= 0) continue;
        collectedByBooking.set(entry.booking_id, (collectedByBooking.get(entry.booking_id) ?? 0) + amount);
      }
    }
  }
  if (offlineCollectionsError) {
    warnings.push('Offline collections could not be read, so collected totals may fall back to the booking paid flag.');
  }

  const bookingsForReport = bookings.map((booking) => {
    const collected = collectedByBooking.get(booking.id);
    return collected && collected > 0 ? { ...booking, paid_paise: collected } : booking;
  });

  if (warnings.length === 0 && !courtsResult.error && !hoursResult.error && !specialResult.error && courtsResult.rows.length === 0) {
    warnings.push('No active resources are configured for this venue, so occupancy is not available.');
  }

  const report = buildOwnerReport({
    bookings: bookingsForReport,
    courts: courtsResult.error ? [] : courtsResult.rows,
    hours: hoursResult.error ? [] : hoursResult.rows,
    specialHours: specialResult.error ? [] : specialResult.rows,
    refunds,
    expenses: expensesResult.error ? [] : expensesResult.rows,
    from: range.from,
    to: range.to,
  });

  const courtNames = Object.fromEntries(
    (courtsResult.error ? [] : courtsResult.rows).map((court) => [court.id, court.name])
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-semibold text-muted-foreground">
          {formatCount(report.bookingCount)} live booking{report.bookingCount === 1 ? '' : 's'} · {formatCount(report.allBookings.length)} row
          {report.allBookings.length === 1 ? '' : 's'} in range · Asia/Kolkata
        </p>
        <p className="text-[10px] text-muted-foreground">Data read at {formatIstTimestamp()}</p>
      </div>

      {warnings.map((warning) => (
        <ReportWarning key={warning}>{warning}</ReportWarning>
      ))}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ReportKpi
          label="Gross booking value"
          value={formatInr(report.grossPaise)}
          hint={`${formatCount(report.bookingCount)} live booking${report.bookingCount === 1 ? '' : 's'}`}
          definition="Sum of total_amount_paise for confirmed, checked-in and completed bookings starting in the selected period. Excludes cancelled, no-show, expired and held/pending rows."
        />
        <ReportKpi
          label="Collected"
          value={formatInr(report.collectedPaise)}
          hint="Captured payments plus offline collections"
          definition="Captured online payments plus offline collections recorded for live bookings starting in the selected period. Falls back to the booking paid flag when no payment or collection rows exist."
        />
        <ReportKpi
          label="Outstanding"
          value={formatInr(report.outstandingPaise)}
          hint="Live bookings not paid or refunded"
          definition="Live booking total minus captured payments and offline collections, floored at zero. Refunded bookings are excluded. Pay-at-venue bookings remain outstanding until a collection is recorded."
        />
        <ReportKpi
          label="Cancellations"
          value={formatCount(report.cancelledCount)}
          hint={`${formatCount(report.noShowCount)} no-show · ${formatCount(report.pendingCount)} held/pending`}
          definition="Bookings starting in the selected period with status cancelled_by_customer or cancelled_by_venue. No-shows and held/pending rows are counted separately."
        />
        <ReportKpi
          label="Refunds"
          value={formatInr(report.refundsPaise)}
          hint={`${formatCount(report.refundsCount)} completed refund record${report.refundsCount === 1 ? '' : 's'}`}
          definition="Completed refunds linked to payments of bookings starting in the selected period. Initiated and failed refunds are shown separately and excluded from this KPI."
        />
        <ReportKpi
          label="Expenses"
          value={formatInr(report.expensesPaise)}
          hint="Recorded spent_on dates in range"
          definition="Sum of expense amounts whose spent_on date falls inside the selected period. Cash/expense tracking, not a bank settlement."
        />
        <ReportKpi
          label="Est. net operating"
          value={formatInr(report.netOperatingPaise)}
          hint="Collected − refunds − expenses"
          definition="Operating estimate only: collected booking value minus completed refunds minus recorded expenses. It is not profit and excludes outstanding balances, gateway fees, taxes and unpaid bills."
          tone={report.netOperatingPaise >= 0 ? 'positive' : 'negative'}
        />
        <ReportKpi
          label="Occupancy"
          value={formatPercent(report.occupancy.percent, 1)}
          hint={`${formatMinutes(report.occupancy.bookedMinutes)} booked of ${formatMinutes(report.occupancy.openMinutes)} open`}
          definition="Minutes of live bookings that overlap configured operating hours divided by configured open minutes across active resources. Special hours are applied; venue closures are not subtracted."
        />
      </div>

      {report.allBookings.length === 0 ? (
        <EmptyState
          title="No bookings in this period"
          description="This report reads directly from this venue's bookings. Change the date range or make a booking to populate the charts. Expenses and refunds, if any, are still shown below."
        />
      ) : (
        <>
          <BookingSourcesCard
            venueBaseUrl={venueBaseUrl}
            totalBookings={sourceSummary.totalBookings}
            totalRevenuePaise={sourceSummary.totalRevenuePaise}
            rows={sourceSummary.rows}
          />

          <ReportCard
            title="Bookings & revenue trend"
            description="Bars show live bookings and gross booked value in IST. The exact bucket table sits beneath the chart; the bucket size adapts to the range."
          >
            <TrendChart trend={report.trend} />
          </ReportCard>

          <div className="grid gap-4 xl:grid-cols-2">
            <ReportCard
              title="Resource utilisation"
              description="Only active resources with configured operating hours contribute to occupancy. Closed days and special hours are respected."
            >
              <UtilisationTable occupancy={report.occupancy} />
            </ReportCard>

            <ReportCard
              title="Peak-hour heatmap"
              description="Live bookings by IST weekday and four-hour block. Every cell contains its exact count; shading is a visual aid only."
            >
              <PeakHoursHeatmap peak={report.peak} />
            </ReportCard>
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <ReportCard
              title="Payment mix"
              description="Live bookings grouped by the recorded payment method. Amounts are gross booked value, not settled cash."
            >
              <MixTable rows={report.paymentMix} label="Payment method" />
            </ReportCard>
            <ReportCard
              title="Booking source mix"
              description="Live bookings grouped by the stored booking_source value. Sources are not inferred."
            >
              <MixTable rows={report.sourceMix} label="Booking source" />
            </ReportCard>
          </div>

          <ReportCard
            title="Booking detail"
            description="Exact rows for the selected period, including cancelled and pending rows. Rows marked “In revenue = No” are excluded from gross booking value."
          >
            <BookingDetailTable rows={report.bookingRows} courtNames={courtNames} />
          </ReportCard>

          <div className="grid gap-4 xl:grid-cols-2">
            <ReportCard title="State breakdown" description="Every booking state present in the period, with the values it contributes before filtering.">
              <StatusBreakdownTable rows={report.statusBreakdown} />
            </ReportCard>
            <ReportCard title="Refund records" description="Refund statuses linked to payments for bookings in this period. Only completed refunds enter the refund KPI.">
              <RefundBreakdownTable report={report} />
            </ReportCard>
          </div>
        </>
      )}

      <ReportCard title="Recorded expenses" description="Expense rows are filtered by their spent_on date, not by booking date.">
        <ExpenseBreakdownTable rows={report.expenseBreakdown} />
      </ReportCard>

      <Definitions
        items={[
          { term: 'Live booking', definition: 'Status confirmed, checked_in or completed. Held, pending_payment, expired, no_show and cancelled rows are excluded from revenue and utilisation.' },
          { term: 'Gross booking value', definition: 'Total_amount_paise of live bookings starting inside the selected period. This is booked value, not cash received.' },
          { term: 'Collected', definition: 'Captured online payments plus offline collections linked to live bookings starting inside the selected period. When a booking has no payment or collection rows, the paid flag is used as a fallback.' },
          { term: 'Outstanding', definition: 'Live booking total minus captured payments and offline collections, floored at zero. Refunded bookings are excluded. Pay-at-venue bookings stay here until a collection is recorded.' },
          { term: 'Refunds', definition: 'Completed refunds attached to payments for bookings starting in the period, regardless of the refund date.' },
          { term: 'Est. net operating', definition: 'Collected − completed refunds − recorded expenses. Never profit; excludes outstanding balances, provider fees and taxes.' },
          { term: 'Occupancy', definition: 'Overlap between live bookings and configured open hours ÷ all configured open minutes for active resources. Special hours apply; venue closures and maintenance blocks are not deducted.' },
          { term: 'Timezone & data', definition: 'All date boundaries and displays use Asia/Kolkata (UTC+05:30). Queries are tenant-scoped by venue_id and read-only.' },
        ]}
        title="Definitions and data notes"
      />

      <div className="rounded-2xl border border-border bg-card p-4 text-[11px] leading-relaxed text-muted-foreground sm:p-5">
        <p className="font-display text-sm font-bold text-foreground">Known limits</p>
        <ul className="mt-2 list-disc space-y-1 pl-4">
          <li>Collected combines captured payments and offline collections. Partner allocations and gateway settlements are not included; online checkout stays disabled until provider credentials exist.</li>
          <li>Refunds are read through payments for bookings in the period. Refunds attached to older bookings are excluded from the period KPI.</li>
          <li>Occupancy depends on operating hours and special hours. Venue closures and maintenance blocks are not subtracted from open capacity.</li>
          <li>CSV export is readable by authenticated venue members; this page shows the link only to owner and manager roles.</li>
          <li>Reports never include customer phone numbers or email addresses. The existing CSV route keeps its own membership check.</li>
        </ul>
      </div>
    </div>
  );
}

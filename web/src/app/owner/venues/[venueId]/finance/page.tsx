import Link from 'next/link';
import { Download } from 'lucide-react';
import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CashCard, CashKpi, CashNotice, MoneyRow } from '@/components/owner/cash/cash-ui';
import { formatDayMonthYear, isValidIsoDate, todayInIst } from '@/lib/cash/date';
import { formatPaiseToRupees } from '@/lib/booking/pricing';

export const metadata = { title: 'Financial overview', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

interface PeriodSummary {
  booking_value_paise: number;
  collected_paise: number;
  from: string;
  to: string;
}

interface FinancialOverview {
  venue_id: string;
  from: string;
  to: string;
  timezone: string;
  gst_enabled: boolean;
  gst_rate_bps: number;
  booking_value_paise: number;
  booking_count: number;
  cancelled_count: number;
  cancelled_value_paise: number;
  discounts_paise: number;
  promotion_discounts_paise: number;
  recorded_tax_paise: number;
  estimated_tax_paise: number;
  outstanding_paise: number;
  cash_collections_paise: number;
  upi_counter_paise: number;
  card_collections_paise: number;
  other_collections_paise: number;
  offline_collections_paise: number;
  online_captured_paise: number;
  collected_total_paise: number;
  provider_fee_paise: number;
  provider_fee_gst_paise: number;
  refunds_paise: number;
  expenses_paise: number;
  cash_expenses_paise: number;
  handovers_approved_paise: number;
  net_settlement_estimate_paise: number;
  net_cash_paise: number;
  net_operating_paise: number;
  periods: Record<string, PeriodSummary>;
}

const PERIOD_LABELS: { key: string; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: 'week', label: 'This week' },
  { key: 'month', label: 'This month' },
];

function inr(value: number): string {
  return formatPaiseToRupees(Number(value) || 0);
}

function friendlyRpcError(message: string | null | undefined): string {
  const text = (message || '').toLowerCase();
  if (text.includes('could not find the function') || text.includes('schema cache')) {
    return 'The finance database migration is not applied to this environment.';
  }
  if (text.includes('permission_denied')) {
    return 'Your role needs View finance to see this report. Ask the venue owner to grant it.';
  }
  if (text.includes('not_authorized')) return 'You are not authorized for this venue.';
  return 'The financial overview could not be loaded. Refresh and retry.';
}

export default async function VenueFinancePage({
  params,
  searchParams,
}: {
  params: Promise<{ venueId: string }>;
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { venueId } = await params;
  const search = await searchParams;
  await requireVenueAccess(venueId, `/owner/venues/${venueId}/finance`);

  const today = todayInIst();
  const defaultFrom = `${today.slice(0, 7)}-01`;
  const from = typeof search.from === 'string' && isValidIsoDate(search.from) ? search.from : defaultFrom;
  const to = typeof search.to === 'string' && isValidIsoDate(search.to) ? search.to : today;

  const supabase = await supabaseServerReadClient();
  const permissionRes = await supabase.rpc('has_venue_permission', {
    p_venue_id: venueId,
    p_permission: 'view_finance',
  });

  const permissionError = permissionRes.error?.message || null;
  const canViewFinance = permissionRes.data === true;

  let overview: FinancialOverview | null = null;
  let overviewError: string | null = null;
  if (!permissionError && canViewFinance) {
    const result = await supabase.rpc('venue_financial_overview', {
      p_venue_id: venueId,
      p_from: from,
      p_to: to,
    });
    if (result.error) overviewError = result.error.message;
    else overview = result.data as unknown as FinancialOverview;
  }

  const exportBase = `/api/owner/reports/export?venue_id=${venueId}&from=${from}&to=${to}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">Financial overview</h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
            Booking value, money actually collected and the net settlement estimate for {formatDayMonthYear(from)} to{' '}
            {formatDayMonthYear(to)} (Asia/Kolkata). Every value comes from stored rows, not estimates except where labelled.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={`/owner/venues/${venueId}/finance/ledger`} variant="outline" className="h-11">
            Open ledger
          </ButtonLink>
          <ButtonLink href={`${exportBase}&type=unified_ledger`} variant="outline" className="h-11">
            <Download /> Export
          </ButtonLink>
        </div>
      </div>

      <form method="get" className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
        <div>
          <Label htmlFor="finance-from">From</Label>
          <Input id="finance-from" name="from" type="date" defaultValue={from} max={today} className="mt-1 w-full sm:w-44" />
        </div>
        <div>
          <Label htmlFor="finance-to">To</Label>
          <Input id="finance-to" name="to" type="date" defaultValue={to} max={today} className="mt-1 w-full sm:w-44" />
        </div>
        <Button type="submit" variant="outline" className="h-11">
          Apply range
        </Button>
        <div className="ml-auto flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
          <Link href={`${exportBase}&type=gst_tax_summary`} className="font-semibold text-primary underline-offset-4 hover:underline">
            GST summary CSV
          </Link>
          <span>·</span>
          <span>Amounts in INR</span>
        </div>
      </form>

      {permissionError ? (
        <CashNotice tone="error" title="Finance permission check could not run">
          {friendlyRpcError(permissionError)}
        </CashNotice>
      ) : !canViewFinance ? (
        <CashNotice tone="warning" title="Finance permission required">
          Your role needs <strong>View finance</strong> to open the financial overview. Ask the venue owner to grant it.
        </CashNotice>
      ) : overviewError ? (
        <CashNotice tone="error" title="Financial overview could not be loaded">
          {friendlyRpcError(overviewError)}
        </CashNotice>
      ) : !overview ? (
        <CashNotice tone="error" title="No financial data was returned">
          The database returned an empty overview. Refresh and retry.
        </CashNotice>
      ) : (
        <>
          <section aria-labelledby="periods-heading" className="space-y-3">
            <div>
              <h3 id="periods-heading" className="font-display text-sm font-bold text-foreground">Right now</h3>
              <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                Booking value and collected totals for the current day, week and month. These are fixed windows and do not
                depend on the date range above.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {PERIOD_LABELS.map(({ key, label }) => {
                const period = overview.periods?.[key];
                return (
                  <div key={key} className="rounded-lg border border-border bg-card p-4 sm:p-5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
                    <p className="mt-2 font-display text-xl font-semibold tabular-nums text-foreground">
                      {inr(period?.booking_value_paise ?? 0)}
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground">booking value</p>
                    <p className="mt-3 text-xs font-semibold tabular-nums text-primary">
                      {inr(period?.collected_paise ?? 0)} collected
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          <section aria-labelledby="booking-value-heading" className="space-y-3">
            <div>
              <h3 id="booking-value-heading" className="font-display text-lg font-bold tracking-tight text-foreground">
                Booking value
              </h3>
              <p className="mt-1 max-w-3xl text-xs leading-relaxed text-muted-foreground">
                What was sold in the period, before money movement. Tax is shown as recorded on bookings and as estimated
                from your GST rate when no tax was recorded.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <CashKpi
                label="Booking value"
                value={inr(overview.booking_value_paise)}
                hint={`${overview.booking_count} live booking${overview.booking_count === 1 ? '' : 's'}`}
              />
              <CashKpi
                label="Cancelled"
                value={String(overview.cancelled_count)}
                hint={`${inr(overview.cancelled_value_paise)} cancelled value`}
                tone={overview.cancelled_count > 0 ? 'warn' : 'default'}
              />
              <CashKpi
                label="Tax recorded"
                value={inr(overview.recorded_tax_paise)}
                hint="Tax captured on booking rows"
              />
              <CashKpi
                label="Tax estimated"
                value={inr(overview.estimated_tax_paise)}
                hint={overview.gst_enabled ? `GST at ${(overview.gst_rate_bps / 100).toFixed(2)}%` : 'GST not enabled'}
                tone={overview.estimated_tax_paise > 0 ? 'warn' : 'default'}
              />
            </div>
            <CashCard title="Discounts and receivables" description="Discounts reduce booking value. Outstanding is money still owed by customers.">
              <div className="grid gap-x-6 sm:grid-cols-2">
                <div>
                  <MoneyRow label="Discounts" value={inr(overview.discounts_paise)} />
                  <MoneyRow label="Promotion discounts" value={inr(overview.promotion_discounts_paise)} />
                </div>
                <div>
                  <MoneyRow
                    label="Outstanding receivables"
                    value={inr(overview.outstanding_paise)}
                    hint="Booking balances still to collect"
                    emphasis
                  />
                </div>
              </div>
            </CashCard>
          </section>

          <section aria-labelledby="collected-heading" className="space-y-3">
            <div>
              <h3 id="collected-heading" className="font-display text-lg font-bold tracking-tight text-foreground">
                Money actually collected
              </h3>
              <p className="mt-1 max-w-3xl text-xs leading-relaxed text-muted-foreground">
                Offline collections recorded by staff plus online captures from the payment provider. A capture is a
                payment record, not a bank settlement.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <CashKpi
                label="Total collected"
                value={inr(overview.collected_total_paise)}
                hint="Offline plus online captured"
                tone="positive"
              />
              <CashKpi label="Cash" value={inr(overview.cash_collections_paise)} hint="Counter cash payments" />
              <CashKpi label="UPI at counter" value={inr(overview.upi_counter_paise)} hint="Manual UPI collected by staff" />
              <CashKpi
                label="Online captured"
                value={inr(overview.online_captured_paise)}
                hint="Provider payment records"
              />
            </div>
            <CashCard title="Collections by method" description="Every row is a stored collection for this venue and range.">
              <div className="grid gap-x-6 sm:grid-cols-2">
                <div>
                  <MoneyRow label="Cash" value={inr(overview.cash_collections_paise)} />
                  <MoneyRow label="UPI at counter" value={inr(overview.upi_counter_paise)} />
                  <MoneyRow label="Card" value={inr(overview.card_collections_paise)} />
                  <MoneyRow label="Other" value={inr(overview.other_collections_paise)} />
                  <MoneyRow label="Offline total" value={inr(overview.offline_collections_paise)} emphasis />
                </div>
                <div>
                  <MoneyRow label="Online captured" value={inr(overview.online_captured_paise)} />
                  <MoneyRow label="Total collected" value={inr(overview.collected_total_paise)} emphasis />
                </div>
              </div>
            </CashCard>
          </section>

          <section aria-labelledby="settlement-heading" className="space-y-3">
            <div>
              <h3 id="settlement-heading" className="font-display text-lg font-bold tracking-tight text-foreground">
                Net settlement
              </h3>
              <p className="mt-1 max-w-3xl text-xs leading-relaxed text-muted-foreground">
                Provider fees and refunds are deducted from online captures. Cash net subtracts cash expenses and approved
                handovers. Values are estimates from stored rows, not bank statements.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <CashKpi
                label="Net settlement estimate"
                value={inr(overview.net_settlement_estimate_paise)}
                hint="Online minus fees, fee GST and refunds"
                tone={overview.net_settlement_estimate_paise < 0 ? 'negative' : 'default'}
              />
              <CashKpi
                label="Net cash"
                value={inr(overview.net_cash_paise)}
                hint="Cash and counter money minus cash expenses and approved handovers"
                tone={overview.net_cash_paise < 0 ? 'negative' : 'default'}
              />
              <CashKpi
                label="Net operating"
                value={inr(overview.net_operating_paise)}
                hint="Collected minus refunds and expenses"
                tone={overview.net_operating_paise < 0 ? 'negative' : 'positive'}
              />
              <CashKpi
                label="Refunds"
                value={inr(overview.refunds_paise)}
                hint="Initiated and completed refund rows"
                tone={overview.refunds_paise > 0 ? 'warn' : 'default'}
              />
            </div>
            <CashCard title="Settlement breakdown" description="Provider settlement data is not imported; this is a calculated estimate from recorded rows.">
              <div className="grid gap-x-6 sm:grid-cols-2">
                <div>
                  <MoneyRow label="Online captured" value={inr(overview.online_captured_paise)} />
                  <MoneyRow label="Provider fees" value={inr(overview.provider_fee_paise)} />
                  <MoneyRow label="Fee GST" value={inr(overview.provider_fee_gst_paise)} />
                  <MoneyRow label="Refunds" value={inr(overview.refunds_paise)} />
                  <MoneyRow label="Net settlement estimate" value={inr(overview.net_settlement_estimate_paise)} emphasis />
                </div>
                <div>
                  <MoneyRow label="Expenses" value={inr(overview.expenses_paise)} />
                  <MoneyRow label="Cash expenses" value={inr(overview.cash_expenses_paise)} />
                  <MoneyRow label="Approved cash handovers" value={inr(overview.handovers_approved_paise)} />
                  <MoneyRow label="Net cash" value={inr(overview.net_cash_paise)} emphasis />
                  <MoneyRow label="Net operating" value={inr(overview.net_operating_paise)} emphasis />
                </div>
              </div>
            </CashCard>
          </section>

          <p className="text-[10px] leading-relaxed text-muted-foreground">
            Range {formatDayMonthYear(overview.from)} to {formatDayMonthYear(overview.to)} · Venue timezone {overview.timezone}{' '}
            · {overview.gst_enabled ? `GST enabled at ${(overview.gst_rate_bps / 100).toFixed(2)}%` : 'GST not enabled'}
          </p>
        </>
      )}
    </div>
  );
}

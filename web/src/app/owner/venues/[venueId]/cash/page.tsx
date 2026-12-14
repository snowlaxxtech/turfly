import Link from 'next/link';
import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { Badge } from '@/components/ui/badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CashCard, CashKpi, CashNotice, ClosingStatusBadge, MoneyRow } from '@/components/owner/cash/cash-ui';
import { CashHandoverPanel } from '@/components/owner/cash/CashHandoverPanel';
import { CopyReference } from '@/components/owner/cash/CopyReference';
import { DayClosingPanel } from '@/components/owner/cash/DayClosingPanel';
import {
  formatDayMonthYear,
  isValidIsoDate,
  priorIsoDates,
  todayInIst,
} from '@/lib/cash/date';
import { formatInr } from '@/lib/cash/money';
import { calculateVariance, describeVariance } from '@/lib/cash/variance';
import type {
  CashHandoverRow,
  DailyClosingSnapshot,
  StaffApprover,
  VenueOperationsSummary,
} from '@/lib/cash/types';

export const metadata = { title: 'Cash & daily closing', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

function missingDatabaseFunction(message: string | null | undefined): boolean {
  const text = (message || '').toLowerCase();
  return (
    text.includes('could not find the function') ||
    text.includes('schema cache') ||
    (text.includes('does not exist') && text.includes('function'))
  );
}

function friendlyRpcError(message: string | null | undefined, fallback: string): string {
  if (missingDatabaseFunction(message)) {
    return 'The owner operations database migration is not applied to this environment.';
  }
  const text = (message || '').toLowerCase();
  if (text.includes('permission_denied')) {
    return 'Your role does not include the finance permission required for this data.';
  }
  if (text.includes('not_authorized')) return 'You are not authorized for this venue.';
  if (text.includes('future_date')) return 'A future business date cannot be closed.';
  return fallback;
}

type PriorClosing = {
  date: string;
  closing: DailyClosingSnapshot | null;
  error: string | null;
};

interface DrawerEntry {
  entry_id: string;
  occurred_at: string;
  entry_type: string;
  method: string | null;
  amount_paise: number | string | null;
  booking_code: string | null;
  customer_name: string | null;
  reference: string | null;
  note: string | null;
}

export default async function VenueCashPage({
  params,
  searchParams,
}: {
  params: Promise<{ venueId: string }>;
  searchParams: Promise<{
    date?: string;
    closed?: string;
    approved?: string;
    handover?: string;
    requester?: string;
    handover_decision?: string;
  }>;
}) {
  const { venueId } = await params;
  const search = await searchParams;
  const { user, role } = await requireVenueAccess(venueId, `/owner/venues/${venueId}/cash`);

  const supabase = await supabaseServerReadClient();
  const today = todayInIst();
  const requestedDate = typeof search.date === 'string' && isValidIsoDate(search.date) ? search.date : today;
  const selectedDate = requestedDate > today ? today : requestedDate;

  const [viewFinanceRes, markCollectedRes, staffRes] = await Promise.all([
    supabase.rpc('has_venue_permission', { p_venue_id: venueId, p_permission: 'view_finance' }),
    supabase.rpc('has_venue_permission', { p_venue_id: venueId, p_permission: 'mark_collected' }),
    supabase.rpc('list_staff_permissions', { p_venue_id: venueId }),
  ]);

  const permissionError = viewFinanceRes.error?.message || markCollectedRes.error?.message || null;
  const canViewFinance = viewFinanceRes.data === true;
  const canRequestHandover = canViewFinance || markCollectedRes.data === true;
  const canApprove = canViewFinance && (role === 'owner' || role === 'manager');

  let summary: VenueOperationsSummary | null = null;
  let summaryError: string | null = null;
  if (!permissionError && canViewFinance) {
    const result = await supabase.rpc('venue_operations_summary', {
      p_venue_id: venueId,
      p_date: selectedDate,
    });
    if (result.error) summaryError = result.error.message;
    else summary = result.data as unknown as VenueOperationsSummary;
  }

  let handovers: CashHandoverRow[] = [];
  let handoversError: string | null = null;
  let drawerEntries: DrawerEntry[] = [];
  let drawerError: string | null = null;
  if (!permissionError && canViewFinance) {
    const [handoverRes, drawerRes] = await Promise.all([
      supabase.rpc('list_cash_handovers', { p_venue_id: venueId, p_limit: 50 }),
      supabase.rpc('list_venue_ledger', {
        p_venue_id: venueId,
        p_from: selectedDate,
        p_to: selectedDate,
        p_entry_type: null,
        p_method: 'cash',
        p_limit: 500,
      }),
    ]);
    if (handoverRes.error) handoversError = handoverRes.error.message;
    else handovers = (handoverRes.data as CashHandoverRow[] | null) ?? [];

    if (drawerRes.error) drawerError = drawerRes.error.message;
    else {
      drawerEntries = ((drawerRes.data as DrawerEntry[] | null) ?? []).filter(
        (entry) => entry.entry_type === 'collection' || entry.entry_type === 'expense'
      );
    }
  }

  const cashIn = drawerEntries
    .filter((entry) => entry.entry_type === 'collection')
    .reduce((sum, entry) => sum + Math.abs(Number(entry.amount_paise) || 0), 0);
  const cashOut = drawerEntries
    .filter((entry) => entry.entry_type === 'expense')
    .reduce((sum, entry) => sum + Math.abs(Number(entry.amount_paise) || 0), 0);
  const drawerBalance = cashIn - cashOut;

  const membersRaw = (staffRes.data as { members?: unknown } | null)?.members;
  const approvers: StaffApprover[] = Array.isArray(membersRaw)
    ? (membersRaw as Array<{ user_id?: unknown; role?: unknown; full_name?: unknown }>)
        .filter(
          (member) =>
            typeof member.user_id === 'string' &&
            member.user_id !== user.id &&
            (member.role === 'owner' || member.role === 'manager')
        )
        .map((member) => ({
          user_id: member.user_id as string,
          role: member.role as string,
          full_name: typeof member.full_name === 'string' && member.full_name.trim() ? member.full_name : null,
        }))
        .sort((a, b) => {
          if (a.role !== b.role) return a.role === 'owner' ? -1 : 1;
          return (a.full_name || '').localeCompare(b.full_name || '');
        })
    : [];
  const approverListError = staffRes.error
    ? missingDatabaseFunction(staffRes.error.message)
      ? 'The owner operations database migration is not applied to this environment.'
      : 'The owner/manager list could not be loaded. You can still decide a handover by reference.'
    : null;

  let priorClosings: PriorClosing[] = [];
  let priorErrorCount = 0;
  if (summary) {
    const dates = priorIsoDates(selectedDate, 7);
    priorClosings = await Promise.all(
      dates.map(async (date): Promise<PriorClosing> => {
        const result = await supabase.rpc('venue_operations_summary', {
          p_venue_id: venueId,
          p_date: date,
        });
        if (result.error) {
          return { date, closing: null, error: result.error.message };
        }
        const day = result.data as unknown as VenueOperationsSummary | null;
        return { date, closing: day?.closing ?? null, error: null };
      })
    );
    priorErrorCount = priorClosings.filter((item) => item.error).length;
  }

  const handoverReference =
    typeof search.handover === 'string' && /^[0-9a-f-]{36}$/i.test(search.handover) ? search.handover : null;
  const handoverRequested = search.handover === 'requested' || Boolean(handoverReference);
  const ownLastReference =
    handoverReference && search.requester === user.id ? handoverReference : null;
  const handoverDecision =
    search.handover_decision === 'approved'
      ? 'approved'
      : search.handover_decision === 'rejected'
        ? 'rejected'
        : null;

  const totals = summary?.totals;
  const closing = summary?.closing ?? null;
  const expectedCashPaise = totals?.expected_cash_paise ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">Cash &amp; daily closing</h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
            Reconcile the drawer for {formatDayMonthYear(selectedDate)}. Expected cash comes from real cash collections
            minus cash-paid expenses. Provider settlements are never invented.
          </p>
        </div>
        <ButtonLink href={`/owner/venues/${venueId}/payments`} variant="outline" className="h-11">
          Payments &amp; collections
        </ButtonLink>
      </div>

      {search.closed === '1' && (
        <CashNotice tone="success" title="Day closing submitted">
          The counted cash is saved as a submitted snapshot. An owner or manager must approve it next; approval is
          immutable.
        </CashNotice>
      )}
      {search.approved === '1' && (
        <CashNotice tone="success" title="Day closing approved and locked">
          The closing snapshot is now immutable. Later collections remain visible in current totals but do not rewrite
          the approved day.
        </CashNotice>
      )}
      {handoverRequested && (
        <CashNotice
          tone="success"
          title="Cash handover requested"
          action={handoverReference ? <CopyReference value={handoverReference} /> : undefined}
        >
          {handoverReference ? (
            <>
              Reference <code className="font-mono text-[10px] font-bold text-foreground">{handoverReference}</code>.
              Share it with a different owner or manager to approve or reject. The requester cannot decide it.
            </>
          ) : (
            'The request was recorded. Share the handover reference shown to the requester with a different owner or manager.'
          )}
        </CashNotice>
      )}
      {handoverDecision && (
        <CashNotice
          tone={handoverDecision === 'approved' ? 'success' : 'info'}
          title={handoverDecision === 'approved' ? 'Cash handover approved' : 'Cash handover rejected'}
        >
          {handoverDecision === 'approved'
            ? 'The decision is recorded. This is an internal custody decision, not a bank transfer or provider settlement.'
            : 'The rejection is recorded with the supplied reason. No funds were moved by this page.'}
        </CashNotice>
      )}

      {permissionError ? (
        <CashNotice tone="error" title="Finance permission check could not run">
          {friendlyRpcError(
            permissionError,
            'The server could not verify your venue permissions. Refresh and retry.'
          )}
        </CashNotice>
      ) : !canViewFinance ? (
        <CashNotice tone="error" title="Finance permission required">
          The daily closing dashboard requires <strong>View finance</strong>. Ask the venue owner to grant it. You can
          still use <Link href={`/owner/venues/${venueId}/payments`} className="font-bold underline underline-offset-2">Payments &amp; collections</Link> if
          your role can view bookings.
        </CashNotice>
      ) : summaryError ? (
        <CashNotice tone="error" title="Daily closing totals could not be loaded">
          {friendlyRpcError(summaryError, 'The venue operations summary failed. Refresh and retry.')}
        </CashNotice>
      ) : !summary || !totals ? (
        <CashNotice tone="error" title="No daily closing data was returned">
          The database returned an empty summary. Refresh and retry.
        </CashNotice>
      ) : (
        <>
          <form method="get" className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
            <div>
              <Label htmlFor="business-date">Business date (Asia/Kolkata)</Label>
              <Input
                id="business-date"
                name="date"
                type="date"
                defaultValue={selectedDate}
                max={today}
                className="mt-1 w-full sm:w-48"
              />
            </div>
            <Button type="submit" variant="outline" className="h-11">
              View day
            </Button>
            <p className="ml-auto text-[10px] text-muted-foreground">
              Today is {formatDayMonthYear(today)} · Venue timezone {totals.timezone}
            </p>
          </form>

          {/* 4-Bucket Anti-Leakage Revenue & Cash Ledger */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <CashKpi
              label="1. Online Advance (UPI)"
              value={formatInr(Number((totals as any).online_paise ?? (totals as any).online_collected_paise ?? 0))}
              hint="Direct UPI / card settled to your bank"
            />
            <CashKpi
              label="2. Balance Cash Expected"
              value={formatInr(Number(totals.expected_cash_paise) || 0)}
              hint="Pay-at-venue & advance balance due"
            />
            <CashKpi
              label="3. Cash Marked by Staff"
              value={formatInr(cashIn)}
              tone={cashIn === (Number(totals.expected_cash_paise) || 0) ? 'positive' : 'warn'}
              hint={
                cashIn === (Number(totals.expected_cash_paise) || 0)
                  ? 'Matches expected venue cash'
                  : `Variance: ${formatInr(cashIn - (Number(totals.expected_cash_paise) || 0))}`
              }
            />
            <CashKpi
              label="4. Cancellations / No-Shows"
              value={String(Number((totals as any).cancelled_count ?? 0) + Number((totals as any).no_show_count ?? 0))}
              hint="Tracked for audit & refund review"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <CashKpi
              label="Expected cash in drawer"
              value={formatInr(totals.expected_cash_paise, 2)}
              hint="Cash collections minus cash-paid expenses"
              tone={totals.expected_cash_paise < 0 ? 'negative' : 'default'}
              definition="Derived by _daily_totals. Approved handovers are shown separately and are not netted."
            />
            <CashKpi
              label="Cash collected"
              value={formatInr(totals.cash_collections_paise, 2)}
              hint="Offline method = cash"
              tone="positive"
            />
            <CashKpi
              label="Offline collected (all methods)"
              value={formatInr(totals.offline_collections_paise, 2)}
              hint={`UPI ${formatInr(totals.upi_collections_paise, 2)} · Card ${formatInr(totals.card_collections_paise, 2)} · Other ${formatInr(totals.other_collections_paise, 2)}`}
            />
            <CashKpi
              label="Online captured (provider data)"
              value={formatInr(totals.online_captured_paise, 2)}
              hint="Captured payment rows, not settlements"
            />
            <CashKpi
              label="Refunds recorded"
              value={formatInr(totals.refunds_paise, 2)}
              hint="Initiated or completed refund rows"
              tone={totals.refunds_paise > 0 ? 'warn' : 'default'}
            />
            <CashKpi
              label="Booking balances (today's starts)"
              value={formatInr(totals.bookings_outstanding_paise, 2)}
              hint={`${totals.bookings_count} booking${totals.bookings_count === 1 ? '' : 's'} starting this date`}
              tone={totals.bookings_outstanding_paise > 0 ? 'warn' : 'positive'}
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            <CashCard
              title="Expected vs actual"
              description="Submit the physical cash count. An owner or manager approves the submitted snapshot."
            >
              <DayClosingPanel
                venueId={venueId}
                businessDate={selectedDate}
                expectedCashPaise={expectedCashPaise}
                closing={closing}
                canClose={canViewFinance}
                canApprove={canApprove}
              />
            </CashCard>

            <CashCard
              title="Cash handover"
              description="Internal custody request and decision. No settlement is inferred."
            >
              {handoversError && (
                <div className="mb-3">
                  <CashNotice tone="warning" title="Handover list could not be loaded">
                    {friendlyRpcError(handoversError, 'Refresh and retry to load cash handovers.')}
                  </CashNotice>
                </div>
              )}
              <CashHandoverPanel
                venueId={venueId}
                businessDate={selectedDate}
                approvers={approvers}
                canRequest={canRequestHandover}
                canDecide={canApprove}
                pendingCount={summary.pending_handovers_count ?? 0}
                pendingAmountPaise={summary.pending_handovers_amount_paise ?? 0}
                handovers={handovers}
                ownLastReference={ownLastReference}
                approverListError={approverListError}
              />
            </CashCard>
          </div>

          <CashCard
            title="Who is holding cash"
            description="Live internal custody trail per team member. Compare pending handovers against physical drawer count before shift close."
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-border bg-background p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                  Unreconciled desk drawer
                </p>
                <p className="mt-1 font-display text-xl font-bold tabular-nums text-foreground">
                  {formatInr(Math.max(0, expectedCashPaise - (totals.cash_handovers_approved_paise ?? 0)), 2)}
                </p>
                <p className="mt-0.5 text-[10px] text-muted-foreground">
                  Expected drawer minus approved handovers
                </p>
              </div>
              <div className="rounded-xl border border-border bg-background p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                  Awaiting owner sign-off
                </p>
                <p className="mt-1 font-display text-xl font-bold tabular-nums text-amber-700 dark:text-amber-400">
                  {formatInr(summary.pending_handovers_amount_paise ?? 0, 2)}
                </p>
                <p className="mt-0.5 text-[10px] text-muted-foreground">
                  {summary.pending_handovers_count ?? 0} caretaker shift handover
                  {(summary.pending_handovers_count ?? 0) === 1 ? '' : 's'} pending
                </p>
              </div>
              <div className="rounded-xl border border-border bg-background p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                  Approved handovers today
                </p>
                <p className="mt-1 font-display text-xl font-bold tabular-nums text-primary">
                  {formatInr(totals.cash_handovers_approved_paise ?? 0, 2)}
                </p>
                <p className="mt-0.5 text-[10px] text-muted-foreground">
                  Signed off by owner or manager
                </p>
              </div>
            </div>
            {handovers.filter((h) => h.status === 'requested').length > 0 ? (
              <ul className="mt-3 divide-y divide-border rounded-xl border border-amber-500/25 bg-amber-500/[0.04] px-3.5 py-2">
                {handovers
                  .filter((h) => h.status === 'requested')
                  .map((h) => (
                    <li key={h.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                      <span className="font-semibold text-foreground">
                        {h.from_user_name || 'Caretaker'} holding cash for {h.to_user_name || 'Owner'}
                      </span>
                      <span className="font-display font-bold tabular-nums text-amber-800 dark:text-amber-300">
                        {formatInr(h.amount_paise, 2)}
                      </span>
                    </li>
                  ))}
              </ul>
            ) : null}
          </CashCard>

          <CashCard
            title={`Drawer for ${formatDayMonthYear(selectedDate)}`}
            description="Cash collections and cash-paid expenses recorded for this business date. Verify this list against the physical drawer before closing the day."
          >
            {drawerError ? (
              <CashNotice tone="warning" title="Drawer entries could not be loaded">
                {friendlyRpcError(drawerError, 'Refresh and retry to load the drawer entries.')}
              </CashNotice>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.14em] text-muted-foreground">Cash in</p>
                    <p className="mt-1 font-display text-xl font-bold tabular-nums text-primary">{formatInr(cashIn, 2)}</p>
                    <ul className="mt-2 divide-y divide-border">
                      {drawerEntries
                        .filter((entry) => entry.entry_type === 'collection')
                        .map((entry) => (
                          <li key={entry.entry_id} className="flex items-start justify-between gap-2 py-2 text-[11px]">
                            <span className="min-w-0">
                              <span className="block font-semibold text-foreground">
                                {entry.booking_code || 'Collection'}
                                {entry.customer_name ? ` · ${entry.customer_name}` : ''}
                              </span>
                              {entry.note && <span className="mt-0.5 block text-muted-foreground">{entry.note}</span>}
                            </span>
                            <span className="shrink-0 font-bold tabular-nums text-foreground">
                              {formatInr(Number(entry.amount_paise) || 0, 2)}
                            </span>
                          </li>
                        ))}
                      {drawerEntries.every((entry) => entry.entry_type !== 'collection') && (
                        <li className="py-2 text-[11px] text-muted-foreground">No cash collections recorded for this date.</li>
                      )}
                    </ul>
                  </div>
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.14em] text-muted-foreground">Cash out</p>
                    <p className="mt-1 font-display text-xl font-bold tabular-nums text-destructive">{formatInr(cashOut, 2)}</p>
                    <ul className="mt-2 divide-y divide-border">
                      {drawerEntries
                        .filter((entry) => entry.entry_type === 'expense')
                        .map((entry) => (
                          <li key={entry.entry_id} className="flex items-start justify-between gap-2 py-2 text-[11px]">
                            <span className="min-w-0">
                              <span className="block font-semibold text-foreground">{entry.note || 'Cash expense'}</span>
                              {entry.reference && (
                                <span className="mt-0.5 block text-muted-foreground">{entry.reference}</span>
                              )}
                            </span>
                            <span className="shrink-0 font-bold tabular-nums text-foreground">
                              {formatInr(Math.abs(Number(entry.amount_paise) || 0), 2)}
                            </span>
                          </li>
                        ))}
                      {drawerEntries.every((entry) => entry.entry_type !== 'expense') && (
                        <li className="py-2 text-[11px] text-muted-foreground">No cash expenses recorded for this date.</li>
                      )}
                    </ul>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/40 px-3 py-2">
                  <span className="text-[11px] font-semibold text-muted-foreground">Cash balance before handover</span>
                  <span className={`font-display text-base font-bold tabular-nums ${drawerBalance < 0 ? 'text-destructive' : 'text-foreground'}`}>
                    {formatInr(drawerBalance, 2)}
                  </span>
                </div>
              </>
            )}
          </CashCard>

          <CashCard
            title="Collections, expenses and handovers"
            description="All values are server-calculated for this business date. Refunds and settlements are recorded distinctly."
          >
            <div className="grid gap-x-6 sm:grid-cols-2">
              <div>
                <MoneyRow label="Cash collections" value={formatInr(totals.cash_collections_paise, 2)} />
                <MoneyRow label="UPI collections" value={formatInr(totals.upi_collections_paise, 2)} />
                <MoneyRow label="Card collections" value={formatInr(totals.card_collections_paise, 2)} />
                <MoneyRow label="Other collections" value={formatInr(totals.other_collections_paise, 2)} />
                <MoneyRow label="Offline total" value={formatInr(totals.offline_collections_paise, 2)} emphasis />
              </div>
              <div>
                <MoneyRow label="Online captured (provider)" value={formatInr(totals.online_captured_paise, 2)} />
                <MoneyRow label="Refunds recorded" value={formatInr(totals.refunds_paise, 2)} />
                <MoneyRow label="Expenses (all)" value={formatInr(totals.expenses_paise, 2)} />
                <MoneyRow label="Expenses paid in cash" value={formatInr(totals.cash_expenses_paise, 2)} />
                <MoneyRow
                  label="Approved cash handovers"
                  value={formatInr(totals.cash_handovers_approved_paise, 2)}
                  hint="Shown separately; not netted into expected cash"
                  emphasis
                />
              </div>
            </div>
            <div className="mt-3">
              <CashNotice tone="info" title="Provider settlements are not included">
                {totals.provider_settlements_included
                  ? 'Provider settlement data is flagged as included, but this build has no verified importer to display it.'
                  : 'No verified settlement importer is configured. “Online captured” is a provider payment record; no settlement or transfer is claimed. Approved handovers are internal custody records, not bank transfers.'}
              </CashNotice>
            </div>
          </CashCard>

          <CashCard
            title="Previous closings"
            description="The previous 7 business days are loaded through venue_operations_summary(); rows are RPC-only and approved snapshots are immutable."
          >
            {priorErrorCount > 0 && (
              <div className="mb-3">
                <CashNotice tone="warning" title={`${priorErrorCount} prior day${priorErrorCount === 1 ? '' : 's'} could not be loaded`}>
                  Those days are omitted rather than shown with guessed values.
                </CashNotice>
              </div>
            )}

            <ul className="divide-y divide-border">
              {priorClosings
                .filter((item): item is PriorClosing & { closing: DailyClosingSnapshot } => Boolean(item.closing))
                .map((item) => {
                  const variance = calculateVariance(item.closing.actual_cash_paise, item.closing.expected_cash_paise);
                  return (
                    <li key={item.date} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-foreground">{formatDayMonthYear(item.date)}</p>
                        <p className="mt-0.5 text-[10px] leading-relaxed text-muted-foreground">
                          Expected {formatInr(item.closing.expected_cash_paise, 2)} · Actual{' '}
                          {formatInr(item.closing.actual_cash_paise, 2)} · {describeVariance(variance)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <ClosingStatusBadge status={item.closing.status} />
                        <Link
                          href={`/owner/venues/${venueId}/cash?date=${item.date}`}
                          className="inline-flex h-11 items-center rounded-xl border border-border bg-card px-3 text-[11px] font-bold text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                        >
                          View
                        </Link>
                      </div>
                    </li>
                  );
                })}
            </ul>

            {priorClosings.every((item) => !item.closing) && (
              <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-xs text-muted-foreground">
                No closings recorded in the previous 7 business days. Close this day to start the reconciliation trail.
              </p>
            )}
          </CashCard>

          <p className="text-[10px] leading-relaxed text-muted-foreground">
            Amounts in INR · Business date {formatDayMonthYear(selectedDate)} · Venue timezone {totals.timezone} · Preset{' '}
            <Badge variant="outline">provider settlements unavailable</Badge>
          </p>
        </>
      )}
    </div>
  );
}

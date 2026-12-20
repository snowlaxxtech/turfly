import { Banknote, BarChart3, CalendarDays, CreditCard, IndianRupee, Landmark, ReceiptText } from 'lucide-react';
import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { paymentProvider } from '@/lib/payments/adapter';
import { getVenueGatewaySummary } from '@/lib/payments/merchant-gateways/router';
import { isDirectMerchantProviderEnabled } from '@/lib/payments/merchant-gateways/types';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/Button';
import { CollectionForm } from '@/components/owner/cash/CollectionForm';
import { CashCard, CashKpi, CashNotice, MoneyRow } from '@/components/owner/cash/cash-ui';
import { formatDayMonthYear, formatIstDateTime, todayInIst } from '@/lib/cash/date';
import { formatInr, toPaise } from '@/lib/cash/money';
import type {
  OutstandingBooking,
  VenueOperationsSummary,
} from '@/lib/cash/types';

export const metadata = { title: 'Payments', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

type OutstandingRpcRow = {
  booking_id: string;
  booking_code: string;
  customer_name: string;
  customer_phone: string | null;
  court_name: string | null;
  starts_at: string;
  ends_at: string;
  status: string;
  payment_status: string;
  total_paise: number;
  collected_paise: number;
  outstanding_paise: number;
};

type OwnerUpiAccount = {
  upi_vpa: string | null;
  kyc_status: string;
  account_status: string;
};

async function loadOwnerUpiAccount(venueId: string): Promise<OwnerUpiAccount | null> {
  if (!isServiceRoleConfigured()) return null;
  try {
    const admin = supabaseAdminClient();
    const { data } = await admin
      .from('venue_payment_accounts')
      .select('upi_vpa, kyc_status, account_status')
      .eq('venue_id', venueId)
      .eq('provider', 'upi_qr')
      .maybeSingle();
    return (data as OwnerUpiAccount | null) || null;
  } catch {
    return null;
  }
}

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
  return fallback;
}

export default async function VenuePaymentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ venueId: string }>;
  searchParams: Promise<{ collection?: string; code?: string }>;
}) {
  const { venueId } = await params;
  const search = await searchParams;
  await requireVenueAccess(venueId, `/owner/venues/${venueId}/payments`);

  const supabase = await supabaseServerReadClient();
  const today = todayInIst();

  const [markCollectedRes, manageBookingsRes, viewBookingsRes, viewFinanceRes, subscriptionRes, pendingUpiRes] =
    await Promise.all([
      supabase.rpc('has_venue_permission', { p_venue_id: venueId, p_permission: 'mark_collected' }),
      supabase.rpc('has_venue_permission', { p_venue_id: venueId, p_permission: 'manage_bookings' }),
      supabase.rpc('has_venue_permission', { p_venue_id: venueId, p_permission: 'view_bookings' }),
      supabase.rpc('has_venue_permission', { p_venue_id: venueId, p_permission: 'view_finance' }),
      supabase
        .from('subscriptions')
        .select('plan, status, monthly_price_paise')
        .eq('venue_id', venueId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('payments')
        .select('id, bookings!inner(venue_id)', { count: 'exact', head: true })
        .eq('provider', 'upi_qr')
        .eq('status', 'created')
        .eq('verification_status', 'pending')
        .eq('bookings.venue_id', venueId),
    ]);

  const permissionError =
    markCollectedRes.error?.message ||
    manageBookingsRes.error?.message ||
    viewBookingsRes.error?.message ||
    viewFinanceRes.error?.message ||
    null;

  const canViewFinance = viewFinanceRes.data === true;
  const canManageBookings = manageBookingsRes.data === true;
  const canCollect = markCollectedRes.data === true || canManageBookings;
  const canSeeBalances = canViewFinance || canManageBookings;
  const pendingUpiCount = pendingUpiRes.error ? null : pendingUpiRes.count ?? 0;

  let summary: VenueOperationsSummary | null = null;
  let summaryError: string | null = null;
  if (!permissionError && canViewFinance) {
    const result = await supabase.rpc('venue_operations_summary', {
      p_venue_id: venueId,
      p_date: today,
    });
    if (result.error) summaryError = result.error.message;
    else summary = result.data as unknown as VenueOperationsSummary;
  }

  const outstanding: OutstandingBooking[] = [];
  let bookingsError: string | null = null;
  if (!permissionError && canSeeBalances) {
    const bookingsResult = await supabase.rpc('list_venue_outstanding_bookings', {
      p_venue_id: venueId,
      p_from: null,
      p_to: null,
      p_limit: 100,
    });

    if (bookingsResult.error) {
      bookingsError = bookingsResult.error.message;
    } else {
      const rows = (bookingsResult.data as OutstandingRpcRow[] | null) ?? [];
      for (const row of rows) {
        outstanding.push({
          id: row.booking_id,
          public_code: row.booking_code,
          customer_name: row.customer_name,
          starts_at: row.starts_at,
          status: row.status,
          payment_status: row.payment_status,
          total_amount_paise: toPaise(row.total_paise),
          collected_paise: toPaise(row.collected_paise),
          online_collected_paise: 0,
          offline_collected_paise: 0,
          refunds_paise: 0,
          outstanding_paise: toPaise(row.outstanding_paise),
        });
      }
    }
  }

  const provider = paymentProvider();
  const gatewayEnabled =
    provider.configured && provider.name !== 'mock' && process.env.PAYMENT_MODE === 'live';
  const mockMode = provider.name === 'mock';

  let upiAccount: OwnerUpiAccount | null = null;
  let razorpayOAuthActive = false;
  let razorpayAccountId: string | null = null;
  let razorpayError: string | null = null;
  const gatewaySummary = await getVenueGatewaySummary(venueId);
  const phonePeActive =
    gatewaySummary.provider === 'PHONEPE' &&
    gatewaySummary.isVerified &&
    isDirectMerchantProviderEnabled('PHONEPE');
  if (isServiceRoleConfigured()) {
    upiAccount = await loadOwnerUpiAccount(venueId);
    try {
      const admin = supabaseAdminClient();
      const { data: rzpConn } = await admin
        .from('sub_merchant_razorpay_accounts')
        .select('status, razorpay_account_id, last_refresh_error')
        .eq('venue_id', venueId)
        .eq('status', 'active')
        .maybeSingle();
      razorpayOAuthActive = Boolean(rzpConn);
      razorpayAccountId = (rzpConn as { razorpay_account_id?: string | null } | null)?.razorpay_account_id ?? null;
      razorpayError = (rzpConn as { last_refresh_error?: string | null } | null)?.last_refresh_error ?? null;
    } catch {
      razorpayOAuthActive = false;
    }
  }
  const upiActive =
    Boolean(upiAccount) &&
    upiAccount?.kyc_status === 'verified' &&
    upiAccount?.account_status === 'active' &&
    process.env.PAYMENT_MODE !== 'disabled';
  const onlineEnabled = gatewayEnabled || upiActive || razorpayOAuthActive || phonePeActive;

  const successKind =
    search.collection === 'recorded' ? 'recorded' : search.collection === 'duplicate' ? 'duplicate' : null;
  const successCode =
    typeof search.code === 'string' && /^[A-Za-z0-9_-]{3,40}$/.test(search.code) ? search.code : null;

  const totals = summary?.totals;
  const outstandingTotal = outstanding.reduce((sum, booking) => sum + booking.outstanding_paise, 0);
  const subscription = subscriptionRes.data as
    | { plan?: string; status?: string; monthly_price_paise?: number }
    | null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">Payments &amp; collections</h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
            Real booking balances and manual collections for {formatDayMonthYear(today)} (Asia/Kolkata). Online checkout
            stays unavailable until the platform provider credentials and venue merchant setup are complete.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={`/owner/venues/${venueId}/finance`} variant="premium" className="h-11">
            <IndianRupee /> Money overview
          </ButtonLink>
          <ButtonLink href={`/owner/venues/${venueId}/finance/ledger`} variant="outline" className="h-11">
            <BarChart3 /> Ledger
          </ButtonLink>
          <ButtonLink href={`/owner/venues/${venueId}/cash`} variant="outline" className="h-11">
            <ReceiptText />
            Cash &amp; daily closing
          </ButtonLink>
        </div>
      </div>

      <CashCard
        title="Online payment gateway"
        description="Connect Razorpay Partner OAuth (0.8% PG) or PhonePe PG v2 so UPI Intent & Dynamic QR bookings settle directly to your bank account."
        action={
          <ButtonLink
            href={`/owner/venues/${venueId}/payments/setup`}
            variant="outline"
            className="h-11"
          >
            <Landmark /> {razorpayOAuthActive || phonePeActive ? 'Manage gateway' : 'Connect Razorpay / PhonePe'}
          </ButtonLink>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant={
              phonePeActive
                ? 'lime'
                : razorpayOAuthActive && !razorpayError
                  ? 'lime'
                  : upiActive
                    ? 'lime'
                    : razorpayError || upiAccount
                      ? 'warn'
                      : 'outline'
            }
          >
            {phonePeActive
              ? 'PhonePe PG v2 active'
              : razorpayOAuthActive && gatewaySummary.provider === 'RAZORPAY'
                ? razorpayError
                  ? 'Razorpay reconnect needed'
                  : 'Razorpay OAuth active'
                : razorpayOAuthActive
                  ? 'Razorpay connected (standby)'
                  : upiActive
                    ? 'Online UPI active'
                    : upiAccount
                      ? upiAccount.kyc_status === 'rejected' || upiAccount.account_status === 'rejected'
                        ? 'Needs attention'
                        : 'Pending admin review'
                      : 'Not connected'}
          </Badge>
          {razorpayAccountId && (
            <span className="font-mono text-[11px] font-semibold text-muted-foreground">
              {razorpayAccountId}
            </span>
          )}
          {upiAccount?.upi_vpa && (
            <span className="font-mono text-[11px] font-semibold text-muted-foreground">
              {upiAccount.upi_vpa}
            </span>
          )}
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
          {phonePeActive
            ? 'Players pay via PhonePe Payment Gateway (UPI Intent & Dynamic QR). Settlement goes directly to your PhonePe merchant account.'
            : razorpayOAuthActive && !razorpayError
              ? 'Players pay via Razorpay Direct UPI / Checkout (0% BookTurfly fee). Payouts settle directly into your linked Razorpay bank account.'
              : razorpayError
                ? razorpayError
                : upiActive
                  ? 'Online UPI is available for this venue. Customers pay your UPI ID and staff match the UTR in the queue.'
                  : upiAccount
                    ? 'Your manual UPI ID is saved. Connect Razorpay or PhonePe PG in Payment Setup for instant automated confirmation.'
                    : 'Connect Razorpay (OAuth) or PhonePe PG to accept automated UPI Intent & Dynamic QR payments. Pay at Venue works right away.'}
        </p>
      </CashCard>

      {successKind && (
        <CashNotice
          tone="success"
          title={successKind === 'duplicate' ? 'Duplicate submission safely ignored' : 'Collection recorded'}
        >
          {successKind === 'duplicate'
            ? 'The retry matched an existing idempotency key, so no second collection was created.'
            : 'The booking balance was updated from the database. The list below is refreshed.'}
          {successCode && (
            <span className="mt-1 block font-mono text-[10px] font-bold text-foreground">Booking {successCode}</span>
          )}
        </CashNotice>
      )}

      {permissionError ? (
        <CashNotice tone="error" title="Permission check could not run">
          {friendlyRpcError(
            permissionError,
            'The server could not verify your venue permissions. Refresh and retry.'
          )}
        </CashNotice>
      ) : !canSeeBalances ? (
        <CashNotice tone="warning" title="Balance access required">
          Your role needs <strong>View finance</strong> or <strong>Manage bookings</strong> to see outstanding booking
          balances. Ask the venue owner to update your permissions.
        </CashNotice>
      ) : null}

      <CashCard
        title="Manual UPI queue"
        description="Dynamic UPI QR payments that are still waiting for a staff UTR match. Approval uses the existing manual verification RPC."
        action={
          <ButtonLink href={`/owner/venues/${venueId}/payments/upi-queue`} variant="outline" className="h-11">
            <Landmark /> Review queue
          </ButtonLink>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={pendingUpiCount === null ? 'outline' : pendingUpiCount > 0 ? 'warn' : 'secondary'}>
            {pendingUpiCount === null ? 'Access required' : `${pendingUpiCount} pending`}
          </Badge>
          <span className="text-xs text-muted-foreground">
            {pendingUpiCount === null
              ? 'View finance permission is required to read the pending queue.'
              : pendingUpiCount > 0
                ? 'A pending payment is not income until the UTR is verified.'
                : 'No pending UTR checks right now.'}
          </span>
        </div>
      </CashCard>

      <CashCard
        title="Online payments & settlements"
        description="Provider status is resolved on the server. No gateway secret or bank credential is exposed here."
      >
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={onlineEnabled ? 'lime' : 'outline'}>
            {onlineEnabled ? 'Online checkout configured' : 'Online checkout unavailable'}
          </Badge>
          <span className="text-xs text-muted-foreground">
            Provider: {upiActive ? 'owner UPI QR' : provider.name === 'none' ? 'not configured' : provider.name}
          </span>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
          {upiActive
            ? 'Customers pay your UPI ID through a dynamic QR or UPI intent. Staff verify the UTR before the booking is marked paid. BookTurfly does not hold the money.'
            : onlineEnabled
              ? 'Online methods are enabled by server configuration. Redirects never confirm a payment; only verified provider webhooks can.'
              : 'Venues can record cash, UPI, card and other collections manually. Online checkout is unavailable until an owner UPI ID is verified or a live gateway is configured.'}
        </p>
        {mockMode && (
          <div className="mt-3">
            <CashNotice tone="warning" title="Mock payments are development-only">
              Mock mode is rejected in production builds. It is not a live venue payment method and must never be offered
              to customers.
            </CashNotice>
          </div>
        )}
        <div className="mt-3">
          <CashNotice tone="info" title="Settlements are provider data only  -  not available yet">
            No provider settlement importer is configured, so this page does not display settlement totals and does not
            claim any transfer happened. “Online captured” below is a captured payment record, not a bank settlement.
          </CashNotice>
        </div>
      </CashCard>

      {!permissionError && canViewFinance && summaryError && (
        <CashNotice tone="error" title="Today's collection summary could not be loaded">
          {friendlyRpcError(summaryError, 'The venue operations summary failed. Refresh and retry.')}
        </CashNotice>
      )}

      {!permissionError && !canViewFinance && (
        <CashNotice tone="info" title="Collection summary requires finance permission">
          Your role can view bookings but not finance totals. Ask the owner for <strong>View finance</strong> to see the
          daily collection summary.
        </CashNotice>
      )}

      {totals && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <CashKpi
              label="Offline collected today"
              value={formatInr(totals.offline_collections_paise, 2)}
              hint="Cash + UPI + card + other recorded by staff"
              tone="positive"
              definition="Sum of offline_collections rows in the venue's business date."
            />
            <CashKpi
              label="Online captured (provider data)"
              value={formatInr(totals.online_captured_paise, 2)}
              hint="Captured payment rows; not a settlement"
              definition="Sum of captured payments rows whose payment record is dated on the venue business date."
            />
            <CashKpi
              label="Refunds recorded"
              value={formatInr(totals.refunds_paise, 2)}
              hint="Initiated or completed refund rows"
              definition="Refund rows are recorded distinctly and do not claim a provider transfer on their own."
            />
            <CashKpi
              label="Cash expenses"
              value={formatInr(totals.cash_expenses_paise, 2)}
              hint={`Total expenses ${formatInr(totals.expenses_paise, 2)}`}
              tone={totals.cash_expenses_paise > 0 ? 'warn' : 'default'}
            />
            <CashKpi
              label="Expected cash in drawer"
              value={formatInr(totals.expected_cash_paise, 2)}
              hint="Cash collections minus cash-paid expenses"
              tone={totals.expected_cash_paise < 0 ? 'negative' : 'default'}
              definition="Derived by _daily_totals from cash collections and cash expenses. Approved handovers are shown separately and are not netted."
            />
            <CashKpi
              label="Today's booking balance"
              value={formatInr(totals.bookings_outstanding_paise, 2)}
              hint={`${totals.bookings_count} booking${totals.bookings_count === 1 ? '' : 's'} starting today`}
              tone={totals.bookings_outstanding_paise > 0 ? 'warn' : 'positive'}
            />
          </div>

          <CashCard
            title="Collections by method"
            description="Server-calculated totals for the venue business date. Refunds are recorded separately from offline collections."
          >
            <div className="grid gap-x-6 sm:grid-cols-2">
              <div>
                <MoneyRow label="Cash" value={formatInr(totals.cash_collections_paise, 2)} />
                <MoneyRow label="UPI" value={formatInr(totals.upi_collections_paise, 2)} />
                <MoneyRow label="Card" value={formatInr(totals.card_collections_paise, 2)} />
                <MoneyRow label="Other" value={formatInr(totals.other_collections_paise, 2)} />
                <MoneyRow label="Offline total" value={formatInr(totals.offline_collections_paise, 2)} emphasis />
              </div>
              <div>
                <MoneyRow label="Provider business date" value={totals.business_date} hint={`Timezone ${totals.timezone}`} />
                <MoneyRow label="Online captured" value={formatInr(totals.online_captured_paise, 2)} hint="Provider payment rows only" />
                <MoneyRow label="Approved cash handovers" value={formatInr(totals.cash_handovers_approved_paise, 2)} hint="Not netted into expected cash by the database" />
                <MoneyRow label="Provider settlements" value="Not available" hint="Import-only; no verified importer is configured" />
              </div>
            </div>
          </CashCard>
        </>
      )}

      <section className="space-y-3" aria-labelledby="outstanding-heading">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="outstanding-heading" className="font-display text-lg font-bold tracking-tight text-foreground">
              Outstanding bookings
            </h2>
            <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-muted-foreground">
              Balances come from <code className="font-mono">list_venue_outstanding_bookings()</code>. Showing up to 100
              confirmed, checked-in and completed bookings from the last 45 days through the next 60 days.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={!canSeeBalances ? 'outline' : outstanding.length > 0 ? 'warn' : 'outline'}>
              {!canSeeBalances ? 'Balance access required' : `${outstanding.length} with balance`}
            </Badge>
            {outstandingTotal > 0 && (
              <span className="text-xs font-bold tabular-nums text-foreground">{formatInr(outstandingTotal, 2)}</span>
            )}
          </div>
        </div>

        {!permissionError && canSeeBalances && !canCollect && (
          <CashNotice tone="info" title="Collection entry is read-only for your role">
            You can see balances but need <strong>Mark collected</strong> or <strong>Manage bookings</strong> to record a
            collection.
          </CashNotice>
        )}

        {bookingsError ? (
          <CashNotice tone="error" title="Outstanding bookings could not be loaded">
            {friendlyRpcError(bookingsError, 'The booking query failed. Refresh and retry.')}
          </CashNotice>
        ) : !permissionError && canSeeBalances && outstanding.length === 0 ? (
          <CashNotice tone="info" title="No outstanding balances in this window">
            Either every booking in the window is fully paid, or there are no confirmed, checked-in or completed bookings
            in the last 45 days and next 60 days.
          </CashNotice>
        ) : (
          <div className="space-y-3">
            {outstanding.map((booking) => (
              <CollectionForm
                key={booking.id}
                venueId={venueId}
                booking={booking}
                canCollect={canCollect}
                breakdown={false}
              />
            ))}
          </div>
        )}
      </section>

      <CashCard title="Refunds and settlements" description="Recorded, not claimed as transferred.">
        <ul className="space-y-2 text-[11px] leading-relaxed text-muted-foreground">
          <li className="flex gap-2">
            <Banknote className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
            Offline collections are real staff entries against a booking balance. They do not imply a bank deposit.
          </li>
          <li className="flex gap-2">
            <CreditCard className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
            Online captured amounts come from provider payment records. A redirect never confirms a payment.
          </li>
          <li className="flex gap-2">
            <Landmark className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
            Refund rows are recorded distinctly. Actual money movement requires provider credentials and is not claimed
            here.
          </li>
          <li className="flex gap-2">
            <CalendarDays className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
            Provider settlements are import-only. No settlement value is fabricated until a verified importer is
            configured.
          </li>
        </ul>
      </CashCard>

      <CashCard title="Subscription" description="Plan records are separate from booking collections.">
        {subscription ? (
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge variant="secondary">{subscription.plan || 'No plan'}</Badge>
            <span>
              Status <strong className="text-foreground">{subscription.status || 'unknown'}</strong>
              {typeof subscription.monthly_price_paise === 'number' && (
                <> · {formatInr(subscription.monthly_price_paise, 2)}/month</>
              )}
            </span>
            <span className="w-full text-[10px]">Billing is not automated; the platform team invoices during beta.</span>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">No subscription record yet.</p>
        )}
      </CashCard>

      <p className="text-[10px] leading-relaxed text-muted-foreground">
        Last page load: {formatIstDateTime(new Date().toISOString())} · Amounts in INR · Dates in Asia/Kolkata.
      </p>
    </div>
  );
}

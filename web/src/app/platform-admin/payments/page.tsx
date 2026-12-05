import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { StatusBadge } from '@/components/shell/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { PaymentAccountActions } from '@/components/platform-admin/PaymentAccountActions';
import {
  GatewayRescueConsole,
  type RescuePgTransactionRow,
  type RescueVenueGatewayRow,
  type RescueWebhookEventRow,
} from '@/components/platform-admin/GatewayRescueConsole';
import { maskMerchantId } from '@/lib/payments/merchant-gateways/types';
import { formatPaiseToRupees } from '@/lib/booking/pricing';

export const metadata = { title: 'Payments' };
export const dynamic = 'force-dynamic';

export default async function AdminPaymentsPage() {
  const supabase = await supabaseServerReadClient();
  const [{ data }, { data: accountData }] = await Promise.all([
    supabase
      .from('payments')
      .select('id, provider, provider_order_id, provider_payment_id, amount_paise, status, created_at, bookings(public_code, customer_name, venue_id, venues(name))')
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('venue_payment_accounts')
      .select('id, provider, upi_vpa, upi_payee_name, kyc_status, account_status, created_at, venues(name, slug)')
      .order('created_at', { ascending: false })
      .limit(50),
  ]);

  let rescueVenues: RescueVenueGatewayRow[] = [];
  let rescueWebhooks: RescueWebhookEventRow[] = [];
  let rescueTransactions: RescuePgTransactionRow[] = [];

  if (isServiceRoleConfigured()) {
    try {
      const admin = supabaseAdminClient();
      const [credRes, pgWebhookRes, rzpWebhookRes, pgTxRes] = await Promise.all([
        admin
          .from('venue_pg_credentials')
          .select(
            'venue_id, provider, merchant_id, is_verified, last_error, updated_at, venues(name, slug, payment_provider, payment_policy, pg_is_verified)'
          )
          .order('updated_at', { ascending: false })
          .limit(30),
        admin
          .from('venue_pg_webhook_events')
          .select('provider, event_id, merchant_transaction_id, status, received_at, venues(name)')
          .order('received_at', { ascending: false })
          .limit(25),
        admin
          .from('razorpay_webhook_events')
          .select('event_id, event_type, entity_id, processed_at')
          .order('processed_at', { ascending: false })
          .limit(25),
        admin
          .from('venue_pg_transactions')
          .select(
            'id, provider, merchant_transaction_id, provider_transaction_id, amount_paise, status, raw_status_code, created_at, venues(name), bookings(public_code)'
          )
          .order('created_at', { ascending: false })
          .limit(25),
      ]);

      rescueVenues = ((credRes.data as any[]) || []).map((row) => {
        const venue = Array.isArray(row.venues) ? row.venues[0] : row.venues;
        return {
          venueId: String(row.venue_id),
          venueName: String(venue?.name || 'Venue'),
          venueSlug: String(venue?.slug || ''),
          paymentProvider: (venue?.payment_provider || row.provider || 'RAZORPAY') as
            | 'PHONEPE'
            | 'PAYTM'
            | 'RAZORPAY',
          paymentPolicy: String(venue?.payment_policy || 'pay_at_venue'),
          pgIsVerified: Boolean(venue?.pg_is_verified ?? row.is_verified),
          merchantIdMasked: maskMerchantId(row.merchant_id),
          lastError: row.last_error ? String(row.last_error) : null,
          updatedAt: row.updated_at ? String(row.updated_at) : null,
        };
      });

      const directWebhooks: RescueWebhookEventRow[] = ((pgWebhookRes.data as any[]) || []).map((row) => {
        const venue = Array.isArray(row.venues) ? row.venues[0] : row.venues;
        return {
          id: `${row.provider}:${row.event_id}`,
          provider: String(row.provider),
          eventId: String(row.event_id),
          venueName: venue?.name ? String(venue.name) : null,
          merchantTransactionId: row.merchant_transaction_id ? String(row.merchant_transaction_id) : null,
          status: String(row.status || 'CALLBACK'),
          receivedAt: String(row.received_at),
        };
      });

      const rzpWebhooks: RescueWebhookEventRow[] = ((rzpWebhookRes.data as any[]) || []).map((row) => ({
        id: `RAZORPAY:${row.event_id}`,
        provider: 'RAZORPAY',
        eventId: String(row.event_id),
        venueName: null,
        merchantTransactionId: row.entity_id ? String(row.entity_id) : null,
        status: String(row.event_type || 'WEBHOOK'),
        receivedAt: String(row.processed_at),
      }));

      rescueWebhooks = [...directWebhooks, ...rzpWebhooks]
        .sort((a, b) => Date.parse(b.receivedAt) - Date.parse(a.receivedAt))
        .slice(0, 25);

      rescueTransactions = ((pgTxRes.data as any[]) || []).map((row) => {
        const venue = Array.isArray(row.venues) ? row.venues[0] : row.venues;
        const booking = Array.isArray(row.bookings) ? row.bookings[0] : row.bookings;
        return {
          id: String(row.id),
          provider: String(row.provider),
          merchantTransactionId: String(row.merchant_transaction_id),
          providerTransactionId: row.provider_transaction_id ? String(row.provider_transaction_id) : null,
          bookingCode: booking?.public_code ? String(booking.public_code) : null,
          venueName: venue?.name ? String(venue.name) : null,
          amountPaise: Number(row.amount_paise || 0),
          status: String(row.status || 'created'),
          rawStatusCode: row.raw_status_code ? String(row.raw_status_code) : null,
          createdAt: String(row.created_at),
        };
      });
    } catch {
      // Service-role tables optional before migration is applied
    }
  }

  const accounts = ((accountData as any[]) || []).filter(
    (account) => !(account.kyc_status === 'verified' && account.account_status === 'active')
  );

  return (
    <div className="space-y-5">
      <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">
        Gateway records only. Pay-at-venue collections live in booking payment status; online capture requires a verified webhook.
      </p>

      <GatewayRescueConsole
        venues={rescueVenues}
        webhooks={rescueWebhooks}
        transactions={rescueTransactions}
      />

      <section className="rounded-2xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-bold text-foreground">Owner payment accounts</h2>
            <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
              Verify the UPI ID before activating online collection. The owner cannot self-approve; changing the UPI ID resets the review.
            </p>
          </div>
          <Badge variant={accounts.length > 0 ? 'warn' : 'outline'}>{accounts.length} awaiting action</Badge>
        </div>

        {accounts.length === 0 ? (
          <p className="mt-3 rounded-lg border border-dashed border-border px-3 py-6 text-center text-[11px] text-muted-foreground">
            No payment accounts are waiting for review.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {accounts.map((account) => (
              <li key={account.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-foreground">
                    {account.venues?.name || 'Venue'}{' '}
                    <span className="font-mono text-[10px] font-normal text-muted-foreground">
                      {account.venues?.slug ? `/t/${account.venues.slug}` : ''}
                    </span>
                  </p>
                  <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                    {account.upi_vpa || 'No UPI ID'} · {account.upi_payee_name || 'No payee name'}
                  </p>
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    KYC {account.kyc_status} · account {account.account_status}
                  </p>
                </div>
                <PaymentAccountActions accountId={account.id} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <ul className="divide-y divide-border">
          {((data as any[]) || []).map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs">
              <div className="min-w-0">
                <p className="font-mono text-[11px] font-bold text-foreground">{p.bookings?.public_code || p.id.slice(0, 8)}</p>
                <p className="text-[10px] text-muted-foreground">
                  {p.bookings?.venues?.name || 'Venue'} · {p.bookings?.customer_name} · {p.provider} · {p.provider_order_id || 'no order id'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="tabular-nums font-bold text-foreground">{formatPaiseToRupees(Number(p.amount_paise))}</span>
                <StatusBadge status={p.status} />
                <span className="text-[10px] text-muted-foreground">{new Date(p.created_at).toLocaleDateString('en-IN')}</span>
              </div>
            </li>
          ))}
          {data?.length === 0 && <li className="px-4 py-10 text-center text-xs text-muted-foreground">No payment records  -  online payments are inactive.</li>}
        </ul>
      </div>
    </div>
  );
}

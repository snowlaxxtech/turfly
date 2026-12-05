import Link from 'next/link';
import { ArrowLeft, Clock3, Landmark, ShieldCheck } from 'lucide-react';
import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { StatusBadge } from '@/components/shell/StatusBadge';
import { UpiApproveForm, UpiRejectForm } from '@/components/owner/UpiQueueActions';
import { formatInr } from '@/lib/cash/money';
import { formatIstDateTime } from '@/lib/cash/date';
import { toPendingUpiRow, type PendingUpiRow } from '@/app/owner/venues/[venueId]/payments/upi-queue/queue-data';

export const metadata = { title: 'Manual UPI queue', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function UpiQueuePage({ params }: { params: Promise<{ venueId: string }> }) {
  const { venueId } = await params;
  await requireVenueAccess(venueId, `/owner/venues/${venueId}/payments/upi-queue`);
  const supabase = await supabaseServerReadClient();

  const [viewFinanceRes, collectRes, manageRes, paymentsRes] = await Promise.all([
    supabase.rpc('has_venue_permission', { p_venue_id: venueId, p_permission: 'view_finance' }),
    supabase.rpc('has_venue_permission', { p_venue_id: venueId, p_permission: 'mark_collected' }),
    supabase.rpc('has_venue_permission', { p_venue_id: venueId, p_permission: 'manage_bookings' }),
    supabase
      .from('payments')
      .select('id, amount_paise, provider_order_id, created_at, expires_at, verification_status, status, provider, bookings!inner(id, public_code, customer_name, customer_phone, venue_id)')
      .eq('provider', 'upi_qr')
      .eq('status', 'created')
      .eq('verification_status', 'pending')
      .eq('bookings.venue_id', venueId)
      .order('created_at', { ascending: true })
      .limit(100),
  ]);

  const permissionError = viewFinanceRes.error?.message || collectRes.error?.message || manageRes.error?.message || null;
  const canView = viewFinanceRes.data === true;
  const canVerify = collectRes.data === true || manageRes.data === true;
  const rows: PendingUpiRow[] = paymentsRes.error
    ? []
    : ((paymentsRes.data as any[]) || []).map((payment) => {
        const booking = Array.isArray(payment.bookings) ? payment.bookings[0] : payment.bookings;
        return toPendingUpiRow(payment, booking);
      });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link
            href={`/owner/venues/${venueId}/payments`}
            className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary"
          >
            <ArrowLeft className="size-3.5" aria-hidden /> Payments
          </Link>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground">Manual UPI queue</h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
            Pending dynamic UPI QR payments for this venue. Match the bank/UPI UTR before capturing. The server re-checks membership and permission on every approval.
          </p>
        </div>
        <span className="rounded-full border border-border bg-card px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          {rows.length} pending
        </span>
      </div>

      {permissionError && (
        <div className="rounded-lg border border-amber-500/25 bg-amber-500/[0.06] px-4 py-3 text-xs font-medium text-amber-800 dark:text-amber-300">
          Payment permissions could not be verified. The list stays hidden until the server can confirm access.
        </div>
      )}

      {!permissionError && !canView && (
        <div className="rounded-lg border border-border bg-card p-5 text-sm text-muted-foreground">
          Your role needs <strong>View finance</strong> to see pending UPI payments. Ask the venue owner to update your permissions.
        </div>
      )}

      {!permissionError && canView && paymentsRes.error && (
        <div className="rounded-lg border border-destructive/25 bg-destructive/[0.06] px-4 py-3 text-xs font-medium text-destructive">
          Pending UPI payments could not be loaded. Refresh and retry.
        </div>
      )}

      {!permissionError && canView && !paymentsRes.error && rows.length === 0 && (
        <div className="rounded-lg border border-dashed border-border px-5 py-14 text-center">
          <ShieldCheck className="mx-auto size-6 text-primary" aria-hidden />
          <p className="mt-3 text-sm font-semibold text-foreground">No pending manual UPI approvals</p>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
            New dynamic UPI QR payments appear here when a customer opens a QR and the payment is still waiting for a staff UTR check.
          </p>
        </div>
      )}

      {!permissionError && canView && rows.length > 0 && (
        <div className="space-y-3">
          {rows.map((row) => (
            <article key={row.id} className="rounded-lg border border-border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/owner/venues/${venueId}/bookings?q=${encodeURIComponent(row.bookingCode)}`}
                      className="font-mono text-xs font-semibold text-primary underline-offset-4 hover:underline"
                    >
                      {row.bookingCode}
                    </Link>
                    <StatusBadge status="pending" label="Pending UTR" />
                  </div>
                  <p className="mt-2 text-sm font-semibold text-foreground">{row.customerName}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{row.customerPhoneMasked}</p>
                  <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Landmark className="size-3.5" aria-hidden /> Server reference {row.reference}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock3 className="size-3.5" aria-hidden /> Opened {row.createdAt ? formatIstDateTime(row.createdAt) : 'unknown'}
                    </span>
                    {row.expiresAt && <span>Expires {formatIstDateTime(row.expiresAt)}</span>}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Amount</p>
                  <p className="mt-1 font-display text-xl font-semibold tabular-nums text-foreground">{formatInr(row.amountPaise, 2)}</p>
                </div>
              </div>

              <div className="mt-3 space-y-2">
                <UpiApproveForm venueId={venueId} paymentId={row.id} canVerify={canVerify} />
                <UpiRejectForm venueId={venueId} paymentId={row.id} canVerify={canVerify} />
              </div>
            </article>
          ))}
        </div>
      )}

      <p className="text-[10px] leading-relaxed text-muted-foreground">
        The schema stores the server UPI reference and the time the QR was opened. It does not store a customer-submitted UTR field, so this queue asks staff for the bank/UPI UTR at verification time. Rejecting a payment marks it failed with an optional reason and records an audit entry.
      </p>
    </div>
  );
}

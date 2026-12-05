import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { CustomerDirectory } from '@/components/owner/CustomerDirectory';
import { formatInr } from '@/lib/cash/money';
import {
  aggregateCustomers,
  normalizeCustomerPhone,
  type CustomerSummary,
} from '@/app/owner/venues/[venueId]/customers/customer-data';

export const metadata = { title: 'Customers', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function VenueCustomersPage({ params }: { params: Promise<{ venueId: string }> }) {
  const { venueId } = await params;
  const { role } = await requireVenueAccess(venueId, `/owner/venues/${venueId}/customers`);
  const supabase = await supabaseServerReadClient();

  const [bookingsRes, suppressionsRes, exportRes] = await Promise.all([
    supabase
      .from('bookings')
      .select('customer_name, customer_phone, customer_email, starts_at, total_amount_paise, status, public_code')
      .eq('venue_id', venueId)
      .order('starts_at', { ascending: false })
      .limit(1000),
    supabase
      .from('review_suppressions')
      .select('phone_normalized')
      .eq('venue_id', venueId)
      .limit(1000),
    supabase.rpc('has_venue_permission', { p_venue_id: venueId, p_permission: 'export_data' }),
  ]);

  const bookings = (bookingsRes.data as any[]) || [];
  const suppressed = new Set(
    ((suppressionsRes.data as Array<{ phone_normalized?: string }> | null) || [])
      .map((row) => row.phone_normalized || '')
      .filter(Boolean)
  );
  const customers: CustomerSummary[] = aggregateCustomers(bookings).map((customer) => ({
    ...customer,
    reviewOptOut: customer.phone ? suppressed.has(normalizeCustomerPhone(customer.phone) || '') : false,
  }));

  const canManageOptOut = role === 'owner' || role === 'manager';
  const canExport = exportRes.data === true;
  const repeatCustomers = customers.filter((customer) => customer.bookings > 1).length;
  const totalSpend = customers.reduce((sum, customer) => sum + customer.spendPaise, 0);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">Customers</h2>
        <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
          Built from bookings at this venue only. Search is local, so customer names and phone numbers do not enter the URL.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Customers" value={String(customers.length)} />
        <Stat label="Repeat customers" value={String(repeatCustomers)} />
        <Stat label="Booking value" value={formatInr(totalSpend, 0)} />
      </div>

      {bookingsRes.error && (
        <div className="rounded-lg border border-destructive/25 bg-destructive/[0.06] px-4 py-3 text-xs font-medium text-destructive">
          Customer data could not be loaded. Your role needs View bookings for this venue.
        </div>
      )}

      {suppressionsRes.error && canManageOptOut && (
        <div className="rounded-lg border border-amber-500/25 bg-amber-500/[0.06] px-4 py-3 text-xs font-medium text-amber-800 dark:text-amber-300">
          Review opt-outs could not be loaded. The customer list is still shown without opt-out state.
        </div>
      )}

      <CustomerDirectory
        venueId={venueId}
        customers={customers}
        canManageOptOut={canManageOptOut}
        canExport={canExport}
        exportHref={`/api/owner/customers/export?venue_id=${venueId}`}
      />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-foreground">{value}</p>
    </div>
  );
}

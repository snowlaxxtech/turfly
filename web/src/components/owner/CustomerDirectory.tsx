'use client';

import * as React from 'react';
import { useActionState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Download, Search, ShieldOff, ShieldCheck } from 'lucide-react';
import { setCustomerReviewOptOut } from '@/app/owner/venue-actions';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { formatDate } from '@/lib/utils';
import { formatInr } from '@/lib/cash/money';
import { filterCustomers, type CustomerSummary } from '@/app/owner/venues/[venueId]/customers/customer-data';

export function CustomerDirectory({
  venueId,
  customers,
  canManageOptOut,
  canExport,
  exportHref,
}: {
  venueId: string;
  customers: CustomerSummary[];
  canManageOptOut: boolean;
  canExport: boolean;
  exportHref: string;
}) {
  const [query, setQuery] = React.useState('');
  const filtered = React.useMemo(() => filterCustomers(customers, query), [customers, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 sm:flex-row sm:items-end sm:justify-between">
        <label className="block min-w-0 flex-1">
          <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Search name or phone
          </span>
          <span className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Rahul or 98765 43210"
              className="pl-9"
              autoComplete="off"
            />
          </span>
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {filtered.length} of {customers.length} customers
          </span>
          {canExport ? (
            <Button asChild size="sm" variant="outline">
              <a href={exportHref}>
                <Download /> Export CSV
              </a>
            </Button>
          ) : (
            <span className="text-[10px] font-semibold text-muted-foreground">Export needs the Export data permission.</span>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="hidden grid-cols-[1.3fr_1fr_repeat(3,0.6fr)_0.9fr] gap-2 border-b border-border px-4 py-2 text-[9px] font-semibold uppercase tracking-[0.14em] text-muted-foreground lg:grid">
          <span>Customer</span>
          <span>Contact</span>
          <span>Bookings</span>
          <span>Spend</span>
          <span>Last visit</span>
          <span>Review opt-out</span>
        </div>
        <ul className="divide-y divide-border">
          {filtered.map((customer) => (
            <li key={customer.key} className="grid gap-2 px-4 py-3 text-xs lg:grid-cols-[1.3fr_1fr_repeat(3,0.6fr)_0.9fr] lg:items-center">
              <div className="min-w-0">
                <p className="truncate font-semibold text-foreground">{customer.name}</p>
                {customer.latestBookingCode && (
                  <Link
                    href={`/owner/venues/${venueId}/bookings?q=${encodeURIComponent(customer.latestBookingCode)}`}
                    className="mt-0.5 inline-flex font-mono text-[10px] font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    {customer.latestBookingCode}
                  </Link>
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-muted-foreground">{customer.phone || 'No phone'}</p>
                {customer.email && <p className="truncate text-[10px] text-muted-foreground">{customer.email}</p>}
              </div>
              <span className="tabular-nums text-muted-foreground lg:text-center">{customer.bookings}</span>
              <span className="tabular-nums font-semibold text-foreground lg:text-center">{formatInr(customer.spendPaise, 0)}</span>
              <span className="text-muted-foreground lg:text-center">
                {customer.lastVisit ? formatDate(customer.lastVisit) : 'No visit'}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    customer.reviewOptOut
                      ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                      : 'bg-primary/10 text-primary'
                  }`}
                >
                  {customer.reviewOptOut ? <ShieldOff className="size-3" aria-hidden /> : <ShieldCheck className="size-3" aria-hidden />}
                  {customer.reviewOptOut ? 'Opted out' : 'Review OK'}
                </span>
                {canManageOptOut && customer.phone && (
                  <ReviewOptOutToggle
                    venueId={venueId}
                    phone={customer.phone}
                    optedOut={Boolean(customer.reviewOptOut)}
                  />
                )}
              </div>
            </li>
          ))}
          {filtered.length === 0 && (
            <li className="px-4 py-12 text-center text-xs text-muted-foreground">
              {customers.length === 0
                ? 'No bookings yet. Customers appear here after the first booking.'
                : 'No customer matches this search.'}
            </li>
          )}
        </ul>
      </div>

      <p className="text-[10px] leading-relaxed text-muted-foreground">
        Review opt-out is a real venue-scoped suppression list for review requests. Marketing do-not-contact is not available because bookings have no consent field, so this page does not claim one.
      </p>
    </div>
  );
}

function ReviewOptOutToggle({
  venueId,
  phone,
  optedOut,
}: {
  venueId: string;
  phone: string;
  optedOut: boolean;
}) {
  const [state, action, pending] = useActionState<{ ok?: boolean; error?: string } | null, FormData>(
    setCustomerReviewOptOut,
    null
  );

  return (
    <form action={action} className="inline-flex flex-col items-start gap-1">
      <input type="hidden" name="venue_id" value={venueId} />
      <input type="hidden" name="phone" value={phone} />
      <input type="hidden" name="opt_out" value={optedOut ? 'false' : 'true'} />
      <Button type="submit" size="sm" variant="ghost" className="h-9 px-2 text-[10px]" loading={pending}>
        {optedOut ? 'Remove opt-out' : 'Mark review opt-out'}
      </Button>
      {state?.error && (
        <span role="alert" className="inline-flex items-center gap-1 text-[9px] font-semibold text-destructive">
          <AlertTriangle className="size-3" aria-hidden /> {state.error}
        </span>
      )}
      {state?.ok && <span role="status" className="text-[9px] font-semibold text-primary">Saved</span>}
    </form>
  );
}

import Link from 'next/link';
import { ArrowLeft, Download } from 'lucide-react';
import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { CashCard, CashNotice } from '@/components/owner/cash/cash-ui';
import { formatDayMonthYear, formatIstDateTime, isValidIsoDate, shiftIsoDate, todayInIst } from '@/lib/cash/date';
import { formatPaiseToRupees } from '@/lib/booking/pricing';

export const metadata = { title: 'Ledger', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const ENTRY_TYPES = ['all', 'collection', 'online_payment', 'refund', 'expense', 'handover'] as const;
const METHODS = ['all', 'cash', 'upi', 'card', 'other', 'upi_qr'] as const;

type EntryType = (typeof ENTRY_TYPES)[number];
type Method = (typeof METHODS)[number];

interface LedgerRow {
  entry_id: string;
  occurred_at: string;
  entry_type: string;
  method: string | null;
  amount_paise: number | string | null;
  booking_id: string | null;
  booking_code: string | null;
  customer_name: string | null;
  court_name: string | null;
  actor_name: string | null;
  reference: string | null;
  note: string | null;
  status: string | null;
}

function label(value: string | null): string {
  if (!value) return ' - ';
  return value.replace(/_/g, ' ');
}

function amountClass(value: number): string {
  if (value > 0) return 'text-primary';
  if (value < 0) return 'text-destructive';
  return 'text-muted-foreground';
}

function signed(value: number): string {
  if (value === 0) return formatPaiseToRupees(0);
  return `${value > 0 ? '+' : '-'}${formatPaiseToRupees(Math.abs(value))}`;
}

function friendlyRpcError(message: string | null | undefined): string {
  const text = (message || '').toLowerCase();
  if (text.includes('could not find the function') || text.includes('schema cache')) {
    return 'The finance database migration is not applied to this environment.';
  }
  if (text.includes('permission_denied')) {
    return 'Your role needs View finance to read the ledger. Ask the venue owner to grant it.';
  }
  if (text.includes('not_authorized')) return 'You are not authorized for this venue.';
  return 'The ledger could not be loaded. Refresh and retry.';
}

const selectClass =
  'mt-1 h-11 w-full rounded-xl border border-input bg-background px-3 text-sm text-foreground shadow-sm focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35';

export default async function VenueLedgerPage({
  params,
  searchParams,
}: {
  params: Promise<{ venueId: string }>;
  searchParams: Promise<{ from?: string; to?: string; type?: string; method?: string; limit?: string }>;
}) {
  const { venueId } = await params;
  const search = await searchParams;
  await requireVenueAccess(venueId, `/owner/venues/${venueId}/finance/ledger`);

  const today = todayInIst();
  const from = typeof search.from === 'string' && isValidIsoDate(search.from) ? search.from : shiftIsoDate(today, -30);
  const to = typeof search.to === 'string' && isValidIsoDate(search.to) ? search.to : today;
  const type: EntryType = ENTRY_TYPES.includes(search.type as EntryType) ? (search.type as EntryType) : 'all';
  const method: Method = METHODS.includes(search.method as Method) ? (search.method as Method) : 'all';
  const requestedLimit = Number(search.limit);
  const limit = Number.isFinite(requestedLimit) ? Math.min(1000, Math.max(1, Math.round(requestedLimit))) : 200;

  const supabase = await supabaseServerReadClient();
  const permissionRes = await supabase.rpc('has_venue_permission', {
    p_venue_id: venueId,
    p_permission: 'view_finance',
  });

  const permissionError = permissionRes.error?.message || null;
  const canViewFinance = permissionRes.data === true;

  let rows: LedgerRow[] = [];
  let ledgerError: string | null = null;
  if (!permissionError && canViewFinance) {
    const result = await supabase.rpc('list_venue_ledger', {
      p_venue_id: venueId,
      p_from: from,
      p_to: to,
      p_entry_type: type === 'all' ? null : type,
      p_method: method === 'all' ? null : method,
      p_limit: limit,
    });
    if (result.error) ledgerError = result.error.message;
    else rows = (result.data as LedgerRow[] | null) ?? [];
  }

  const totalIn = rows.reduce((sum, row) => {
    const value = Number(row.amount_paise || 0);
    return value > 0 ? sum + value : sum;
  }, 0);
  const totalOut = rows.reduce((sum, row) => {
    const value = Number(row.amount_paise || 0);
    return value < 0 ? sum + Math.abs(value) : sum;
  }, 0);

  const exportHref = `/api/owner/reports/export?venue_id=${venueId}&from=${from}&to=${to}&type=unified_ledger`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link
            href={`/owner/venues/${venueId}/finance`}
            className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary"
          >
            <ArrowLeft className="size-3.5" aria-hidden /> Money overview
          </Link>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground">Transaction ledger</h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
            Every collection, online capture, refund, expense and cash handover for this venue. Negative amounts are money
            out. Rows are read-only.
          </p>
        </div>
        <ButtonLink href={exportHref} variant="outline" className="h-11">
          <Download /> Download CSV
        </ButtonLink>
      </div>

      <form method="get" className="grid gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        <div>
          <Label htmlFor="ledger-from">From</Label>
          <Input id="ledger-from" name="from" type="date" defaultValue={from} max={today} className="mt-1" />
        </div>
        <div>
          <Label htmlFor="ledger-to">To</Label>
          <Input id="ledger-to" name="to" type="date" defaultValue={to} max={today} className="mt-1" />
        </div>
        <div>
          <Label htmlFor="ledger-type">Type</Label>
          <select id="ledger-type" name="type" defaultValue={type} className={selectClass}>
            {ENTRY_TYPES.map((value) => (
              <option key={value} value={value}>
                {value === 'all' ? 'All types' : label(value)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="ledger-method">Method</Label>
          <select id="ledger-method" name="method" defaultValue={method} className={selectClass}>
            {METHODS.map((value) => (
              <option key={value} value={value}>
                {value === 'all' ? 'All methods' : label(value)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-end gap-2">
          <input type="hidden" name="limit" value={String(limit)} />
          <Button type="submit" variant="outline" className="h-11 w-full">
            Apply
          </Button>
        </div>
      </form>

      {permissionError ? (
        <CashNotice tone="error" title="Finance permission check could not run">
          {friendlyRpcError(permissionError)}
        </CashNotice>
      ) : !canViewFinance ? (
        <CashNotice tone="warning" title="Finance permission required">
          Your role needs <strong>View finance</strong> to read the ledger. Ask the venue owner to grant it.
        </CashNotice>
      ) : ledgerError ? (
        <CashNotice tone="error" title="Ledger could not be loaded">
          {friendlyRpcError(ledgerError)}
        </CashNotice>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Money in</p>
              <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-primary">{formatPaiseToRupees(totalIn)}</p>
            </div>
            <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Money out</p>
              <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-destructive">{formatPaiseToRupees(totalOut)}</p>
            </div>
            <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Net</p>
              <p className={`mt-2 font-display text-2xl font-semibold tabular-nums ${amountClass(totalIn - totalOut)}`}>
                {signed(totalIn - totalOut)}
              </p>
            </div>
          </div>

          <CashCard
            title="Entries"
            description={`${rows.length} row${rows.length === 1 ? '' : 's'} from ${formatDayMonthYear(from)} to ${formatDayMonthYear(to)}. Limit ${limit}.`}
          >
            {rows.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-xs text-muted-foreground">
                No ledger entries match these filters.
              </p>
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[960px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                        <th className="px-2 py-2 font-semibold">When</th>
                        <th className="px-2 py-2 font-semibold">Type</th>
                        <th className="px-2 py-2 font-semibold">Method</th>
                        <th className="px-2 py-2 text-right font-semibold">Amount</th>
                        <th className="px-2 py-2 font-semibold">Booking</th>
                        <th className="px-2 py-2 font-semibold">Customer</th>
                        <th className="px-2 py-2 font-semibold">Court</th>
                        <th className="px-2 py-2 font-semibold">Actor</th>
                        <th className="px-2 py-2 font-semibold">Reference</th>
                        <th className="px-2 py-2 font-semibold">Note</th>
                        <th className="px-2 py-2 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => {
                        const value = Number(row.amount_paise || 0);
                        return (
                          <tr key={row.entry_id} className="border-b border-border/70 align-top last:border-0">
                            <td className="px-2 py-2 whitespace-nowrap text-muted-foreground">{formatIstDateTime(row.occurred_at)}</td>
                            <td className="px-2 py-2 capitalize text-foreground">{label(row.entry_type)}</td>
                            <td className="px-2 py-2 text-muted-foreground">{label(row.method)}</td>
                            <td className={`px-2 py-2 text-right font-bold tabular-nums ${amountClass(value)}`}>{signed(value)}</td>
                            <td className="px-2 py-2 font-mono text-primary">{row.booking_code || ' - '}</td>
                            <td className="px-2 py-2 text-foreground">{row.customer_name || ' - '}</td>
                            <td className="px-2 py-2 text-muted-foreground">{row.court_name || ' - '}</td>
                            <td className="px-2 py-2 text-muted-foreground">{row.actor_name || ' - '}</td>
                            <td className="px-2 py-2 text-muted-foreground">{row.reference || ' - '}</td>
                            <td className="px-2 py-2 text-muted-foreground">{row.note || ' - '}</td>
                            <td className="px-2 py-2 text-muted-foreground">{label(row.status)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <ul className="space-y-3 md:hidden">
                  {rows.map((row) => {
                    const value = Number(row.amount_paise || 0);
                    return (
                      <li key={row.entry_id} className="rounded-xl border border-border bg-background/60 p-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant="outline" className="normal-case tracking-normal">{label(row.entry_type)}</Badge>
                              <span className="text-[10px] text-muted-foreground">{label(row.method)}</span>
                            </div>
                            <p className="mt-1 text-[11px] text-muted-foreground">{formatIstDateTime(row.occurred_at)}</p>
                            {row.booking_code && (
                              <p className="mt-1 font-mono text-[11px] font-semibold text-primary">{row.booking_code}</p>
                            )}
                            {row.customer_name && <p className="mt-0.5 text-xs font-semibold text-foreground">{row.customer_name}</p>}
                          </div>
                          <span className={`shrink-0 font-display text-base font-bold tabular-nums ${amountClass(value)}`}>
                            {signed(value)}
                          </span>
                        </div>
                        <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[10px]">
                          {row.court_name && (
                            <div>
                              <dt className="text-muted-foreground">Court</dt>
                              <dd className="text-foreground">{row.court_name}</dd>
                            </div>
                          )}
                          {row.actor_name && (
                            <div>
                              <dt className="text-muted-foreground">Actor</dt>
                              <dd className="text-foreground">{row.actor_name}</dd>
                            </div>
                          )}
                          {row.reference && (
                            <div className="col-span-2">
                              <dt className="text-muted-foreground">Reference</dt>
                              <dd className="break-all text-foreground">{row.reference}</dd>
                            </div>
                          )}
                          {row.note && (
                            <div className="col-span-2">
                              <dt className="text-muted-foreground">Note</dt>
                              <dd className="text-foreground">{row.note}</dd>
                            </div>
                          )}
                          <div>
                            <dt className="text-muted-foreground">Status</dt>
                            <dd className="capitalize text-foreground">{label(row.status)}</dd>
                          </div>
                        </dl>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </CashCard>
        </>
      )}
    </div>
  );
}

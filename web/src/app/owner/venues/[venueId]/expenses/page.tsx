import Link from 'next/link';
import { Download } from 'lucide-react';
import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { CashCard, CashNotice } from '@/components/owner/cash/cash-ui';
import { DeleteExpenseButton, ExpenseManager } from '@/components/owner/finance/ExpenseManager';
import { formatDayMonthYear, isValidIsoDate, todayInIst } from '@/lib/cash/date';
import { formatPaiseToRupees } from '@/lib/booking/pricing';
import { EXPENSE_PAID_VIA_LABELS, type ExpensePaidVia } from '@/lib/finance/expense-options';

export const metadata = { title: 'Expenses' };
export const dynamic = 'force-dynamic';

interface ExpenseRow {
  id: string;
  spent_on: string;
  category: string;
  description: string | null;
  amount_paise: number | string | null;
  paid_via: string | null;
  vendor_name: string | null;
  reference_number: string | null;
  receipt_url: string | null;
}

function methodLabel(value: string | null): string {
  if (!value) return 'Not recorded';
  return EXPENSE_PAID_VIA_LABELS[value as ExpensePaidVia] ?? value.replace(/_/g, ' ');
}

export default async function VenueExpensesPage({
  params,
  searchParams,
}: {
  params: Promise<{ venueId: string }>;
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { venueId } = await params;
  const search = await searchParams;
  const { role } = await requireVenueAccess(venueId, `/owner/venues/${venueId}/expenses`);

  const today = todayInIst();
  const from = typeof search.from === 'string' && isValidIsoDate(search.from) ? search.from : `${today.slice(0, 7)}-01`;
  const to = typeof search.to === 'string' && isValidIsoDate(search.to) ? search.to : today;

  const supabase = await supabaseServerReadClient();
  const { data, error } = await supabase
    .from('expenses')
    .select('id, spent_on, category, description, amount_paise, paid_via, vendor_name, reference_number, receipt_url')
    .eq('venue_id', venueId)
    .gte('spent_on', from)
    .lte('spent_on', to)
    .order('spent_on', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(500);

  const expenses = ((data as ExpenseRow[] | null) ?? []);
  const canManage = role === 'owner' || role === 'manager';

  const totalPaise = expenses.reduce((sum, expense) => sum + Number(expense.amount_paise || 0), 0);

  const categoryTotals = new Map<string, number>();
  const methodTotals = new Map<string, number>();
  for (const expense of expenses) {
    const amount = Number(expense.amount_paise || 0);
    categoryTotals.set(expense.category, (categoryTotals.get(expense.category) ?? 0) + amount);
    const method = expense.paid_via || 'unknown';
    methodTotals.set(method, (methodTotals.get(method) ?? 0) + amount);
  }
  const categories = [...categoryTotals.entries()].sort((a, b) => b[1] - a[1]);
  const methods = [...methodTotals.entries()].sort((a, b) => b[1] - a[1]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">Expenses</h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
            Record venue costs and reconcile the drawer. Expenses are operating records, not a bank settlement.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href={`/owner/venues/${venueId}/finance`} variant="outline" className="h-11">
            Money overview
          </ButtonLink>
          <ButtonLink
            href={`/api/owner/reports/export?venue_id=${venueId}&from=${from}&to=${to}&type=expenses`}
            variant="outline"
            className="h-11"
          >
            <Download /> Export CSV
          </ButtonLink>
        </div>
      </div>

      {canManage ? (
        <ExpenseManager venueId={venueId} today={today} />
      ) : (
        <CashNotice tone="info" title="Expense entry is read-only for your role">
          Only an owner or manager can add or delete expenses. You can still review the recorded costs below.
        </CashNotice>
      )}

      <form method="get" className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm">
        <div>
          <Label htmlFor="expense-from">From</Label>
          <Input id="expense-from" name="from" type="date" defaultValue={from} max={today} className="mt-1 w-full sm:w-44" />
        </div>
        <div>
          <Label htmlFor="expense-to">To</Label>
          <Input id="expense-to" name="to" type="date" defaultValue={to} max={today} className="mt-1 w-full sm:w-44" />
        </div>
        <Button type="submit" variant="outline" className="h-11">
          Apply range
        </Button>
        <p className="ml-auto text-[10px] text-muted-foreground">
          {formatDayMonthYear(from)} to {formatDayMonthYear(to)} · Asia/Kolkata
        </p>
      </form>

      {error ? (
        <CashNotice tone="error" title="Expenses could not be loaded">
          The expense rows could not be read. Refresh and retry.
        </CashNotice>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <div className="rounded-lg border border-border bg-card p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Total in range</p>
              <p className="mt-3 font-display text-3xl font-semibold leading-none tabular-nums text-foreground">
                {formatPaiseToRupees(totalPaise)}
              </p>
              <p className="mt-3 text-xs text-muted-foreground">
                {expenses.length} expense{expenses.length === 1 ? '' : 's'}
              </p>
            </div>
            <CashCard title="By category" className="sm:col-span-1 xl:col-span-2">
              {categories.length === 0 ? (
                <p className="text-xs text-muted-foreground">No expenses in this range.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {categories.map(([category, amount]) => (
                    <li key={category} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                      <span className="min-w-0 truncate text-xs font-medium text-foreground">{category}</span>
                      <span className="shrink-0 text-xs font-bold tabular-nums text-foreground">{formatPaiseToRupees(amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CashCard>
          </div>

          <CashCard title="Paid via" description="Cash expenses reduce the expected drawer total.">
            {methods.length === 0 ? (
              <p className="text-xs text-muted-foreground">No payment methods recorded in this range.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {methods.map(([method, amount]) => (
                  <Badge key={method} variant="outline" className="normal-case tracking-normal">
                    {methodLabel(method)} · {formatPaiseToRupees(amount)}
                  </Badge>
                ))}
              </div>
            )}
          </CashCard>

          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            <ul className="divide-y divide-border">
              {expenses.map((expense) => (
                <li key={expense.id} className="flex items-start justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-foreground">{expense.category}</p>
                      <Badge variant="outline" className="normal-case tracking-normal">{methodLabel(expense.paid_via)}</Badge>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                      {formatDayMonthYear(expense.spent_on)}
                      {expense.vendor_name ? ` · ${expense.vendor_name}` : ''}
                      {expense.reference_number ? ` · ${expense.reference_number}` : ''}
                    </p>
                    {expense.description && (
                      <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{expense.description}</p>
                    )}
                    {expense.receipt_url && (
                      <Link
                        href={expense.receipt_url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex text-[10px] font-semibold text-primary underline-offset-4 hover:underline"
                      >
                        Open receipt
                      </Link>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-sm font-bold tabular-nums text-foreground">
                      {formatPaiseToRupees(Number(expense.amount_paise || 0))}
                    </span>
                    {canManage && <DeleteExpenseButton venueId={venueId} expenseId={expense.id} />}
                  </div>
                </li>
              ))}
              {expenses.length === 0 && (
                <li className="px-4 py-10 text-center text-xs text-muted-foreground">No expenses recorded in this range.</li>
              )}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}

import { formatCount, formatInr, formatIstDate, formatIstTime, titleCaseToken } from './report-format';
import { EmptyState, TableShell } from './report-ui';
import type {
  ExpenseBreakdownRow,
  OwnerReport,
  ReportBookingRow,
  StatusBreakdownRow,
} from './owner-report-data';

export function BookingDetailTable({
  rows,
  courtNames,
}: {
  rows: ReportBookingRow[];
  courtNames: Record<string, string>;
}) {
  if (rows.length === 0) {
    return <EmptyState title="No bookings in this period" description="The table is built directly from venue bookings; there are no rows to show." />;
  }

  return (
    <TableShell caption="Exact booking rows for the selected period, displayed in Asia/Kolkata" className="border-0">
      <thead className="bg-muted/40 text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
        <tr>
          <th scope="col" className="px-3 py-2 font-black">Date (IST)</th>
          <th scope="col" className="px-3 py-2 font-black">Time</th>
          <th scope="col" className="px-3 py-2 font-black">Booking</th>
          <th scope="col" className="px-3 py-2 font-black">Resource</th>
          <th scope="col" className="px-3 py-2 font-black">Status</th>
          <th scope="col" className="px-3 py-2 font-black">Payment</th>
          <th scope="col" className="px-3 py-2 font-black">Source</th>
          <th scope="col" className="px-3 py-2 text-right font-black">Gross</th>
          <th scope="col" className="px-3 py-2 text-right font-black">Collected</th>
          <th scope="col" className="px-3 py-2 text-right font-black">Outstanding</th>
          <th scope="col" className="px-3 py-2 font-black">In revenue</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {rows.map((row) => (
          <tr key={row.id} className={row.included ? undefined : 'text-muted-foreground'}>
            <th scope="row" className="whitespace-nowrap px-3 py-2 font-semibold text-foreground">
              {formatIstDate(row.starts_at)}
            </th>
            <td className="whitespace-nowrap px-3 py-2 tabular-nums">
              {formatIstTime(row.starts_at)} - {formatIstTime(row.ends_at)}
            </td>
            <td className="whitespace-nowrap px-3 py-2 font-mono text-[10px] font-bold text-primary">
              {row.public_code || row.id.slice(0, 8)}
            </td>
            <td className="whitespace-nowrap px-3 py-2">{row.court_id ? courtNames[row.court_id] || 'Unknown resource' : 'Unassigned'}</td>
            <td className="whitespace-nowrap px-3 py-2">{titleCaseToken(row.status)}</td>
            <td className="whitespace-nowrap px-3 py-2">{titleCaseToken(row.payment_status)}</td>
            <td className="whitespace-nowrap px-3 py-2">{titleCaseToken(row.booking_source)}</td>
            <td className="px-3 py-2 text-right tabular-nums">{formatInr(row.grossPaise, 2)}</td>
            <td className="px-3 py-2 text-right tabular-nums">{formatInr(row.collectedPaise, 2)}</td>
            <td className="px-3 py-2 text-right tabular-nums">{formatInr(row.outstandingPaise, 2)}</td>
            <td className="whitespace-nowrap px-3 py-2">
              <span className="rounded-full border border-border px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.1em]">
                {row.included ? 'Yes' : 'No'}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </TableShell>
  );
}

export function StatusBreakdownTable({ rows }: { rows: StatusBreakdownRow[] }) {
  if (rows.length === 0) {
    return <EmptyState title="No status data" description="Booking status counts appear when the period contains bookings." />;
  }
  return (
    <TableShell caption="Booking counts and values by state; cancelled and no-show rows are not included in gross booking value">
      <thead className="bg-muted/40 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
        <tr>
          <th scope="col" className="px-3 py-2 font-black">State</th>
          <th scope="col" className="px-3 py-2 text-right font-black">Bookings</th>
          <th scope="col" className="px-3 py-2 text-right font-black">Gross value</th>
          <th scope="col" className="px-3 py-2 text-right font-black">Marked paid</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {rows.map((row) => (
          <tr key={row.status}>
            <th scope="row" className="px-3 py-2 font-semibold text-foreground">{row.label}</th>
            <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{formatCount(row.count)}</td>
            <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{formatInr(row.grossPaise, 2)}</td>
            <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{formatInr(row.collectedPaise, 2)}</td>
          </tr>
        ))}
      </tbody>
    </TableShell>
  );
}

export function ExpenseBreakdownTable({ rows }: { rows: ExpenseBreakdownRow[] }) {
  if (rows.length === 0) {
    return <EmptyState title="No expenses recorded" description="Expense entries with a spent_on date inside the period will appear here." />;
  }
  return (
    <TableShell caption="Recorded venue expenses by category">
      <thead className="bg-muted/40 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
        <tr>
          <th scope="col" className="px-3 py-2 font-black">Category</th>
          <th scope="col" className="px-3 py-2 text-right font-black">Entries</th>
          <th scope="col" className="px-3 py-2 text-right font-black">Amount</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {rows.map((row) => (
          <tr key={row.category}>
            <th scope="row" className="px-3 py-2 font-semibold text-foreground">{row.category}</th>
            <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{formatCount(row.count)}</td>
            <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{formatInr(row.amountPaise, 2)}</td>
          </tr>
        ))}
      </tbody>
    </TableShell>
  );
}

export function RefundBreakdownTable({ report }: { report: OwnerReport }) {
  if (report.refundStatusBreakdown.length === 0) {
    return <p className="text-[11px] leading-relaxed text-muted-foreground">No refund records were found for bookings in this period.</p>;
  }
  return (
    <TableShell caption="Refund records linked to payments of bookings in this period">
      <thead className="bg-muted/40 text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
        <tr>
          <th scope="col" className="px-3 py-2 font-black">Refund state</th>
          <th scope="col" className="px-3 py-2 text-right font-black">Records</th>
          <th scope="col" className="px-3 py-2 text-right font-black">Amount</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {report.refundStatusBreakdown.map((row) => (
          <tr key={row.status}>
            <th scope="row" className="px-3 py-2 font-semibold text-foreground">{titleCaseToken(row.status)}</th>
            <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{formatCount(row.count)}</td>
            <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{formatInr(row.amountPaise, 2)}</td>
          </tr>
        ))}
      </tbody>
    </TableShell>
  );
}

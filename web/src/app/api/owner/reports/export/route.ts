import { supabaseServerActionClient, type SupabaseClient } from '@/lib/supabase/clients';
import { isServiceRoleConfigured, supabaseAdminClient } from '@/lib/supabase/admin';
import { clientKey, rateLimitAsync, retryAfterHeaders } from '@/lib/ratelimit';
import { shiftIsoDate } from '@/lib/cash/date';
import { fetchAllRows } from '@/components/reports/query-utils';
import { z } from 'zod';

export const runtime = 'nodejs';

const EXPORT_TYPES = [
  'bookings',
  'collections',
  'online_payments',
  'unified_ledger',
  'daily_closings',
  'cash_handovers',
  'expenses',
  'refunds_cancellations',
  'outstanding_dues',
  'settlements_partner_shares',
  'gst_tax_summary',
] as const;

type ExportType = (typeof EXPORT_TYPES)[number];

const query = z.object({
  venue_id: z.string().uuid(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  type: z.enum(EXPORT_TYPES).optional().default('bookings'),
});

interface CsvPayload {
  header: string[];
  rows: unknown[][];
}

function cell(value: unknown) {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function toCsv(payload: CsvPayload): string {
  const lines = [payload.header.map(cell).join(',')];
  for (const row of payload.rows) lines.push(row.map(cell).join(','));
  return `\ufeff${lines.join('\n')}`;
}

function inr(value: unknown): string {
  const amount = typeof value === 'number' ? value : Number(value);
  return (Number.isFinite(amount) ? amount / 100 : 0).toFixed(2);
}

function fail(message: string, status: number): Response {
  return new Response(message, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function auditExport(input: {
  actor: string;
  venueId: string;
  type: ExportType;
  from: string;
  to: string;
}): Promise<void> {
  if (!isServiceRoleConfigured()) return;
  try {
    const admin = supabaseAdminClient();
    await admin.from('audit_logs').insert({
      actor: input.actor,
      action: 'export.generated',
      entity: 'reports',
      entity_id: input.venueId,
      venue_id: input.venueId,
      metadata: { type: input.type, from: input.from, to: input.to },
    } as never);
  } catch {
    /* Auditing is best-effort when the service role is unavailable. */
  }
}

async function ledgerPayload(
  supabase: SupabaseClient,
  venueId: string,
  from: string,
  to: string,
  entryType: string | null
): Promise<CsvPayload | { error: string; status: number }> {
  const { data, error } = await supabase.rpc('list_venue_ledger', {
    p_venue_id: venueId,
    p_from: from,
    p_to: to,
    p_entry_type: entryType,
    p_method: null,
    p_limit: 1000,
  });
  if (error) {
    const denied = error.message.includes('permission_denied') || error.message.includes('not_authorized');
    return { error: denied ? 'Forbidden' : 'Export could not be prepared.', status: denied ? 403 : 500 };
  }
  const rows = (Array.isArray(data) ? data : []) as Array<Record<string, unknown>>;
  return {
    header: [
      'occurred_at',
      'entry_type',
      'method',
      'amount_inr',
      'booking_code',
      'customer_name',
      'court_name',
      'actor_name',
      'reference',
      'note',
      'status',
    ],
    rows: rows.map((row) => [
      row.occurred_at,
      row.entry_type,
      row.method,
      inr(row.amount_paise),
      row.booking_code,
      row.customer_name,
      row.court_name,
      row.actor_name,
      row.reference,
      row.note,
      row.status,
    ]),
  };
}

async function buildBookings(
  supabase: SupabaseClient,
  venueId: string,
  from: string,
  to: string
): Promise<CsvPayload | { error: string; status: number }> {
  const { data, error } = await supabase.rpc('export_venue_bookings', {
    p_venue_id: venueId,
    p_from: from,
    p_to: to,
  });
  if (error) {
    const denied = error.message.includes('permission_denied') || error.message.includes('not_authorized');
    return { error: denied ? 'Forbidden' : 'Export could not be prepared.', status: denied ? 403 : 500 };
  }

  const payload = (Array.isArray(data) ? data[0] : data) as { rows?: Array<Record<string, unknown>> } | null;
  const rows = payload?.rows || [];
  return {
    header: [
      'code',
      'customer_name',
      'customer_phone',
      'starts_at',
      'ends_at',
      'status',
      'payment_status',
      'payment_method',
      'source',
      'amount_inr',
      'total_inr',
    ],
    rows: rows.map((booking) => [
      booking.public_code,
      booking.customer_name,
      booking.customer_phone,
      booking.starts_at,
      booking.ends_at,
      booking.status,
      booking.payment_status,
      booking.payment_method,
      booking.booking_source,
      inr(booking.amount_paise),
      inr(booking.total_amount_paise),
    ]),
  };
}

async function buildDailyClosings(
  venueId: string,
  from: string,
  to: string
): Promise<CsvPayload | { error: string; status: number }> {
  if (!isServiceRoleConfigured()) {
    return { error: 'Daily closings require the service role to be configured.', status: 503 };
  }
  const admin = supabaseAdminClient();
  const { data, error } = await admin
    .from('daily_closings')
    .select('business_date, status, expected_cash_paise, actual_cash_paise, totals, submitted_at, approved_at')
    .eq('venue_id', venueId)
    .gte('business_date', from)
    .lte('business_date', to)
    .order('business_date', { ascending: false })
    .limit(1000);
  if (error) return { error: 'Daily closings could not be exported.', status: 500 };

  return {
    header: [
      'business_date',
      'status',
      'expected_cash_inr',
      'actual_cash_inr',
      'variance_inr',
      'cash_inr',
      'online_inr',
      'refunds_inr',
      'expenses_inr',
      'submitted_at',
      'approved_at',
    ],
    rows: ((data as Array<Record<string, unknown>> | null) ?? []).map((row) => {
      const totals = (row.totals && typeof row.totals === 'object' ? row.totals : {}) as Record<string, unknown>;
      const expected = Number(row.expected_cash_paise) || 0;
      const actual = Number(row.actual_cash_paise) || 0;
      return [
        row.business_date,
        row.status,
        inr(expected),
        inr(actual),
        inr(actual - expected),
        inr(totals.cash_collections_paise),
        inr(totals.online_captured_paise),
        inr(totals.refunds_paise),
        inr(totals.expenses_paise),
        row.submitted_at,
        row.approved_at,
      ];
    }),
  };
}

async function buildCashHandovers(
  supabase: SupabaseClient,
  venueId: string
): Promise<CsvPayload | { error: string; status: number }> {
  const { data, error } = await supabase.rpc('list_cash_handovers', {
    p_venue_id: venueId,
    p_limit: 200,
  });
  if (error) {
    const denied = error.message.includes('permission_denied') || error.message.includes('not_authorized');
    return { error: denied ? 'Forbidden' : 'Cash handovers could not be exported.', status: denied ? 403 : 500 };
  }
  const rows = ((data as Array<Record<string, unknown>> | null) ?? []);
  return {
    header: [
      'reference',
      'amount_inr',
      'status',
      'from_user_name',
      'to_user_name',
      'decided_by_name',
      'requested_at',
      'decided_at',
      'note',
    ],
    rows: rows.map((row) => [
      row.id,
      inr(row.amount_paise),
      row.status,
      row.from_user_name,
      row.to_user_name,
      row.decided_by_name,
      row.requested_at,
      row.decided_at,
      row.note,
    ]),
  };
}

async function buildExpenses(
  supabase: SupabaseClient,
  venueId: string,
  from: string,
  to: string
): Promise<CsvPayload | { error: string; status: number }> {
  const { data, error } = await supabase
    .from('expenses')
    .select('spent_on, category, amount_paise, paid_via, vendor_name, reference_number, description, created_at')
    .eq('venue_id', venueId)
    .gte('spent_on', from)
    .lte('spent_on', to)
    .order('spent_on', { ascending: false })
    .limit(1000);
  if (error) {
    const denied = error.message.includes('permission denied') || error.message.includes('permission_denied');
    return { error: denied ? 'Forbidden' : 'Expenses could not be exported.', status: denied ? 403 : 500 };
  }
  const rows = ((data as Array<Record<string, unknown>> | null) ?? []);
  return {
    header: ['spent_on', 'category', 'amount_inr', 'paid_via', 'vendor_name', 'reference_number', 'description', 'created_at'],
    rows: rows.map((row) => [
      row.spent_on,
      row.category,
      inr(row.amount_paise),
      row.paid_via,
      row.vendor_name,
      row.reference_number,
      row.description,
      row.created_at,
    ]),
  };
}

async function buildRefundsAndCancellations(
  supabase: SupabaseClient,
  venueId: string,
  fromIso: string,
  toExclusiveIso: string
): Promise<CsvPayload | { error: string; status: number }> {
  const [refundsRes, cancelledRes] = await Promise.all([
    supabase
      .from('refunds')
      .select(
        'id, amount_paise, status, reason, created_at, payments!inner(id, booking_id, bookings!inner(venue_id, public_code, customer_name, starts_at))'
      )
      .eq('payments.bookings.venue_id', venueId)
      .gte('created_at', fromIso)
      .lt('created_at', toExclusiveIso)
      .order('created_at', { ascending: false })
      .limit(1000),
    supabase
      .from('bookings')
      .select('public_code, customer_name, status, total_amount_paise, cancelled_at, starts_at')
      .eq('venue_id', venueId)
      .in('status', ['cancelled_by_customer', 'cancelled_by_venue', 'expired'])
      .gte('starts_at', fromIso)
      .lt('starts_at', toExclusiveIso)
      .order('starts_at', { ascending: false })
      .limit(1000),
  ]);

  if (refundsRes.error || cancelledRes.error) {
    return { error: 'Refunds and cancellations could not be exported.', status: 500 };
  }

  const rows: unknown[][] = [];

  for (const refund of (refundsRes.data as Array<Record<string, any>> | null) ?? []) {
    const payment = Array.isArray(refund.payments) ? refund.payments[0] : refund.payments;
    const booking = payment ? (Array.isArray(payment.bookings) ? payment.bookings[0] : payment.bookings) : null;
    rows.push([
      'refund',
      booking?.public_code ?? null,
      booking?.customer_name ?? null,
      inr(refund.amount_paise),
      refund.status,
      refund.reason,
      refund.created_at,
    ]);
  }

  for (const booking of (cancelledRes.data as Array<Record<string, any>> | null) ?? []) {
    rows.push([
      'cancelled_booking',
      booking.public_code,
      booking.customer_name,
      inr(booking.total_amount_paise),
      booking.status,
      null,
      booking.cancelled_at ?? booking.starts_at,
    ]);
  }

  return {
    header: ['record_type', 'booking_code', 'customer_name', 'amount_inr', 'status', 'reason', 'occurred_at'],
    rows,
  };
}

async function buildOutstanding(
  supabase: SupabaseClient,
  venueId: string,
  from: string,
  to: string
): Promise<CsvPayload | { error: string; status: number }> {
  const { data, error } = await supabase.rpc('list_venue_outstanding_bookings', {
    p_venue_id: venueId,
    p_from: from,
    p_to: to,
    p_limit: 500,
  });
  if (error) {
    const denied = error.message.includes('permission_denied') || error.message.includes('not_authorized');
    return { error: denied ? 'Forbidden' : 'Outstanding dues could not be exported.', status: denied ? 403 : 500 };
  }
  const rows = ((data as Array<Record<string, unknown>> | null) ?? []);
  return {
    header: [
      'booking_code',
      'customer_name',
      'customer_phone',
      'court_name',
      'starts_at',
      'ends_at',
      'status',
      'payment_status',
      'total_inr',
      'collected_inr',
      'outstanding_inr',
    ],
    rows: rows.map((row) => [
      row.booking_code,
      row.customer_name,
      row.customer_phone,
      row.court_name,
      row.starts_at,
      row.ends_at,
      row.status,
      row.payment_status,
      inr(row.total_paise),
      inr(row.collected_paise),
      inr(row.outstanding_paise),
    ]),
  };
}

async function buildPartnerShares(
  supabase: SupabaseClient,
  venueId: string,
  fromIso: string,
  toExclusiveIso: string
): Promise<CsvPayload | { error: string; status: number }> {
  const { data, error } = await supabase
    .from('partner_allocations')
    .select(
      'amount_paise, status, created_at, partners!inner(name, share_bps, venue_id), bookings!inner(public_code, customer_name, starts_at, total_amount_paise)'
    )
    .eq('partners.venue_id', venueId)
    .gte('bookings.starts_at', fromIso)
    .lt('bookings.starts_at', toExclusiveIso)
    .order('created_at', { ascending: false })
    .limit(1000);
  if (error) {
    return { error: 'Partner shares could not be exported.', status: 500 };
  }
  const rows = ((data as Array<Record<string, any>> | null) ?? []);
  return {
    header: [
      'partner_name',
      'share_bps',
      'booking_code',
      'customer_name',
      'booking_value_inr',
      'allocation_inr',
      'status',
      'calculated_at',
    ],
    rows: rows.map((row) => {
      const partner = Array.isArray(row.partners) ? row.partners[0] : row.partners;
      const booking = Array.isArray(row.bookings) ? row.bookings[0] : row.bookings;
      return [
        partner?.name ?? null,
        partner?.share_bps ?? null,
        booking?.public_code ?? null,
        booking?.customer_name ?? null,
        inr(booking?.total_amount_paise),
        inr(row.amount_paise),
        row.status,
        row.created_at,
      ];
    }),
  };
}

interface GstBookingRow {
  tax_paise: number | string | null;
  cgst_paise: number | string | null;
  sgst_paise: number | string | null;
  igst_paise: number | string | null;
  total_amount_paise: number | string | null;
  discount_paise: number | string | null;
  promotion_discount_paise: number | string | null;
}

async function buildGstSummary(
  supabase: SupabaseClient,
  venueId: string,
  from: string,
  to: string,
  fromIso: string,
  toExclusiveIso: string
): Promise<CsvPayload | { error: string; status: number }> {
  const bookingsRes = await fetchAllRows<GstBookingRow>((offset, limit) =>
    supabase
      .from('bookings')
      .select('tax_paise, cgst_paise, sgst_paise, igst_paise, total_amount_paise, discount_paise, promotion_discount_paise')
      .eq('venue_id', venueId)
      .in('status', ['confirmed', 'checked_in', 'completed'])
      .gte('starts_at', fromIso)
      .lt('starts_at', toExclusiveIso)
      .range(offset, offset + limit - 1)
  );
  if (bookingsRes.error) {
    return { error: 'GST summary could not be prepared.', status: 500 };
  }

  const totals = bookingsRes.rows.reduce(
    (acc, row) => {
      acc.tax += Number(row.tax_paise) || 0;
      acc.cgst += Number(row.cgst_paise) || 0;
      acc.sgst += Number(row.sgst_paise) || 0;
      acc.igst += Number(row.igst_paise) || 0;
      acc.bookingValue += Number(row.total_amount_paise) || 0;
      acc.discounts += Number(row.discount_paise) || 0;
      acc.promotionDiscounts += Number(row.promotion_discount_paise) || 0;
      return acc;
    },
    { tax: 0, cgst: 0, sgst: 0, igst: 0, bookingValue: 0, discounts: 0, promotionDiscounts: 0 }
  );

  const overviewRes = await supabase.rpc('venue_financial_overview', {
    p_venue_id: venueId,
    p_from: from,
    p_to: to,
  });
  if (overviewRes.error) {
    return { error: 'GST summary could not be prepared.', status: 500 };
  }
  const overview = (overviewRes.data ?? {}) as Record<string, unknown>;

  return {
    header: [
      'from',
      'to',
      'gst_enabled',
      'gst_rate_bps',
      'booking_value_inr',
      'discounts_inr',
      'promotion_discounts_inr',
      'recorded_tax_inr',
      'cgst_inr',
      'sgst_inr',
      'igst_inr',
      'estimated_tax_inr',
      'collected_inr',
      'refunds_inr',
      'expenses_inr',
      'net_operating_inr',
    ],
    rows: [
      [
        from,
        to,
        overview.gst_enabled ? 'yes' : 'no',
        overview.gst_rate_bps ?? 0,
        inr(totals.bookingValue),
        inr(totals.discounts),
        inr(totals.promotionDiscounts),
        inr(totals.tax + totals.cgst + totals.sgst + totals.igst),
        inr(totals.cgst),
        inr(totals.sgst),
        inr(totals.igst),
        inr(overview.estimated_tax_paise),
        inr(overview.collected_total_paise),
        inr(overview.refunds_paise),
        inr(overview.expenses_paise),
        inr(overview.net_operating_paise),
      ],
    ],
  };
}

async function buildPayload(
  supabase: SupabaseClient,
  type: ExportType,
  venueId: string,
  from: string,
  to: string
): Promise<CsvPayload | { error: string; status: number }> {
  const fromIso = `${from}T00:00:00+05:30`;
  const toExclusiveIso = `${shiftIsoDate(to, 1)}T00:00:00+05:30`;

  switch (type) {
    case 'bookings':
      return buildBookings(supabase, venueId, from, to);
    case 'collections':
      return ledgerPayload(supabase, venueId, from, to, 'collection');
    case 'online_payments':
      return ledgerPayload(supabase, venueId, from, to, 'online_payment');
    case 'unified_ledger':
      return ledgerPayload(supabase, venueId, from, to, null);
    case 'daily_closings':
      return buildDailyClosings(venueId, from, to);
    case 'cash_handovers':
      return buildCashHandovers(supabase, venueId);
    case 'expenses':
      return buildExpenses(supabase, venueId, from, to);
    case 'refunds_cancellations':
      return buildRefundsAndCancellations(supabase, venueId, fromIso, toExclusiveIso);
    case 'outstanding_dues':
      return buildOutstanding(supabase, venueId, from, to);
    case 'settlements_partner_shares':
      return buildPartnerShares(supabase, venueId, fromIso, toExclusiveIso);
    case 'gst_tax_summary':
      return buildGstSummary(supabase, venueId, from, to, fromIso, toExclusiveIso);
    default: {
      const exhaustive: never = type;
      return { error: `Unknown export type ${String(exhaustive)}.`, status: 400 };
    }
  }
}

export async function GET(req: Request) {
  const supabase = await supabaseServerActionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return new Response('Unauthorized', { status: 401 });

  const parsed = query.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) return new Response('Invalid query', { status: 400 });
  const { venue_id, from, to, type } = parsed.data;

  const [exportRes, financeRes] = await Promise.all([
    supabase.rpc('has_venue_permission', { p_venue_id: venue_id, p_permission: 'export_data' }),
    supabase.rpc('has_venue_permission', { p_venue_id: venue_id, p_permission: 'view_finance' }),
  ]);
  if (exportRes.error && financeRes.error) {
    return new Response('Export could not be prepared.', { status: 500 });
  }
  if (exportRes.data !== true && financeRes.data !== true) {
    return new Response('Forbidden', { status: 403 });
  }

  const limited = await rateLimitAsync(clientKey(req, 'report-export'), 30, 60_000);
  if (!limited.ok) {
    return new Response('Too many export requests.', {
      status: 429,
      headers: { ...retryAfterHeaders(limited), 'Cache-Control': 'no-store' },
    });
  }

  const payload = await buildPayload(supabase, type, venue_id, from, to);
  if ('error' in payload) return fail(payload.error, payload.status);

  await auditExport({ actor: auth.user.id, venueId: venue_id, type, from, to });

  return new Response(toCsv(payload), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="turfly-${type}-${from}-${to}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}

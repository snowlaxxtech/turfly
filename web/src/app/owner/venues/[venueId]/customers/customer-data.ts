export interface CustomerBookingInput {
  customer_name?: string | null;
  customer_phone?: string | null;
  customer_email?: string | null;
  starts_at?: string | null;
  total_amount_paise?: number | string | null;
  status?: string | null;
  public_code?: string | null;
}

export interface CustomerSummary {
  key: string;
  name: string;
  phone: string | null;
  email: string | null;
  bookings: number;
  spendPaise: number;
  lastVisit: string;
  latestBookingCode: string | null;
  reviewOptOut?: boolean;
}

const CANCELLED_STATUSES = new Set(['cancelled_by_customer', 'cancelled_by_venue', 'expired']);

export function normalizeCustomerPhone(raw: string | null | undefined): string | null {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return null;
  if (digits.length === 10 && /^[6-9]/.test(digits)) return `+91${digits}`;
  if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits.slice(1))) {
    return `+91${digits.slice(1)}`;
  }
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits.slice(2))) {
    return `+${digits}`;
  }
  if (digits.length >= 8 && digits.length <= 15) return `+${digits}`;
  return null;
}

export function maskCustomerPhone(raw: string | null | undefined): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return 'No phone';
  return `******${digits.slice(-4)}`;
}

function safeAmount(value: number | string | null | undefined): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : 0;
}

function cleanName(value: string | null | undefined): string {
  return (value || '').replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, 120);
}

export function aggregateCustomers(bookings: CustomerBookingInput[]): CustomerSummary[] {
  const map = new Map<string, CustomerSummary>();

  for (const booking of bookings) {
    const status = String(booking.status || '');
    if (CANCELLED_STATUSES.has(status)) continue;

    const name = cleanName(booking.customer_name) || 'Guest';
    const phone = normalizeCustomerPhone(booking.customer_phone);
    const key = phone || `name:${name.toLowerCase()}`;
    const startsAt = typeof booking.starts_at === 'string' ? booking.starts_at : '';
    const existing = map.get(key);

    if (!existing) {
      map.set(key, {
        key,
        name,
        phone,
        email: booking.customer_email || null,
        bookings: 1,
        spendPaise: safeAmount(booking.total_amount_paise),
        lastVisit: startsAt,
        latestBookingCode: booking.public_code || null,
      });
      continue;
    }

    existing.bookings += 1;
    existing.spendPaise += safeAmount(booking.total_amount_paise);
    if (startsAt && (!existing.lastVisit || startsAt > existing.lastVisit)) {
      existing.lastVisit = startsAt;
      existing.name = name;
      existing.email = booking.customer_email || existing.email;
      existing.latestBookingCode = booking.public_code || existing.latestBookingCode;
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    if (a.lastVisit !== b.lastVisit) return a.lastVisit < b.lastVisit ? 1 : -1;
    return a.name.localeCompare(b.name);
  });
}

export function filterCustomers(customers: CustomerSummary[], query: string): CustomerSummary[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return customers;
  const digits = needle.replace(/\D/g, '');
  return customers.filter((customer) => {
    if (customer.name.toLowerCase().includes(needle)) return true;
    if (customer.email?.toLowerCase().includes(needle)) return true;
    if (!digits) return false;
    return (customer.phone || '').replace(/\D/g, '').includes(digits);
  });
}

export function csvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function customersToCsv(customers: CustomerSummary[]): string {
  const header = [
    'customer_name',
    'customer_phone',
    'customer_email',
    'bookings',
    'spend_inr',
    'last_visit',
    'latest_booking_code',
    'review_opt_out',
  ];
  const lines = [header.join(',')];
  for (const customer of customers) {
    lines.push(
      [
        csvCell(customer.name),
        csvCell(customer.phone),
        csvCell(customer.email),
        csvCell(customer.bookings),
        csvCell((customer.spendPaise / 100).toFixed(2)),
        csvCell(customer.lastVisit),
        csvCell(customer.latestBookingCode),
        csvCell(customer.reviewOptOut ? 'yes' : 'no'),
      ].join(',')
    );
  }
  return lines.join('\n');
}

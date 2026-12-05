import { describe, expect, it } from 'vitest';
import {
  aggregateCustomers,
  customersToCsv,
  filterCustomers,
  normalizeCustomerPhone,
} from './customer-data';

describe('normalizeCustomerPhone', () => {
  it('normalizes Indian mobile numbers to E.164', () => {
    expect(normalizeCustomerPhone('98765 43210')).toBe('+919876543210');
    expect(normalizeCustomerPhone('09876543210')).toBe('+919876543210');
    expect(normalizeCustomerPhone('+91 98765 43210')).toBe('+919876543210');
  });

  it('rejects empty values', () => {
    expect(normalizeCustomerPhone('')).toBeNull();
    expect(normalizeCustomerPhone(null)).toBeNull();
  });
});

describe('aggregateCustomers', () => {
  it('groups by phone, excludes cancelled bookings and keeps the latest visit', () => {
    const customers = aggregateCustomers([
      {
        customer_name: 'Rahul Sharma',
        customer_phone: '9876543210',
        starts_at: '2026-11-01T10:00:00+05:30',
        total_amount_paise: 80000,
        status: 'completed',
        public_code: 'TRF-AAA111',
      },
      {
        customer_name: 'Rahul Sharma',
        customer_phone: '+91 98765 43210',
        starts_at: '2026-11-10T18:00:00+05:30',
        total_amount_paise: 90000,
        status: 'confirmed',
        public_code: 'TRF-BBB222',
      },
      {
        customer_name: 'Rahul Sharma',
        customer_phone: '9876543210',
        starts_at: '2026-11-12T18:00:00+05:30',
        total_amount_paise: 50000,
        status: 'cancelled_by_customer',
        public_code: 'TRF-CCC333',
      },
    ]);

    expect(customers).toHaveLength(1);
    expect(customers[0].bookings).toBe(2);
    expect(customers[0].spendPaise).toBe(170000);
    expect(customers[0].lastVisit).toBe('2026-11-10T18:00:00+05:30');
    expect(customers[0].latestBookingCode).toBe('TRF-BBB222');
  });

  it('falls back to a name key when no phone exists', () => {
    const customers = aggregateCustomers([
      {
        customer_name: 'Walk In',
        customer_phone: '',
        starts_at: '2026-11-01T10:00:00+05:30',
        total_amount_paise: 50000,
        status: 'completed',
      },
    ]);
    expect(customers[0].key).toBe('name:walk in');
  });
});

describe('filterCustomers', () => {
  const customers = aggregateCustomers([
    {
      customer_name: 'Priya Patil',
      customer_phone: '9876543210',
      starts_at: '2026-11-01T10:00:00+05:30',
      total_amount_paise: 80000,
      status: 'completed',
      public_code: 'TRF-AAA111',
    },
  ]);

  it('matches by name and phone digits', () => {
    expect(filterCustomers(customers, 'priya')).toHaveLength(1);
    expect(filterCustomers(customers, '43210')).toHaveLength(1);
    expect(filterCustomers(customers, 'zzz')).toHaveLength(0);
  });
});

describe('customersToCsv', () => {
  it('escapes formula-like values and includes the review opt-out column', () => {
    const csv = customersToCsv([
      {
        key: '+919876543210',
        name: '=HYPERLINK("bad")',
        phone: '+919876543210',
        email: null,
        bookings: 1,
        spendPaise: 80000,
        lastVisit: '2026-11-01T10:00:00+05:30',
        latestBookingCode: 'TRF-AAA111',
        reviewOptOut: true,
      },
    ]);
    const lines = csv.split('\n');
    expect(lines[0]).toContain('review_opt_out');
    expect(lines[1]).toContain("'=HYPERLINK");
    expect(lines[1]).toContain(',yes');
  });
});

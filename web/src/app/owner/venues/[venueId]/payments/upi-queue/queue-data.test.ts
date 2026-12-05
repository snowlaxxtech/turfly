import { describe, expect, it } from 'vitest';
import { isPendingManualUpi, maskCustomerPhone, toPendingUpiRow } from './queue-data';

describe('isPendingManualUpi', () => {
  it('accepts only pending upi_qr created payments', () => {
    expect(
      isPendingManualUpi({
        id: 'p1',
        provider: 'upi_qr',
        status: 'created',
        verification_status: 'pending',
      })
    ).toBe(true);
    expect(
      isPendingManualUpi({
        id: 'p1',
        provider: 'upi_qr',
        status: 'captured',
        verification_status: 'verified',
      })
    ).toBe(false);
    expect(
      isPendingManualUpi({
        id: 'p1',
        provider: 'cashfree',
        status: 'created',
        verification_status: 'pending',
      })
    ).toBe(false);
  });
});

describe('maskCustomerPhone', () => {
  it('keeps only the last four digits', () => {
    expect(maskCustomerPhone('+91 98765 43210')).toBe('******3210');
    expect(maskCustomerPhone(null)).toBe('No phone');
  });
});

describe('toPendingUpiRow', () => {
  it('builds a safe queue row with masked phone', () => {
    const row = toPendingUpiRow(
      {
        id: 'payment-1',
        amount_paise: 80000,
        provider_order_id: 'TFUPIABC123',
        created_at: '2026-11-12T10:00:00+05:30',
        expires_at: '2026-11-12T10:15:00+05:30',
      },
      {
        id: 'booking-1',
        public_code: 'TRF-ABC123',
        customer_name: 'Rahul Sharma',
        customer_phone: '9876543210',
        venue_id: 'venue-1',
      }
    );

    expect(row.amountPaise).toBe(80000);
    expect(row.bookingCode).toBe('TRF-ABC123');
    expect(row.customerPhoneMasked).toBe('******3210');
    expect(row.reference).toBe('TFUPIABC123');
  });
});

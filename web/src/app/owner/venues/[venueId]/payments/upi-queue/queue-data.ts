export interface PendingUpiPaymentInput {
  id: string;
  amount_paise?: number | string | null;
  provider_order_id?: string | null;
  created_at?: string | null;
  expires_at?: string | null;
  verification_status?: string | null;
  status?: string | null;
  provider?: string | null;
}

export interface PendingUpiBookingInput {
  id?: string | null;
  public_code?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  venue_id?: string | null;
}

export interface PendingUpiRow {
  id: string;
  amountPaise: number;
  reference: string;
  createdAt: string;
  expiresAt: string | null;
  bookingId: string | null;
  bookingCode: string;
  customerName: string;
  customerPhoneMasked: string;
}

export function maskCustomerPhone(raw: string | null | undefined): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return 'No phone';
  return `******${digits.slice(-4)}`;
}

export function isPendingManualUpi(payment: PendingUpiPaymentInput): boolean {
  return (
    payment.provider === 'upi_qr' &&
    payment.status === 'created' &&
    payment.verification_status === 'pending'
  );
}

export function toPendingUpiRow(
  payment: PendingUpiPaymentInput,
  booking: PendingUpiBookingInput | null
): PendingUpiRow {
  const amount = Number(payment.amount_paise);
  return {
    id: payment.id,
    amountPaise: Number.isFinite(amount) && amount > 0 ? Math.round(amount) : 0,
    reference: payment.provider_order_id || 'No server reference',
    createdAt: payment.created_at || '',
    expiresAt: payment.expires_at || null,
    bookingId: booking?.id || null,
    bookingCode: booking?.public_code || 'Unknown booking',
    customerName: booking?.customer_name || 'Guest',
    customerPhoneMasked: maskCustomerPhone(booking?.customer_phone),
  };
}

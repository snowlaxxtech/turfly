export type SlotStatus = 'available' | 'held' | 'booked' | 'blocked' | 'past';

export interface Slot {
  slot_id: string;
  court_id: string;
  court_name: string;
  date_str: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  price_paise: number;
  original_price_paise?: number;
  promotion_label?: string;
  promotion_discount_paise?: number;
  status: SlotStatus;
  is_peak_hour: boolean;
}

export interface CourtOption {
  id: string;
  name: string;
  supported_sports: string[];
  default_duration_minutes: number;
}

export interface DayAvailability {
  loading: boolean;
  error: string;
  slots: Slot[];
}

export type DayStatus = 'loading' | 'error' | 'closed' | 'past' | 'full' | 'unavailable' | 'open';

export interface DaySummary {
  status: DayStatus;
  open: number;
  total: number;
  from: number | null;
  error: string;
}

export interface BookingOptions {
  methods: string[];
  online_enabled: boolean;
  online_method: 'upi' | 'card' | 'netbanking' | 'wallet' | null;
  pay_at_venue_enabled: boolean;
  payment_policy: 'pay_at_venue' | 'full_online' | 'advance_online';
  advance_percent: number | null;
  advance_collection_supported: boolean;
  advance_gap: boolean;
  otp_available: boolean;
  otp_required_for_online: boolean;
  online_booking_fee_paise?: number;
  review_url: string | null;
  venue: {
    slug: string;
    name: string;
    address: string;
    locality: string;
    city: string;
    maps_url: string | null;
    starting_price_paise: number;
    timezone: string;
  };
}

export interface PaymentInfo {
  provider: string;
  provider_order_id: string;
  checkout_url: string | null;
  upi_uri?: string | null;
  amount_paise?: number | null;
  config?: Record<string, unknown> | null;
}

export interface PendingBooking {
  code: string;
  amountPaise: number;
  balancePaise?: number | null;
  advancePaise?: number | null;
  expiresAt: string | null;
  dateStr: string;
  startTime: string;
  endTime: string;
  courtName: string;
  venueName: string;
  lookupToken: string;
  payment: PaymentInfo | null;
}

export interface ConfirmedBooking {
  code: string;
  amountPaise: number;
  balancePaise?: number | null;
  status: string;
  paymentStatus: string;
  paymentMethod?: string | null;
  dateStr: string;
  startTime: string;
  endTime: string;
  courtName: string;
  venueName: string;
  address?: string | null;
  locality?: string | null;
  city?: string | null;
  mapsUrl?: string | null;
  reviewUrl?: string | null;
  endsAtMs?: number | null;
  lookupToken?: string;
  logoUrl?: string | null;
}

export interface BookingStatusPayload {
  code: string;
  status: string;
  payment_status: string;
  payment_method: string | null;
  amount_paise: number;
  amount_paid_paise?: number;
  balance_paise?: number;
  awaiting_verification?: boolean;
  discount_paise: number;
  starts_at: string | null;
  ends_at: string | null;
  expires_at: string | null;
  court_name: string;
  venue_name: string;
  venue_slug: string | null;
  venue_timezone: string;
  address: string;
  locality: string;
  city: string;
  logo_url?: string | null;
  maps_url: string | null;
  review_url: string | null;
}

export type BookingPaymentMethod = 'pay_at_venue' | 'upi' | 'card' | 'netbanking' | 'wallet';

export const PAYMENT_METHOD_LABELS: Record<BookingPaymentMethod, string> = {
  pay_at_venue: 'Pay at the venue',
  upi: 'UPI',
  card: 'Card',
  netbanking: 'Net banking',
  wallet: 'Wallet',
};

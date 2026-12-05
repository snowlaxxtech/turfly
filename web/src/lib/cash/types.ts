/** JSON contract returned by venue_operations_summary(). */
export interface OperationsTotals {
  business_date: string;
  timezone: string;
  cash_collections_paise: number;
  upi_collections_paise: number;
  card_collections_paise: number;
  other_collections_paise: number;
  offline_collections_paise: number;
  online_captured_paise: number;
  refunds_paise: number;
  expenses_paise: number;
  cash_expenses_paise: number;
  expected_cash_paise: number;
  bookings_count: number;
  bookings_total_paise: number;
  bookings_outstanding_paise: number;
  cash_handovers_approved_paise: number;
  provider_settlements_included: boolean;
}

export interface DailyClosingSnapshot {
  id: string;
  status: 'draft' | 'submitted' | 'approved';
  expected_cash_paise: number;
  actual_cash_paise: number;
  variance_paise: number;
  submitted_at: string | null;
  approved_at: string | null;
}

export interface VenueOperationsSummary {
  venue_id: string;
  business_date: string;
  totals: OperationsTotals;
  closing: DailyClosingSnapshot | null;
  pending_handovers_count: number;
  pending_handovers_amount_paise: number;
}

/** JSON contract returned by booking_payment_summary(). */
export interface BookingPaymentSummary {
  booking_id: string;
  venue_id: string;
  public_code: string;
  booking_status: string;
  payment_status: string;
  total_amount_paise: number;
  online_collected_paise: number;
  refunds_paise: number;
  offline_collected_paise: number;
  collected_paise: number;
  outstanding_paise: number;
}

export interface OutstandingBooking {
  id: string;
  public_code: string;
  customer_name: string;
  starts_at: string;
  status: string;
  payment_status: string;
  total_amount_paise: number;
  collected_paise: number;
  online_collected_paise: number;
  offline_collected_paise: number;
  refunds_paise: number;
  outstanding_paise: number;
}

/** A venue member an owner/manager can hand cash to. */
export interface StaffApprover {
  user_id: string;
  role: string;
  full_name: string | null;
}

/** Row returned by list_cash_handovers(). */
export interface CashHandoverRow {
  id: string;
  amount_paise: number;
  status: string;
  note: string | null;
  from_user: string;
  from_user_name: string | null;
  to_user: string;
  to_user_name: string | null;
  decided_by_name: string | null;
  requested_at: string;
  decided_at: string | null;
  can_decide: boolean;
}

/** Error-only action state. Successful mutations redirect with a status flag. */
export interface CashActionResult {
  error?: string;
}

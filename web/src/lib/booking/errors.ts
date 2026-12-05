export interface PublicBookingError {
  code: string;
  message: string;
  status: number;
}

const MESSAGES: Record<string, { code: string; message: string; status: number }> = {
  venue_not_published: {
    code: 'venue_unavailable',
    message: 'This venue is not taking bookings right now.',
    status: 409,
  },
  venue_not_found: {
    code: 'venue_unavailable',
    message: 'This venue is not taking bookings right now.',
    status: 409,
  },
  court_not_found: {
    code: 'court_unavailable',
    message: 'That court is no longer available.',
    status: 409,
  },
  sport_not_supported: {
    code: 'sport_unavailable',
    message: 'That sport is not available on this court.',
    status: 400,
  },
  outside_operating_hours: {
    code: 'outside_hours',
    message: 'That time is outside the venue opening hours.',
    status: 409,
  },
  invalid_time_window: {
    code: 'invalid_time',
    message: 'Choose a future time within the venue opening hours.',
    status: 400,
  },
  slot_not_available: {
    code: 'slot_unavailable',
    message: 'That slot was just taken. Pick another time.',
    status: 409,
  },
  hold_expired: {
    code: 'hold_expired',
    message: 'Your hold expired. Pick a time again.',
    status: 409,
  },
  hold_not_found: {
    code: 'hold_expired',
    message: 'Your hold expired. Pick a time again.',
    status: 409,
  },
  hold_user_mismatch: {
    code: 'hold_mismatch',
    message: 'That hold belongs to a different session. Pick a time again.',
    status: 409,
  },
  coupon_invalid: {
    code: 'invalid_coupon',
    message: 'That coupon is not valid for this venue.',
    status: 400,
  },
  code_generation_failed: {
    code: 'booking_failed',
    message: 'Could not create the booking. Try again.',
    status: 500,
  },
};

export function publicBookingError(raw: string | null | undefined): PublicBookingError {
  const text = (raw || '').toLowerCase();
  for (const key of Object.keys(MESSAGES)) {
    if (text.includes(key)) return MESSAGES[key];
  }
  return {
    code: 'booking_failed',
    message: 'Could not reserve this slot. Try again.',
    status: 409,
  };
}

export function bookingErrorResponse(error: PublicBookingError) {
  return { error: error.message, code: error.code };
}

export const IDEMPOTENCY_IN_PROGRESS: PublicBookingError = {
  code: 'idempotency_in_progress',
  message: 'This booking request is already being processed. Wait a moment and check your bookings.',
  status: 409,
};

export const OTP_REQUIRED: PublicBookingError = {
  code: 'otp_required',
  message: 'Verify your mobile number to pay online.',
  status: 401,
};

export const OTP_INVALID: PublicBookingError = {
  code: 'otp_invalid',
  message: 'That verification expired. Verify your mobile number again.',
  status: 401,
};

export const ONLINE_UNAVAILABLE: PublicBookingError = {
  code: 'online_unavailable',
  message: 'Online payment is not available for this venue. Choose pay at the venue.',
  status: 409,
};

export const PAYMENT_METHOD_UNAVAILABLE: PublicBookingError = {
  code: 'payment_method_unavailable',
  message: 'That payment method is not available for this venue. Choose another option.',
  status: 409,
};

export const PAYMENT_INIT_FAILED: PublicBookingError = {
  code: 'payment_init_failed',
  message: 'Could not start online payment. Try again or pay at the venue.',
  status: 502,
};

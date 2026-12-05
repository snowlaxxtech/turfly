import { describe, expect, it, vi } from 'vitest';
import {
  applyCorrelationContext,
  buildCorrelationContext,
  correlationFromHeaders,
  correlationFromPath,
  sanitizeEntityId,
  sanitizePaymentId,
} from './context';

const BOOKING_ID = '11111111-1111-4111-8111-111111111111';
const VENUE_ID = '22222222-2222-4222-8222-222222222222';
const REQUEST_ID = 'req_abc123-4567';

function headerReader(values: Record<string, string>) {
  return {
    get(name: string) {
      return values[name.toLowerCase()] ?? null;
    },
  };
}

describe('correlation context', () => {
  it('accepts only opaque entity and payment ids', () => {
    expect(sanitizeEntityId(BOOKING_ID)).toBe(BOOKING_ID);
    expect(sanitizeEntityId('new')).toBeUndefined();
    expect(sanitizeEntityId('jane@example.com')).toBeUndefined();
    expect(sanitizePaymentId('pay_Nxb123ABC')).toBe('pay_Nxb123ABC');
    expect(sanitizePaymentId('jane@example.com')).toBeUndefined();
    expect(sanitizePaymentId('9876543210')).toBeUndefined();
  });

  it('builds context only from safe values', () => {
    expect(
      buildCorrelationContext({
        requestId: REQUEST_ID,
        bookingId: BOOKING_ID,
        venueId: VENUE_ID,
        paymentId: 'pay_Nxb123ABC',
      })
    ).toEqual({
      request_id: REQUEST_ID,
      booking_id: BOOKING_ID,
      venue_id: VENUE_ID,
      payment_id: 'pay_Nxb123ABC',
    });

    expect(
      buildCorrelationContext({
        requestId: 'short',
        bookingId: 'jane@example.com',
        venueId: 'not-a-uuid',
        paymentId: 'x',
      })
    ).toEqual({});
  });

  it('reads request and entity headers', () => {
    expect(
      correlationFromHeaders(
        headerReader({
          'x-request-id': REQUEST_ID,
          'x-booking-id': BOOKING_ID,
          'x-venue-id': VENUE_ID,
          'x-payment-id': 'pay_Nxb123ABC',
        })
      )
    ).toEqual({
      request_id: REQUEST_ID,
      booking_id: BOOKING_ID,
      venue_id: VENUE_ID,
      payment_id: 'pay_Nxb123ABC',
    });
    expect(correlationFromHeaders(headerReader({ 'x-request-id': 'bad value' }))).toEqual({});
  });

  it('extracts ids from known App Router paths only', () => {
    expect(correlationFromPath(`/account/bookings/${BOOKING_ID}`)).toEqual({ booking_id: BOOKING_ID });
    expect(correlationFromPath(`/api/v1/customer/bookings/${BOOKING_ID}/cancel`)).toEqual({
      booking_id: BOOKING_ID,
    });
    expect(correlationFromPath(`/owner/venues/${VENUE_ID}/bookings/${BOOKING_ID}`)).toEqual({
      booking_id: BOOKING_ID,
      venue_id: VENUE_ID,
    });
    expect(correlationFromPath(`/api/v1/owner/venues/${VENUE_ID}`)).toEqual({ venue_id: VENUE_ID });
    expect(correlationFromPath(`/booking/lookup?token=secret&booking_id=${BOOKING_ID}`)).toEqual({});
    expect(correlationFromPath('/owner/venues/new')).toEqual({});
  });

  it('sets the Sentry context only when ids exist', () => {
    const setContext = vi.fn();
    applyCorrelationContext({}, { setContext });
    expect(setContext).not.toHaveBeenCalled();

    applyCorrelationContext({ request_id: REQUEST_ID }, { setContext });
    expect(setContext).toHaveBeenCalledWith('turfly', { request_id: REQUEST_ID });
  });
});

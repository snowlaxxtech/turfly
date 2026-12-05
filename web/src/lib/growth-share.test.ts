import { describe, expect, it } from 'vitest';
import {
  buildBookingShareMessage,
  buildBookingShareUrl,
  buildNextWeekBookingMessage,
  buildNextWeekBookingShareUrl,
  buildWhatsAppShareUrl,
} from '@/components/growth/share';

const DETAILS = {
  venueName: 'Green Field Turf',
  venueUrl: 'https://turf.example/t/green-field',
  bookingReference: 'TRF-123456',
  whenLabel: 'Sat, 8 Nov · 8:00-9:00 pm',
};

function whatsAppText(url: string): string {
  expect(url.startsWith('https://wa.me/?text=')).toBe(true);
  return decodeURIComponent(url.slice('https://wa.me/?text='.length));
}

describe('booking share helpers', () => {
  it('shares the venue link and opaque booking reference without a phone number', () => {
    const message = buildBookingShareMessage(DETAILS);

    expect(message).toContain('Green Field Turf');
    expect(message).toContain('TRF-123456');
    expect(message).toContain('https://turf.example/t/green-field');
    expect(message).not.toMatch(/\+?\d{10,}/);
    expect(message).not.toMatch(/\+91/);
  });

  it('builds a wa.me URL with no phone target', () => {
    const url = buildWhatsAppShareUrl(buildBookingShareMessage(DETAILS));

    expect(url).toMatch(/^https:\/\/wa\.me\/\?text=/);
    expect(url).not.toMatch(/wa\.me\/\+?\d/);
    expect(whatsAppText(url)).toBe(buildBookingShareMessage(DETAILS));
  });

  it('builds a next-week nudge that asks players to check live slots', () => {
    const message = buildNextWeekBookingMessage(DETAILS);

    expect(message).toContain('Check live slots at Green Field Turf');
    expect(message).toContain('https://turf.example/t/green-field');
    expect(message).toContain('TRF-123456');
    expect(message.toLowerCase()).not.toContain('guaranteed');
    expect(message).not.toMatch(/\+?\d{10,}/);
  });

  it('returns helper URLs for both messages', () => {
    expect(whatsAppText(buildBookingShareUrl(DETAILS))).toBe(buildBookingShareMessage(DETAILS));
    expect(whatsAppText(buildNextWeekBookingShareUrl(DETAILS))).toBe(buildNextWeekBookingMessage(DETAILS));
  });

  it('drops a non-HTTP venue URL instead of placing it in the message', () => {
    const message = buildBookingShareMessage({
      ...DETAILS,
      venueUrl: 'javascript:alert(1)',
    });

    expect(message).not.toContain('javascript');
    expect(message).toContain('TRF-123456');
  });

  it('omits a phone-like reference rather than treating it as a booking code', () => {
    const message = buildBookingShareMessage({
      ...DETAILS,
      bookingReference: '+919876543210',
    });

    expect(message).not.toContain('919876543210');
    expect(message).not.toContain('9876543210');
    expect(message).not.toContain('Booking ref:');
  });

  it('strips control characters and angle brackets from shared text', () => {
    const message = buildBookingShareMessage({
      ...DETAILS,
      venueName: 'Green\nField <script>',
    });

    expect(message).toContain('Green Field script');
    expect(message).not.toContain('<script>');
    expect(message).not.toContain('\n\n');
  });
});

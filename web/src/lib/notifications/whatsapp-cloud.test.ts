import { describe, expect, it } from 'vitest';
import {
  isWhatsAppCloudConfigured,
  normalizeIndianWhatsAppPhone,
  sendWhatsAppUtilityTemplate,
} from './whatsapp-cloud';

describe('Direct Meta WhatsApp Cloud API utility client', () => {
  it('normalizes 10-digit and +91 Indian mobile numbers cleanly', () => {
    expect(normalizeIndianWhatsAppPhone('9225133102')).toBe('919225133102');
    expect(normalizeIndianWhatsAppPhone('+91 92251 33102')).toBe('919225133102');
    expect(normalizeIndianWhatsAppPhone('919876543210')).toBe('919876543210');
    expect(normalizeIndianWhatsAppPhone('12345')).toBeNull();
  });

  it('returns credentials_required safely when Meta tokens are absent', async () => {
    const prevToken = process.env.META_WHATSAPP_ACCESS_TOKEN;
    const prevPhone = process.env.META_WHATSAPP_PHONE_NUMBER_ID;
    delete process.env.META_WHATSAPP_ACCESS_TOKEN;
    delete process.env.META_WHATSAPP_PHONE_NUMBER_ID;

    try {
      expect(isWhatsAppCloudConfigured()).toBe(false);
      const res = await sendWhatsAppUtilityTemplate({
        toPhone: '+91 92251 33102',
        templateName: 'bookturfly_booking_confirmed',
        bodyParams: ['Greenlane Turf', '8:00 PM'],
      });
      expect(res.delivered).toBe(false);
      expect(res.status).toBe('credentials_required');
    } finally {
      if (prevToken !== undefined) process.env.META_WHATSAPP_ACCESS_TOKEN = prevToken;
      if (prevPhone !== undefined) process.env.META_WHATSAPP_PHONE_NUMBER_ID = prevPhone;
    }
  });
});

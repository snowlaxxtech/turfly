import { describe, expect, it } from 'vitest';
import {
  aggregateBookingChannels,
  buildCustomTrackedVenueLink,
  buildTrackedVenueLinks,
  classifyBookingChannel,
} from './booking-channels';

describe('booking traffic channel attribution', () => {
  it('detects Google Maps, GBP, Instagram, WhatsApp, ChatGPT, Gemini, Perplexity, Claude, AI engines, Google Search, QR, and Walk-in', () => {
    expect(classifyBookingChannel({ utm_source: 'google_maps', utm_medium: 'gbp' }).traffic_channel).toBe('google_maps');
    expect(classifyBookingChannel({ utm_source: 'google_business_profile' }).traffic_channel).toBe('google_maps');
    expect(classifyBookingChannel({ referrer_host: 'maps.google.com' }).traffic_channel).toBe('google_maps');
    expect(classifyBookingChannel({ referrer_host: 'g.page' }).traffic_channel).toBe('google_maps');

    expect(classifyBookingChannel({ utm_source: 'instagram', utm_medium: 'bio' }).traffic_channel).toBe('instagram');
    expect(classifyBookingChannel({ referrer_host: 'l.instagram.com' }).traffic_channel).toBe('instagram');

    expect(classifyBookingChannel({ utm_source: 'whatsapp' }).traffic_channel).toBe('whatsapp');
    expect(classifyBookingChannel({ referrer_host: 'wa.me' }).traffic_channel).toBe('whatsapp');

    expect(classifyBookingChannel({ referrer_host: 'chatgpt.com' }).traffic_channel).toBe('chatgpt');
    expect(classifyBookingChannel({ utm_source: 'chatgpt.com' }).traffic_channel).toBe('chatgpt');
    expect(classifyBookingChannel({ utm_source: 'chatgpt' }).traffic_channel).toBe('chatgpt');

    expect(classifyBookingChannel({ referrer_host: 'gemini.google.com' }).traffic_channel).toBe('gemini');
    expect(classifyBookingChannel({ utm_source: 'gemini' }).traffic_channel).toBe('gemini');

    expect(classifyBookingChannel({ referrer_host: 'perplexity.ai' }).traffic_channel).toBe('perplexity');
    expect(classifyBookingChannel({ utm_source: 'perplexity' }).traffic_channel).toBe('perplexity');

    expect(classifyBookingChannel({ referrer_host: 'claude.ai' }).traffic_channel).toBe('claude');
    expect(classifyBookingChannel({ utm_source: 'claude' }).traffic_channel).toBe('claude');

    expect(classifyBookingChannel({ referrer_host: 'copilot.microsoft.com' }).traffic_channel).toBe('ai_search');
    expect(classifyBookingChannel({ referrer_host: 'grok.com' }).traffic_channel).toBe('ai_search');
    expect(classifyBookingChannel({ referrer_host: 'chat.deepseek.com' }).traffic_channel).toBe('ai_search');

    expect(classifyBookingChannel({ referrer_host: 'www.google.co.in' }).traffic_channel).toBe('google_search');
    expect(classifyBookingChannel({ utm_source: 'qr_standee' }).traffic_channel).toBe('qr_standee');
    expect(classifyBookingChannel({ booking_source: 'walk_in' }).traffic_channel).toBe('walk_in');
    expect(classifyBookingChannel({}).traffic_channel).toBe('direct');
  });

  it('drops PII-shaped UTM values safely', () => {
    const res = classifyBookingChannel({
      utm_source: 'player@example.com',
      utm_campaign: '+919876543210',
    });
    expect(res.utm_source).toBeNull();
    expect(res.utm_campaign).toBeNull();
    expect(res.traffic_channel).toBe('direct');
  });

  it('aggregates live bookings and excludes cancelled/expired rows', () => {
    const summary = aggregateBookingChannels([
      { traffic_channel: 'google_maps', status: 'confirmed', total_amount_paise: 120000 },
      { traffic_channel: 'google_maps', status: 'completed', total_amount_paise: 150000 },
      { traffic_channel: 'gemini', status: 'confirmed', total_amount_paise: 100000 },
      { traffic_channel: 'chatgpt', status: 'confirmed', total_amount_paise: 130000 },
      { traffic_channel: 'whatsapp', status: 'cancelled_by_customer', total_amount_paise: 200000 },
    ]);

    expect(summary.totalBookings).toBe(4);
    expect(summary.totalRevenuePaise).toBe(500000);
    expect(summary.rows[0].channel).toBe('google_maps');
    expect(summary.rows[0].bookings).toBe(2);
    expect(summary.rows[0].sharePercent).toBe(50);
    expect(summary.rows.some((r) => r.channel === 'chatgpt')).toBe(true);
    expect(summary.rows.some((r) => r.channel === 'gemini')).toBe(true);
    expect(summary.rows.some((r) => r.channel === 'whatsapp')).toBe(false);
  });

  it('builds tracked channel links and custom campaign links cleanly', () => {
    const links = buildTrackedVenueLinks('https://arena.bookturfly.in/');
    expect(links).toHaveLength(4);
    expect(links[0].url).toBe('https://arena.bookturfly.in/?utm_source=google_maps&utm_medium=gbp');
    expect(links[1].url).toBe('https://arena.bookturfly.in/?utm_source=instagram&utm_medium=bio');

    expect(
      buildCustomTrackedVenueLink('https://arena.bookturfly.in/', {
        source: 'instagram',
        medium: 'reel',
        campaign: 'Weekend Cup 2026',
      })
    ).toBe('https://arena.bookturfly.in/?utm_source=instagram&utm_medium=reel&utm_campaign=weekend_cup_2026');
  });
});

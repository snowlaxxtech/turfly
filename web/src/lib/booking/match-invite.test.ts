import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildMatchInviteMessage,
  buildMatchInviteWhatsAppUrl,
  calculateSquadSplit,
} from './match-invite';

describe('WhatsApp viral match invite & /pass/[bookingId] ticket pipeline', () => {
  it('computes rounded-up per-player squad splits accurately', () => {
    expect(calculateSquadSplit(1400, 10)).toBe(140);
    expect(calculateSquadSplit(1400, 12)).toBe(117);
    expect(calculateSquadSplit(1500, 14)).toBe(108);
    expect(calculateSquadSplit(0, 10)).toBe(0);
  });

  it('formats structured WhatsApp match invite with 10p/12p splits, Maps link, pass link, and 1-10 RSVP list', () => {
    const msg = buildMatchInviteMessage({
      venueName: 'Greenlane Turf',
      formattedDate: 'Sun, 06 Dec 2026',
      slotTime: '08:00 PM - 09:00 PM',
      courtName: 'Pitch A',
      sportLabel: '5v5 Floodlit',
      statusLabel: 'Slot Confirmed',
      googleMapsUrl: 'https://maps.google.com/?q=19.2813,73.0483',
      totalPriceRupees: 1400,
      passUrl: 'https://greenlaneturf.bookturfly.in/pass/tok_1234567890abcdefghij',
      venueUrl: 'https://greenlaneturf.bookturfly.in',
      captainUpi: 'captain@okaxis',
    });

    expect(msg).toContain('*MATCH LOCKED - GREENLANE TURF*');
    expect(msg).toContain('Sun, 06 Dec 2026');
    expect(msg).toContain('08:00 PM - 09:00 PM');
    expect(msg).toContain('Pitch A (5v5 Floodlit)');
    expect(msg).toContain('https://maps.google.com/?q=19.2813,73.0483');
    expect(msg).toContain('₹1,400 total');
    expect(msg).toContain('*10 Players:* ₹140 / player');
    expect(msg).toContain('*12 Players:* ₹117 / player');
    expect(msg).toContain('captain@okaxis');
    expect(msg).toContain('https://greenlaneturf.bookturfly.in/pass/tok_1234567890abcdefghij');
    expect(msg).toContain('1. Captain');
    expect(msg).toContain('\n10.');
    // Ensure zero copy-lint forbidden em/en dashes.
    expect(msg).not.toMatch(/[\u2013\u2014]/);

    const waUrl = buildMatchInviteWhatsAppUrl({
      venueName: 'Greenlane Turf',
      formattedDate: 'Sun, 06 Dec 2026',
      slotTime: '08:00 PM - 09:00 PM',
      totalPriceRupees: 1400,
      venueUrl: 'https://greenlaneturf.bookturfly.in',
    });
    expect(waUrl.startsWith('https://wa.me/?text=')).toBe(true);
  });

  it('wires /pass/[bookingId] page, opengraph-image route, and subdomain middleware passthrough', () => {
    const srcRoot = join(process.cwd(), 'src');
    expect(existsSync(join(srcRoot, 'app/pass/[bookingId]/page.tsx'))).toBe(true);
    expect(existsSync(join(srcRoot, 'app/pass/[bookingId]/opengraph-image.tsx'))).toBe(true);

    const middleware = readFileSync(join(srcRoot, 'middleware.ts'), 'utf8');
    const passMatches = middleware.match(/'\/pass'/g) || [];
    // Must appear in both custom-domain publicPrefixes and subdomain appPrefixes.
    expect(passMatches.length).toBeGreaterThanOrEqual(2);
  });
});

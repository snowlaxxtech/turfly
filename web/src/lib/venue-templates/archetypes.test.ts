import { describe, expect, it } from 'vitest';
import {
  contrastTextForHex,
  getVenueArchetype,
  resolveArchetypeFromBranding,
  VENUE_ACCENT_SWATCHES,
  VENUE_ARCHETYPES,
  VENUE_ARCHETYPE_IDS,
} from './archetypes';
import {
  buildAskSquadWhatsAppUrl,
  buildCaptainUpiDeepLink,
  buildSquadInviteWhatsAppUrl,
  generatePreviewSlots,
} from './hooks';
import { buildDefaultTemplateNavPages } from '@/components/venue-templates/shared/TemplateChrome';

describe('8-archetype venue template engine', () => {
  it('defines all 8 structural archetypes and 8 accent swatches', () => {
    expect(VENUE_ARCHETYPE_IDS).toHaveLength(8);
    expect(VENUE_ACCENT_SWATCHES).toHaveLength(8);
    for (const id of VENUE_ARCHETYPE_IDS) {
      expect(VENUE_ARCHETYPES[id].id).toBe(id);
      expect(VENUE_ARCHETYPES[id].defaultAccent).toMatch(/^#[0-9A-F]{6}$/i);
    }
    expect(getVenueArchetype('unknown').id).toBe('floodlight-pro');
  });

  it('resolves archetype and pro specs from branding JSONB', () => {
    const resolved = resolveArchetypeFromBranding({
      archetypeId: 'arena-ticket',
      accent: '#F97316',
      proSpecs: { groundSize: '90x50 ft', roofHeight: '35 ft', turfSurface: 'FIFA 50mm' },
    });
    expect(resolved.archetypeId).toBe('arena-ticket');
    expect(resolved.accentColor).toBe('#F97316');
    expect(resolved.proSpecs.groundSize).toBe('90x50 ft');
  });

  it('computes high-contrast text color for bright street yellow', () => {
    expect(contrastTextForHex('#FACC15')).toBe('#09090B');
    expect(contrastTextForHex('#14532D')).toBe('#FFFFFF');
  });

  it('generates WhatsApp squad invite and captain UPI deep links', () => {
    const upi = buildCaptainUpiDeepLink({
      captainUpi: 'captain@okaxis',
      perPlayerAmount: 90,
      venueName: 'Green Lane Arena',
    });
    expect(upi).toContain('upi://pay?pa=captain%40okaxis&am=90&cu=INR');

    const wa = buildSquadInviteWhatsAppUrl({
      venueName: 'Green Lane Arena',
      formattedDate: 'Fri, 27 Nov',
      slotTime: '7:00 PM to 8:00 PM',
      courtName: 'Court 1',
      perPlayerAmount: 90,
      playerCount: 10,
      totalPrice: 900,
      captainUpi: 'captain@okaxis',
      venueUrl: 'https://greenlane.bookturfly.in',
    });
    expect(wa).toContain('https://wa.me/?text=');
    expect(decodeURIComponent(wa)).toContain('captain@okaxis');

    const ask = buildAskSquadWhatsAppUrl({
      venueName: 'Green Lane Arena',
      slotOptionsLabel: '7 PM or 8 PM tonight',
      perPlayerAmount: 80,
      venueUrl: 'https://greenlane.bookturfly.in',
    });
    expect(decodeURIComponent(ask)).toContain('reply IN!');

    const preview = generatePreviewSlots([{ id: 'c1', name: 'Court 1' }], 800, 1000);
    expect(preview.length).toBeGreaterThan(8);

    const demoNav = buildDefaultTemplateNavPages('/demo-website');
    expect(demoNav.map((p) => p.href)).toEqual([
      '/demo-website#slots',
      '/demo-website#pricing',
      '/demo-website#contact',
    ]);
  });
});

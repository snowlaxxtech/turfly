import { describe, expect, it } from 'vitest';
import {
  EMPTY_SECTION_CONTACT,
  EMPTY_SECTION_CONTENT,
  EMPTY_SECTION_MEDIA,
  VENUE_SECTION_IDS,
  cleanSectionText,
  courtGridClass,
  describeRuleSchedule,
  emailHref,
  formatClockTime,
  formatHourRange,
  formatSectionDate,
  formatSectionPrice,
  phoneHref,
  resolveActiveOffers,
  resolveAddressLines,
  resolveContactChannels,
  resolveCourtPricePaise,
  resolveFacilities,
  resolveGallery,
  resolveMapsHref,
  resolveOpenState,
  resolvePricingRules,
  resolveSectionLinks,
  resolveZonedToday,
  resolveSocialLinks,
  resolveWhatsAppHref,
  safeImageUrl,
  sortHours,
} from './section-props';
import type {
  SectionContent,
  SectionPriceRule,
  SectionVenue,
  VenueSectionContext,
} from './section-props';

function makeVenue(overrides: Partial<SectionVenue> = {}): SectionVenue {
  return {
    id: 'venue-1',
    slug: 'turfly-arena',
    name: 'Turfly Arena',
    tagline: 'Floodlit football and box cricket',
    about: null,
    locality: 'Indiranagar',
    city: 'Bengaluru',
    state: 'Karnataka',
    address: '12 Turf Road',
    googleMapsUrl: null,
    rating: 0,
    reviewCount: 0,
    startingPricePaise: 149900,
    coverImage: null,
    galleryImages: [],
    publicPhone: null,
    publicEmail: null,
    whatsappGreeting: null,
    sports: ['football-5', 'box-cricket'],
    amenities: [],
    cancellationHours: 6,
    refundPercentage: 50,
    rainPolicy: null,
    verified: false,
    timezone: 'Asia/Kolkata',
    ...overrides,
  };
}

function makeContent(overrides: Partial<SectionContent> = {}): SectionContent {
  return {
    ...EMPTY_SECTION_CONTENT,
    ...overrides,
    contact: { ...EMPTY_SECTION_CONTACT, ...(overrides.contact ?? {}) },
  };
}

function makeContext(overrides: Partial<VenueSectionContext> = {}): VenueSectionContext {
  return {
    templateId: 'stadium-night',
    heroStyle: 'full-bleed',
    paletteId: 'floodlight',
    venue: makeVenue(),
    courts: [],
    hours: [],
    reviews: [],
    priceRules: [],
    content: makeContent(),
    media: { ...EMPTY_SECTION_MEDIA },
    social: {},
    preview: false,
    onlineEnabled: false,
    mapsUrl: null,
    policiesHref: '/t/turfly-arena/policies',
    whatsappHref: null,
    bookHref: '#book',
    enabledSections: [...VENUE_SECTION_IDS],
    user: null,
    ...overrides,
  };
}

function makeRule(overrides: Partial<SectionPriceRule> = {}): SectionPriceRule {
  return {
    id: 'rule-1',
    courtId: null,
    name: 'Venue default',
    ruleType: 'default',
    daysOfWeek: null,
    startTime: null,
    endTime: null,
    startDate: null,
    endDate: null,
    pricePerHourPaise: 120000,
    priority: 0,
    isActive: true,
    ...overrides,
  };
}

describe('formatSectionPrice', () => {
  it('formats paise as whole rupees', () => {
    expect(formatSectionPrice(149900)).toMatch(/1,499/);
    expect(formatSectionPrice(90000)).toMatch(/900/);
  });

  it('returns null for missing or invalid prices', () => {
    expect(formatSectionPrice(0)).toBeNull();
    expect(formatSectionPrice(-100)).toBeNull();
    expect(formatSectionPrice(Number.NaN)).toBeNull();
    expect(formatSectionPrice(null)).toBeNull();
  });
});

describe('courtGridClass', () => {
  it('keeps one court in a single column', () => {
    expect(courtGridClass(0)).toBe('grid gap-4');
    expect(courtGridClass(1)).toBe('grid gap-4');
  });

  it('uses two columns for two courts', () => {
    expect(courtGridClass(2)).toContain('sm:grid-cols-2');
    expect(courtGridClass(2)).not.toContain('lg:grid-cols-3');
  });

  it('uses three columns for three to seven courts', () => {
    for (const count of [3, 4, 7]) {
      expect(courtGridClass(count)).toContain('lg:grid-cols-3');
      expect(courtGridClass(count)).not.toContain('xl:grid-cols-4');
    }
  });

  it('adds a fourth column for eight to twelve courts', () => {
    for (const count of [8, 9, 12]) {
      expect(courtGridClass(count)).toContain('xl:grid-cols-4');
    }
  });
});

describe('resolveFacilities', () => {
  it('keeps available amenities first and deduplicates content facilities', () => {
    const result = resolveFacilities(
      [
        { key: 'parking', label: 'Parking', available: true },
        { key: 'washroom', label: 'Washroom', available: false },
        { key: 'floodlights', label: 'Floodlights', available: true },
      ],
      ['Parking', 'Changing room', 'Changing room', '   '],
    );

    expect(result.map((item) => item.label)).toEqual([
      'Parking',
      'Floodlights',
      'Changing room',
    ]);
    expect(result[2].key).toBe('custom');
  });

  it('uses the amenity key for a matching facility label', () => {
    const result = resolveFacilities(
      [{ key: 'drinking_water', label: 'Drinking water', available: true }],
      [],
    );
    expect(result[0]).toEqual({ key: 'drinking_water', label: 'Drinking water' });
  });

  it('caps the list at sixteen entries', () => {
    const amenities = Array.from({ length: 20 }).map((_, index) => ({
      key: `item-${index}`,
      label: `Facility ${index}`,
      available: true,
    }));
    expect(resolveFacilities(amenities, [])).toHaveLength(16);
  });
});

describe('resolveGallery', () => {
  it('uses the hero image as the cover and removes duplicates', () => {
    const result = resolveGallery(
      {
        logoUrl: null,
        heroImageUrl: 'https://cdn.example.com/a.jpg',
        gallery: ['https://cdn.example.com/b.jpg', 'https://cdn.example.com/a.jpg'],
      },
      {
        coverImage: 'https://cdn.example.com/c.jpg',
        galleryImages: ['https://cdn.example.com/b.jpg'],
      },
    );

    expect(result.cover).toBe('https://cdn.example.com/a.jpg');
    expect(result.images).toEqual([
      'https://cdn.example.com/c.jpg',
      'https://cdn.example.com/b.jpg',
    ]);
  });

  it('returns an empty gallery when no photos exist', () => {
    expect(
      resolveGallery(
        { logoUrl: null, heroImageUrl: null, gallery: [] },
        { coverImage: null, galleryImages: [] },
      ),
    ).toEqual({ cover: null, images: [] });
  });

  it('drops unsafe image URLs', () => {
    const result = resolveGallery(
      {
        logoUrl: null,
        heroImageUrl: 'javascript:alert(1)',
        gallery: ['/images/court.jpg', '//evil.example.com/a.jpg'],
      },
      { coverImage: null, galleryImages: [] },
    );

    expect(result.cover).toBe('/images/court.jpg');
    expect(result.images).toEqual([]);
  });
});

describe('safeImageUrl', () => {
  it('allows same-origin paths and https URLs only', () => {
    expect(safeImageUrl('/images/court.jpg')).toBe('/images/court.jpg');
    expect(safeImageUrl('https://cdn.example.com/court.jpg')).toBe('https://cdn.example.com/court.jpg');
    expect(safeImageUrl('//evil.example.com/a.jpg')).toBeNull();
    expect(safeImageUrl('javascript:alert(1)')).toBeNull();
    expect(safeImageUrl('')).toBeNull();
  });
});

describe('pricing helpers', () => {
  it('filters inactive and zero priced rules and deduplicates them', () => {
    const rules = [
      makeRule({ id: 'inactive', isActive: false }),
      makeRule({ id: 'zero', pricePerHourPaise: 0 }),
      makeRule({ id: 'duplicate' }),
      makeRule({ id: 'duplicate-2' }),
      makeRule({ id: 'peak', name: 'Peak hours', pricePerHourPaise: 180000 }),
    ];

    const result = resolvePricingRules(rules);
    expect(result.map((rule) => rule.id)).toEqual(['duplicate', 'peak']);
  });

  it('respects the display limit', () => {
    const rules = Array.from({ length: 8 }).map((_, index) =>
      makeRule({ id: `rule-${index}`, name: `Rule ${index}` }),
    );
    expect(resolvePricingRules(rules, 3)).toHaveLength(3);
  });

  it('uses the lowest active court specific price', () => {
    const rules = [
      makeRule({ id: 'court-high', courtId: 'court-1', pricePerHourPaise: 150000 }),
      makeRule({ id: 'court-low', courtId: 'court-1', pricePerHourPaise: 130000 }),
      makeRule({ id: 'other-court', courtId: 'court-2', pricePerHourPaise: 90000 }),
    ];

    expect(resolveCourtPricePaise('court-1', rules, 149900)).toBe(130000);
    expect(resolveCourtPricePaise('court-2', rules, 149900)).toBe(90000);
    expect(resolveCourtPricePaise('court-3', rules, 149900)).toBe(149900);
    expect(resolveCourtPricePaise('court-3', rules, 0)).toBeNull();
  });

  it('describes day and time windows', () => {
    expect(
      describeRuleSchedule(
        makeRule({ daysOfWeek: [1, 2, 3], startTime: '18:00', endTime: '23:00' }),
      ),
    ).toBe('Mon to Wed, 6 pm to 11 pm');
  });

  it('lists non-contiguous days and date ranges', () => {
    const schedule = describeRuleSchedule(
      makeRule({
        daysOfWeek: [1, 3],
        startDate: '2026-11-01',
        endDate: '2026-11-30',
      }),
    );
    expect(schedule).toContain('Mon, Wed');
    expect(schedule).toContain('Nov 2026');
  });
});

describe('resolveActiveOffers', () => {
  it('keeps offers that are open or not expiring and drops expired or empty offers', () => {
    const today = new Date('2026-11-12T06:00:00Z');
    const offers = [
      { title: 'Weekday deal', description: null, badge: null, validUntil: '2026-11-12' },
      { title: 'Expired', description: null, badge: null, validUntil: '2026-11-11' },
      { title: 'Ongoing', description: null, badge: null, validUntil: null },
      { title: '   ', description: null, badge: null, validUntil: null },
    ];

    expect(resolveActiveOffers(offers, today).map((offer) => offer.title)).toEqual([
      'Weekday deal',
      'Ongoing',
    ]);
  });
});

describe('contact helpers', () => {
  it('builds safe tel and mailto links', () => {
    expect(phoneHref('+91 98765 43210')).toBe('tel:+919876543210');
    expect(phoneHref('123')).toBeNull();
    expect(emailHref('hello@venue.in')).toBe('mailto:hello@venue.in');
    expect(emailHref('not an email')).toBeNull();
  });

  it('only accepts WhatsApp hosts or a usable number', () => {
    const safe = makeContext({
      whatsappHref: 'https://wa.me/?text=hello',
      content: makeContent({
        contact: { ...EMPTY_SECTION_CONTACT, whatsapp: '+91 98765 43210' },
      }),
    });
    expect(resolveWhatsAppHref(safe)).toBe('https://wa.me/?text=hello');

    const unsafeHost = makeContext({
      whatsappHref: 'https://example.com/wa',
      content: makeContent({
        contact: { ...EMPTY_SECTION_CONTACT, whatsapp: '+91 98765 43210' },
      }),
    });
    expect(resolveWhatsAppHref(unsafeHost)).toBe('https://wa.me/919876543210');

    expect(resolveWhatsAppHref(makeContext())).toBeNull();
  });

  it('only returns Google Maps links', () => {
    expect(
      resolveMapsHref(makeContext({ mapsUrl: 'https://maps.google.com/?q=12.9,77.6' })),
    ).toContain('maps.google.com');

    expect(resolveMapsHref(makeContext({ mapsUrl: 'https://example.com/map' }))).toBeNull();
  });

  it('resolves channel labels and address lines', () => {
    const context = makeContext({
      content: makeContent({
        contact: {
          ...EMPTY_SECTION_CONTACT,
          phone: '+91 98765 43210',
          email: 'hello@venue.in',
        },
      }),
    });
    const channels = resolveContactChannels(context);

    expect(channels.phone?.href).toBe('tel:+919876543210');
    expect(channels.email?.href).toBe('mailto:hello@venue.in');
    expect(channels.addressLines).toEqual([
      '12 Turf Road',
      'Indiranagar, Bengaluru, Karnataka',
    ]);
  });

  it('does not repeat the city when the street address already contains it', () => {
    const context = makeContext({
      venue: makeVenue({ address: '12 Turf Road, Bengaluru' }),
    });
    expect(resolveAddressLines(context)).toEqual(['12 Turf Road, Bengaluru']);
  });
});

describe('time and date helpers', () => {
  it('formats clock times and hour ranges', () => {
    expect(formatClockTime('18:30')).toBe('6:30 pm');
    expect(formatClockTime('00:00')).toBe('12 am');
    expect(formatClockTime('bad')).toBeNull();
    expect(
      formatHourRange({ weekday: 1, openTime: '06:00', closeTime: '23:00', isClosed: false }),
    ).toBe('6 am to 11 pm');
    expect(
      formatHourRange({ weekday: 1, openTime: null, closeTime: null, isClosed: true }),
    ).toBe('Closed');
  });

  it('sorts valid weekdays and drops invalid ones', () => {
    const sorted = sortHours([
      { weekday: 3, openTime: '06:00', closeTime: '22:00', isClosed: false },
      { weekday: 1, openTime: '06:00', closeTime: '22:00', isClosed: false },
      { weekday: 9, openTime: '06:00', closeTime: '22:00', isClosed: false },
    ]);
    expect(sorted.map((hour) => hour.weekday)).toEqual([1, 3]);
  });

  it('formats valid dates only', () => {
    expect(formatSectionDate('2026-11-12')).toContain('Nov 2026');
    expect(formatSectionDate('2026-13-40')).toBeNull();
    expect(formatSectionDate('12-11-2026')).toBeNull();
  });
});

describe('navigation and social helpers', () => {
  it('returns only enabled sections in the curated order', () => {
    const all = resolveSectionLinks([...VENUE_SECTION_IDS]);
    expect(all[0]).toEqual({
      id: 'live-availability',
      label: 'Live availability',
      href: '#live-availability',
    });
    expect(all.some((link) => link.id === 'hero')).toBe(false);
    expect(all.some((link) => link.id === 'footer')).toBe(false);

    expect(resolveSectionLinks(['contact', 'pricing']).map((link) => link.id)).toEqual([
      'pricing',
      'contact',
    ]);
  });

  it('keeps only allow-listed social URLs', () => {
    const links = resolveSocialLinks({
      instagram: 'https://instagram.com/turfly',
      website: 'https://turfly.in',
      x: 'javascript:alert(1)',
    });
    expect(links.map((link) => link.key)).toEqual(['instagram', 'website']);
  });
});

describe('venue open state', () => {
  const hours = [{ weekday: 4, openTime: '06:00', closeTime: '23:00', isClosed: false }];

  it('derives today in the venue timezone', () => {
    const today = resolveZonedToday('Asia/Kolkata', new Date('2026-11-12T06:30:00Z'));
    expect(today.key).toBe('2026-11-12');
    expect(today.weekday).toBe(4);
    expect(today.day).toBe(12);
  });

  it('reports open and closed states from real hours', () => {
    const open = resolveOpenState(hours, 'Asia/Kolkata', new Date('2026-11-12T12:00:00+05:30'));
    expect(open.status).toBe('open');
    expect(open.label).toContain('until 11 pm');

    const before = resolveOpenState(hours, 'Asia/Kolkata', new Date('2026-11-12T05:00:00+05:30'));
    expect(before.status).toBe('closed');
    expect(before.label).toBe('Opens 6 am');

    const after = resolveOpenState(hours, 'Asia/Kolkata', new Date('2026-11-12T23:30:00+05:30'));
    expect(after.status).toBe('closed');
    expect(after.label).toBe('Closed now');
  });

  it('stays unknown without hours', () => {
    expect(resolveOpenState([], 'Asia/Kolkata')).toEqual({ status: 'unknown', label: null });
  });
});

describe('cleanSectionText', () => {
  it('collapses whitespace and rejects empty text', () => {
    expect(cleanSectionText('  Floodlit   turf  ')).toBe('Floodlit turf');
    expect(cleanSectionText('   ')).toBeNull();
    expect(cleanSectionText(null)).toBeNull();
  });
});

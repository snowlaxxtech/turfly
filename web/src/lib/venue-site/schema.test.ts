import { describe, expect, it } from 'vitest';
import {
  SITE_CONFIG_VERSION,
  SITE_SECTION_IDS,
  assessSiteIndexingReadiness,
  createSiteConfigSchema,
  isSiteIndexingReady,
  parseSiteConfig,
  safeParseSiteConfig,
} from './index';
import { DEFAULT_SITE_TEMPLATE_ID } from './templates';

const READY_INPUT = {
  templateId: 'fresh-pitch',
  content: {
    headline: 'Floodlit five-a-side football in Anna Nagar',
    subheadline: 'Book a pitch tonight and play under lights.',
    about:
      'Fresh Pitch runs two floodlit five-a-side pitches and an enclosed box cricket arena in Anna Nagar. Book a slot for a friendly game, join a weekly league or ask about junior coaching. Balls, bibs and drinking water are included with every booking.',
    highlights: ['Floodlights', 'Parking', 'Drinking water'],
    facilities: ['Floodlights', 'Changing rooms', 'Parking'],
    offers: [
      {
        title: 'Weekday morning offer',
        description: 'Book a 6 AM slot from Monday to Friday and save on the hourly rate.',
        badge: 'Morning',
        validUntil: '2026-12-31',
      },
    ],
    events: [{ title: 'Friday league', description: 'Five-a-side league night for local teams.', schedule: 'Fridays, 8 PM' }],
    coaching: {
      title: 'Junior football coaching',
      description: 'Weekend sessions for young players with qualified coaches.',
      programs: ['Under 12', 'Under 16'],
    },
    rules: ['No metal studs', 'Carry a valid ID'],
    faq: [
      { question: 'Do you provide bibs?', answer: 'Yes, bibs and balls are included with every booking.' },
      { question: 'Can I reschedule?', answer: 'Reschedule up to 12 hours before the slot from your booking page.' },
    ],
    seoTitle: 'Fresh Pitch Anna Nagar | Football and box cricket',
    seoDescription:
      'Book floodlit five-a-side football and box cricket slots at Fresh Pitch in Anna Nagar, Chennai. Check live availability, pick a time and pay at the venue.',
    contact: {
      phone: '+91 98765 43210',
      whatsapp: '+91 98765 43210',
      email: 'hello@freshpitch.example',
      address: '12 Green Lane, Anna Nagar, Chennai 600040',
      mapsUrl: 'https://maps.google.com/?q=Fresh+Pitch+Anna+Nagar',
    },
  },
  media: {
    logoUrl: 'https://cdn.example.com/logo.png',
    heroImageUrl: 'https://cdn.example.com/hero.jpg',
    gallery: [
      'https://cdn.example.com/gallery-1.jpg',
      'https://cdn.example.com/gallery-2.jpg',
      'https://cdn.example.com/gallery-3.jpg',
    ],
  },
  social: { instagram: 'https://instagram.com/freshpitch' },
};

describe('site config parsing', () => {
  it('returns a complete versioned default config for missing input', () => {
    const config = parseSiteConfig(undefined);
    expect(config.version).toBe(SITE_CONFIG_VERSION);
    expect(config.templateId).toBe(DEFAULT_SITE_TEMPLATE_ID);
    expect(config.sectionOrder).toHaveLength(SITE_SECTION_IDS.length);
    expect(config.sectionOrder[0]).toBe('hero');
    expect(config.sectionOrder.at(-1)).toBe('footer');
    expect(new Set(config.sectionOrder).size).toBe(SITE_SECTION_IDS.length);
    expect(config.sectionToggles.hero).toBe(true);
    expect(config.sectionToggles.offers).toBe(false);
    expect(config.content.headline).toBeNull();
    expect(config.media.gallery).toEqual([]);
    expect(config.social).toEqual({});
    expect(config.language).toBe('en');
  });

  it('falls back safely for hostile and unknown input', () => {
    const config = parseSiteConfig({
      version: 99,
      templateId: 'not-a-template',
      palette: 'neon',
      mode: 'sepia',
      fontPair: 'comic-sans',
      radiusStyle: 'blob',
      heroStyle: 'hologram',
      language: 'xx',
      accent: 'javascript:alert(1)',
      sectionOrder: ['faq', 'faq', 'footer', 'hero', 'unknown'],
      sectionToggles: { hero: 'yes', gallery: false },
      content: {
        headline: '<script>alert(1)</script>',
        about: 'A safe description of the venue.',
        faq: [
          { question: 'Is parking available?', answer: 'Yes, free parking is available on site.' },
          { question: '<b>Unsafe</b>', answer: 'This item should be dropped.' },
        ],
      },
      media: {
        heroImageUrl: 'javascript:alert(1)',
        gallery: ['https://cdn.example.com/a.jpg', 'http://insecure.example.com/b.jpg', '/images/local.jpg', 7],
        logoUrl: 'https://user:pass@example.com/logo.png',
      },
      social: {
        instagram: 'https://instagram.com/venue',
        facebook: 'https://evil.example.com/facebook',
        website: 'https://venue.example.com',
        x: 'javascript:alert(1)',
      },
    });

    expect(config.version).toBe(SITE_CONFIG_VERSION);
    expect(config.templateId).toBe(DEFAULT_SITE_TEMPLATE_ID);
    expect(config.palette).toBe('floodlight');
    expect(config.mode).toBe('dark');
    expect(config.fontPair).toBe('stadium-display');
    expect(config.radiusStyle).toBe('sharp');
    expect(config.heroStyle).toBe('full-bleed');
    expect(config.language).toBe('en');
    expect(config.accent).toBe('#22c55e');
    expect(config.sectionOrder[0]).toBe('hero');
    expect(config.sectionOrder[1]).toBe('faq');
    expect(config.sectionOrder.at(-1)).toBe('footer');
    expect(new Set(config.sectionOrder).size).toBe(SITE_SECTION_IDS.length);
    expect(config.sectionToggles.hero).toBe(true);
    expect(config.sectionToggles.gallery).toBe(false);
    expect(config.content.headline).toBeNull();
    expect(config.content.about).toBe('A safe description of the venue.');
    expect(config.content.faq).toHaveLength(1);
    expect(config.media.heroImageUrl).toBeNull();
    expect(config.media.logoUrl).toBeNull();
    expect(config.media.gallery).toEqual(['https://cdn.example.com/a.jpg', '/images/local.jpg']);
    expect(config.social).toEqual({
      instagram: 'https://instagram.com/venue',
      website: 'https://venue.example.com/',
    });
  });

  it('normalises text, accents and section order', () => {
    const config = parseSiteConfig({
      accent: '#ABC',
      sectionOrder: ['pricing', 'hero', 'gallery', 'footer', 'pricing'],
      content: {
        headline: '  Floodlit   football  ',
        about: 'line one\nline two',
        rules: ['Use <b>studs</b>', 'No smoking'],
      },
    });

    expect(config.accent).toBe('#aabbcc');
    expect(config.sectionOrder.slice(0, 3)).toEqual(['hero', 'pricing', 'gallery']);
    expect(config.sectionOrder.at(-1)).toBe('footer');
    expect(config.content.headline).toBe('Floodlit football');
    expect(config.content.about).toBe('line one line two');
    expect(config.content.rules).toEqual(['No smoking']);
  });

  it('accepts a JSON string config', () => {
    const config = parseSiteConfig(JSON.stringify({ templateId: 'big-type', content: { headline: 'Play big tonight' } }));
    expect(config.templateId).toBe('big-type');
    expect(config.palette).toBe('sand');
    expect(config.heroStyle).toBe('poster');
    expect(config.content.headline).toBe('Play big tonight');
  });

  it('uses the requested template defaults for a new config', () => {
    const config = parseSiteConfig({}, { templateId: 'classic-cricket' });
    expect(config.templateId).toBe('classic-cricket');
    expect(config.palette).toBe('heritage');
    expect(config.mode).toBe('light');
    expect(config.accent).toBe('#991b1b');
    expect(config.fontPair).toBe('cricket-club');
  });

  it('caps repeated content and media collections', () => {
    const config = parseSiteConfig({
      content: {
        offers: Array.from({ length: 20 }, (_, index) => ({ title: `Offer ${index + 1}` })),
        rules: Array.from({ length: 30 }, (_, index) => `Rule ${index + 1}`),
      },
      media: {
        gallery: Array.from({ length: 40 }, (_, index) => `https://cdn.example.com/photo-${index + 1}.jpg`),
      },
    });
    expect(config.content.offers).toHaveLength(8);
    expect(config.content.rules).toHaveLength(20);
    expect(config.media.gallery).toHaveLength(24);
  });

  it('drops unsafe contact details', () => {
    const config = parseSiteConfig({
      content: {
        contact: {
          phone: 'call me',
          email: 'not-an-email',
          address: '12 Green Lane, Chennai',
          mapsUrl: 'https://evil.example.com/maps',
        },
      },
    });
    expect(config.content.contact.phone).toBeNull();
    expect(config.content.contact.email).toBeNull();
    expect(config.content.contact.address).toBe('12 Green Lane, Chennai');
    expect(config.content.contact.mapsUrl).toBeNull();
  });

  it('exposes a safe parse result', () => {
    const result = safeParseSiteConfig({ templateId: 'minimal-clean' });
    expect(result.success).toBe(true);
    expect(result.issues).toEqual([]);
    expect(result.config.templateId).toBe('minimal-clean');
    expect(result.config.palette).toBe('paper');
  });

  it('builds a zod schema for a specific template', () => {
    const schema = createSiteConfigSchema('court-pop');
    const result = schema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.templateId).toBe('court-pop');
      expect(result.data.palette).toBe('sky');
    }
  });
});

describe('site indexing readiness', () => {
  it('blocks an empty site from indexing', () => {
    const readiness = assessSiteIndexingReadiness({});
    expect(readiness.indexable).toBe(false);
    expect(readiness.score).toBeLessThan(75);
    expect(readiness.blockers).toContain('headline');
    expect(readiness.blockers).toContain('about');
    expect(readiness.blockers).toContain('seo-title');
    expect(readiness.blockers).toContain('seo-description');
    expect(readiness.blockers).toContain('hero-image');
    expect(readiness.blockers).toContain('gallery');
    expect(readiness.blockers).toContain('contact');
    expect(readiness.blockers).toContain('location');
  });

  it('marks a complete config as indexable', () => {
    const readiness = assessSiteIndexingReadiness(READY_INPUT);
    expect(readiness.score).toBe(100);
    expect(readiness.blockers).toEqual([]);
    expect(readiness.indexable).toBe(true);
    expect(isSiteIndexingReady(READY_INPUT)).toBe(true);
  });

  it('flags placeholder copy and disabled core sections', () => {
    const placeholder = assessSiteIndexingReadiness({
      ...READY_INPUT,
      content: {
        ...READY_INPUT.content,
        about: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. '.repeat(3),
      },
    });
    expect(placeholder.indexable).toBe(false);
    expect(placeholder.blockers).toContain('no-placeholders');

    const disabled = assessSiteIndexingReadiness({
      ...READY_INPUT,
      sectionToggles: { contact: false },
    });
    expect(disabled.indexable).toBe(false);
    expect(disabled.blockers).toContain('core-sections');
  });
});

import { describe, expect, it } from 'vitest';
import {
  PROGRAMMATIC_CITY_SLUGS,
  breadcrumbJsonLd,
  buildArticleJsonLd,
  buildHowToJsonLd,
  buildPersonJsonLd,
  buildVenueJsonLd,
  escapeXml,
  sitemapIndex,
  sitemapUrlEntry,
  sitemapUrlSet,
  supportsTenantSubdomains,
  venueCanonicalUrl,
  venueIndexState,
} from './seo';

const READY_BRANDING = {
  content: {
    headline: 'Floodlit five-a-side football in Anna Nagar',
    about: 'Fresh Pitch runs two floodlit five-a-side pitches and an enclosed box cricket arena in Anna Nagar. Book a slot for a friendly game or a weekly league.',
    seoTitle: 'Fresh Pitch Anna Nagar turf booking',
    seoDescription:
      'Book floodlit five-a-side football and box cricket slots at Fresh Pitch in Anna Nagar, Chennai. Check live availability, pick a time and pay at the venue.',
    facilities: ['Floodlights', 'Changing rooms', 'Parking'],
    contact: {
      phone: '+91 98765 43210',
      whatsapp: null,
      email: null,
      address: '12 Green Lane, Anna Nagar, Chennai 600040',
      mapsUrl: 'https://maps.google.com/?q=Fresh+Pitch+Anna+Nagar',
    },
  },
  media: {
    logoUrl: null,
    heroImageUrl: 'https://cdn.example.com/hero.jpg',
    gallery: [
      'https://cdn.example.com/gallery-1.jpg',
      'https://cdn.example.com/gallery-2.jpg',
      'https://cdn.example.com/gallery-3.jpg',
    ],
  },
};

function venueProgram(overrides: Record<string, unknown> = {}) {
  return {
    venue: { id: 'v1', slug: 'arena', name: 'Arena' },
    courts: [],
    hours: [],
    price_rules: [],
    reviews: [],
    branding: READY_BRANDING,
    preview: false,
    ...overrides,
  } as any;
}

const MAIN_CONTEXT = {
  hostname: 'turfly.in',
  rootDomain: 'turfly.in',
  appHostname: 'turfly.in',
  appUrl: 'https://turfly.in',
  origin: 'https://turfly.in',
  baseUrl: 'https://turfly.in',
  isMainHost: true,
  isLocalhost: false,
  tenantSlug: null,
  isCustomDomain: false,
} as any;

describe('sitemap XML', () => {
  it('escapes user-controlled URLs and names', () => {
    expect(escapeXml('https://x.test/?a=1&b=<two>')).toBe('https://x.test/?a=1&amp;b=&lt;two&gt;');
    const xml = sitemapUrlSet([sitemapUrlEntry({ loc: 'https://x.test/?a=1&b=2', priority: 0.8 })]);
    expect(xml).toContain('<loc>https://x.test/?a=1&amp;b=2</loc>');
    expect(xml).toContain('<priority>0.8</priority>');

    const cityXml = sitemapUrlEntry({
      loc: 'https://x.test/turf-booking-software/mumbai',
      priority: 0.85,
      changefreq: 'weekly',
    });
    expect(cityXml).toContain('<priority>0.85</priority>');
  });

  it('builds a valid sitemap index with escaped entries', () => {
    const xml = sitemapIndex([{ loc: 'https://x.test/sitemap.xml?a=1&b=2', lastmod: '2026-01-01' }]);
    expect(xml).toContain('<sitemapindex');
    expect(xml).toContain('https://x.test/sitemap.xml?a=1&amp;b=2');
  });
});


describe('venue JSON-LD', () => {
  it('uses real venue fields and omits aggregateRating when there are no reviews', () => {
    const program = {
      venue: {
        id: 'v1', slug: 'arena', name: 'Arena', status: 'approved', tagline: 'Play', about: 'A turf',
        locality: 'Adyar', city: 'Chennai', state: 'TN', address: '1 Road', google_maps_url: '',
        lat: 13.1, lng: 80.2, rating: 0, review_count: 0, starting_price_paise: 80000,
        cover_image: 'https://cdn.example/a.jpg', gallery_images: [], public_phone: '+919876543210',
        public_email: 'venue@example.com', amenities: [], whatsapp_greeting: '', sports: ['football-5'],
        cancellation_hours: 4, refund_percentage: 100, rain_policy: '', verified: true,
      },
      courts: [], hours: [], price_rules: [], reviews: [],
    } as any;
    const branding = {
      theme: 'field-green', accent: '#5c7a24', logoUrl: null, heroImage: null, gallery: [],
      sections: {}, layout: 'classic', seo: { title: null, description: null }, social: {},
    } as any;
    const data = buildVenueJsonLd(program, branding, 'https://arena.turfly.in') as any;
    expect(data['@type']).toContain('SportsActivityLocation');
    expect(data.name).toBe('Arena');
    expect(data.url).toBe('https://arena.turfly.in');
    expect(data.aggregateRating).toBeUndefined();
  });

  it('never emits aggregateRating even when reviews exist', () => {
    const program = {
      venue: {
        id: 'v1', slug: 'arena', name: 'Arena', status: 'approved', tagline: 'Play', about: 'A turf',
        locality: 'Adyar', city: 'Chennai', state: 'TN', address: '1 Road', google_maps_url: '',
        lat: 13.1, lng: 80.2, rating: 4.8, review_count: 120, starting_price_paise: 80000,
        cover_image: '', gallery_images: [], public_phone: '', public_email: '', amenities: [],
        whatsapp_greeting: '', sports: ['football-5'], cancellation_hours: 4, refund_percentage: 100,
        rain_policy: '', verified: true,
      },
      courts: [], hours: [], price_rules: [], reviews: [],
    } as any;
    const branding = {
      theme: 'field-green', accent: '#5c7a24', logoUrl: null, heroImage: null, gallery: [],
      sections: {}, layout: 'classic', seo: { title: null, description: null }, social: {},
    } as any;
    const data = buildVenueJsonLd(program, branding, 'https://arena.turfly.in') as any;
    expect(data.aggregateRating).toBeUndefined();
  });
});

describe('tenant subdomain capability', () => {
  it('does not advertise Vercel/localhost wildcard subdomains', () => {
    expect(supportsTenantSubdomains({ rootDomain: 'turfly-web-two.vercel.app', isLocalhost: false } as any)).toBe(false);
    expect(supportsTenantSubdomains({ rootDomain: 'localhost', isLocalhost: true } as any)).toBe(false);
    expect(supportsTenantSubdomains({ rootDomain: 'turfly.in', isLocalhost: false } as any)).toBe(true);
  });
});

describe('venue indexing gate', () => {
  it('excludes member previews even when the content is complete', () => {
    expect(venueIndexState(venueProgram({ preview: true }))).toEqual({
      public: false,
      contentReady: true,
      indexable: false,
    });
  });

  it('excludes public venues that are not content-ready', () => {
    expect(venueIndexState(venueProgram({ branding: null }))).toEqual({
      public: true,
      contentReady: false,
      indexable: false,
    });
  });

  it('indexes a public venue with complete content', () => {
    expect(venueIndexState(venueProgram()).indexable).toBe(true);
  });
});

describe('venue canonical URL', () => {
  it('consolidates both main-host and vanity subdomain onto bookturfly.in/t/{slug}', () => {
    expect(venueCanonicalUrl(MAIN_CONTEXT, venueProgram())).toBe('https://turfly.in/t/arena');
    expect(
      venueCanonicalUrl(
        {
          ...MAIN_CONTEXT,
          hostname: 'arena.turfly.in',
          origin: 'https://arena.turfly.in',
          baseUrl: 'https://arena.turfly.in',
          isMainHost: false,
          tenantSlug: 'arena',
          isCustomDomain: false,
        },
        venueProgram()
      )
    ).toBe('https://turfly.in/t/arena');
  });

  it('keeps a verified custom-domain venue on its own host', () => {
    expect(
      venueCanonicalUrl(
        {
          ...MAIN_CONTEXT,
          hostname: 'venue.example',
          origin: 'https://venue.example',
          baseUrl: 'https://venue.example',
          isMainHost: false,
          tenantSlug: 'arena',
          isCustomDomain: true,
        },
        venueProgram()
      )
    ).toBe('https://venue.example');
  });

  it('falls back to the marketplace path without wildcard subdomains', () => {
    expect(
      venueCanonicalUrl(
        {
          ...MAIN_CONTEXT,
          rootDomain: 'turfly-web-two.vercel.app',
          appUrl: 'https://turfly-web-two.vercel.app',
        },
        venueProgram()
      )
    ).toBe('https://turfly-web-two.vercel.app/t/arena');
  });
});

describe('breadcrumb JSON-LD', () => {
  it('builds a real hierarchical trail for static pages', () => {
    const data = breadcrumbJsonLd('/tools', 'https://turfly.in') as any;
    expect(data['@type']).toBe('BreadcrumbList');
    expect(data.itemListElement.map((item: any) => item.name)).toEqual(['Home', 'Owner tools']);
    expect(data.itemListElement[1].item).toBe('https://turfly.in/tools');
  });

  it('provides breadcrumbs for city software hub and founder author page', () => {
    const hub = breadcrumbJsonLd('/turf-booking-software', 'https://turfly.in') as any;
    expect(hub.itemListElement.map((item: any) => item.name)).toEqual(['Home', 'Turf booking software']);

    const author = breadcrumbJsonLd('/authors/bookturfly-team', 'https://turfly.in') as any;
    expect(author.itemListElement.map((item: any) => item.name)).toEqual([
      'Home',
      'About',
      'BookTurfly Team',
    ]);
    expect(PROGRAMMATIC_CITY_SLUGS).toHaveLength(24);
  });
});

describe('structured data helpers', () => {
  it('builds Person, Article, and HowTo JSON-LD payloads', () => {
    const person = buildPersonJsonLd('https://bookturfly.in') as any;
    expect(person['@type']).toBe('Person');
    expect(person.url).toBe('https://bookturfly.in/authors/bookturfly-team');

    const article = buildArticleJsonLd('https://bookturfly.in', {
      slug: 'zero-commission-direct-bookings-indian-turfs',
      title: 'Zero commission bookings',
      description: 'Guide for Indian turf owners.',
      section: 'Revenue & Pricing',
      publishedAt: '2026-11-15',
    }) as any;
    expect(article['@type']).toBe('BlogPosting');
    expect(article.image.url).toBe(
      'https://bookturfly.in/blog/zero-commission-direct-bookings-indian-turfs/opengraph-image'
    );
    expect(article.image.width).toBe(1200);
    expect(article.image.height).toBe(675);

    const howTo = buildHowToJsonLd('https://bookturfly.in', {
      name: 'Launch a turf website',
      description: 'Two step launch.',
      path: '/how-it-works',
      steps: [{ name: 'Add courts', text: 'Configure courts and hours.' }],
    }) as any;
    expect(howTo['@type']).toBe('HowTo');
    expect(howTo.step).toHaveLength(1);
  });
});

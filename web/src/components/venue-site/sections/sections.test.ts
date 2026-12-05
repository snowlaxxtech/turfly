import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  AboutSection,
  CoachingSection,
  ContactSection,
  CourtsSection,
  EventsSection,
  FacilitiesSection,
  FaqSection,
  FooterSection,
  HeroSection,
  LiveAvailabilitySection,
  LocationSection,
  OffersSection,
  PricingSection,
  ReviewsSection,
  RulesSection,
} from './index';
import {
  createEmptySectionContext,
  type VenueSectionComponent,
  type VenueSectionContext,
} from '../section-props';
import { SITE_TEMPLATES, SITE_TEMPLATE_IDS } from '@/lib/venue-site';

function render(component: VenueSectionComponent, context: VenueSectionContext = createEmptySectionContext()) {
  return renderToStaticMarkup(createElement(component, context));
}

function makeCourt(index: number) {
  return {
    id: `court-${index}`,
    name: `Court ${String(index).padStart(2, '0')}`,
    description: null,
    supportedSports: ['football-5'],
    defaultDurationMinutes: 60,
  };
}

describe('venue site section components', () => {
  it('renders the hero with a real price and a booking link', () => {
    const context = createEmptySectionContext({
      venue: {
        ...createEmptySectionContext().venue,
        name: 'Turfly Arena',
        locality: 'Indiranagar',
        city: 'Bengaluru',
        sports: ['football-5'],
        startingPricePaise: 149900,
      },
      courts: [makeCourt(1)],
    });

    const html = render(HeroSection, context);
    expect(html).toContain('Turfly Arena');
    expect(html).toContain('1,499');
    expect(html).toContain('href="#book"');
  });

  it('renders a distinct hero for every template with a book target', () => {
    for (const templateId of SITE_TEMPLATE_IDS) {
      const base = createEmptySectionContext();
      const context = createEmptySectionContext({
        templateId,
        heroStyle: SITE_TEMPLATES[templateId].defaultHeroStyle,
        paletteId: SITE_TEMPLATES[templateId].defaultPalette,
        venue: {
          ...base.venue,
          name: 'Turfly Arena',
          locality: 'Indiranagar',
          city: 'Bengaluru',
          sports: ['football-5', 'box-cricket'],
          startingPricePaise: 149900,
        },
        courts: [makeCourt(1)],
        content: {
          ...base.content,
          headline: 'Own the night game',
          subheadline: 'Floodlit football and box cricket',
        },
        enabledSections: ['hero', 'live-availability', 'contact'],
      });

      const html = render(HeroSection, context);
      expect(html).toContain('Turfly Arena');
      expect(html).toContain('href="#book"');
      expect(html).toContain('id="venue-site-title"');
      expect(html).toContain(`data-hero-style="${SITE_TEMPLATES[templateId].defaultHeroStyle}"`);
      expect(html).toMatch(/min-h-1[12]/);
    }
  });

  it('renders twelve courts without overflowing the grid contract', () => {
    const context = createEmptySectionContext({
      venue: { ...createEmptySectionContext().venue, name: 'Turfly Arena' },
      courts: Array.from({ length: 12 }).map((_, index) => makeCourt(index + 1)),
    });

    const html = render(CourtsSection, context);
    expect(html).toContain('Court 01');
    expect(html).toContain('Court 12');
    expect(html).toContain('xl:grid-cols-4');
  });

  it('renders a price list from real price rules', () => {
    const context = createEmptySectionContext();
    context.priceRules = [
      {
        id: 'peak',
        courtId: null,
        name: 'Peak hours',
        ruleType: 'peak_hours',
        daysOfWeek: [1, 2, 3, 4, 5],
        startTime: '18:00',
        endTime: '23:00',
        startDate: null,
        endDate: null,
        pricePerHourPaise: 180000,
        priority: 10,
        isActive: true,
      },
    ];

    const html = render(PricingSection, context);
    expect(html).toContain('Venue rate card');
    expect(html).toContain('Peak hours');
    expect(html).toContain('1,800');
  });

  it('renders facilities from venue amenities', () => {
    const context = createEmptySectionContext();
    context.venue.amenities = [
      { key: 'parking', label: 'Parking', available: true },
      { key: 'washroom', label: 'Washroom', available: false },
    ];

    const html = render(FacilitiesSection, context);
    expect(html).toContain('Parking');
    expect(html).not.toContain('Washroom');
  });

  it('keeps the reviews empty state honest', () => {
    const html = render(ReviewsSection);
    expect(html).toContain('No reviews yet');
    expect(html).not.toContain('Verified booking');
  });

  it('renders accessible FAQ details', () => {
    const context = createEmptySectionContext();
    context.content = {
      ...context.content,
      faq: [{ question: 'Is parking available?', answer: 'Yes, on site.' }],
    };

    const html = render(FaqSection, context);
    expect(html).toContain('<details');
    expect(html).toContain('<summary');
    expect(html).toContain('Is parking available?');
    expect(html).toContain('Yes, on site.');
  });

  it('does not render expired offers', () => {
    const context = createEmptySectionContext();
    context.content = {
      ...context.content,
      offers: [
        { title: 'Weekday deal', description: 'Mon to Thu', badge: null, validUntil: '2999-12-31' },
        { title: 'Old offer', description: null, badge: null, validUntil: '2000-01-01' },
      ],
    };

    const html = render(OffersSection, context);
    expect(html).toContain('Weekday deal');
    expect(html).not.toContain('Old offer');
  });

  it('renders event and coaching content only when it exists', () => {
    const empty = createEmptySectionContext();
    expect(render(EventsSection, empty)).toBe('');
    expect(render(CoachingSection, empty)).toBe('');

    empty.content = {
      ...empty.content,
      events: [{ title: 'Friday league', description: null, schedule: 'Every Friday' }],
      coaching: { title: 'Junior football', description: null, programs: ['Under 12'] },
    };

    const html = render(EventsSection, empty) + render(CoachingSection, empty);
    expect(html).toContain('Friday league');
    expect(html).toContain('Junior football');
    expect(html).toContain('Under 12');
  });

  it('renders rules with the policies link', () => {
    const context = createEmptySectionContext({ policiesHref: '/t/turfly-arena/policies' });
    context.content = { ...context.content, rules: ['Wear flat-soled shoes.'] };

    const html = render(RulesSection, context);
    expect(html).toContain('Wear flat-soled shoes.');
    expect(html).toContain('Booking policies');
  });

  it('renders opening hours and location terms', () => {
    const context = createEmptySectionContext();
    context.venue.address = '12 Turf Road';
    context.hours = [{ weekday: 1, openTime: '06:00', closeTime: '23:00', isClosed: false }];

    const html = render(LocationSection, context);
    expect(html).toContain('Monday');
    expect(html).toContain('6 am to 11 pm');
    expect(html).toContain('Cancellation and refunds');
  });

  it('renders safe contact links', () => {
    const context = createEmptySectionContext();
    context.content = {
      ...context.content,
      contact: {
        ...context.content.contact,
        phone: '+91 98765 43210',
        email: 'hello@venue.in',
      },
    };

    const html = render(ContactSection, context);
    expect(html).toContain('tel:+919876543210');
    expect(html).toContain('mailto:hello@venue.in');
  });

  it('renders a preview notice instead of the booking widget', () => {
    const context = createEmptySectionContext({ preview: true });
    context.courts = [makeCourt(1)];

    const html = render(LiveAvailabilitySection, context);
    expect(html).toContain('Preview only');
    expect(html).not.toContain('Select a date');
  });

  it('renders the footer with enabled section links only', () => {
    const context = createEmptySectionContext({
      enabledSections: ['pricing', 'contact'],
    });
    context.venue.name = 'Turfly Arena';

    const html = render(FooterSection, context);
    expect(html).toContain('Turfly Arena');
    expect(html).toContain('Pricing');
    expect(html).toContain('Contact');
    expect(html).toContain('Bookings run on BookTurfly');
    expect(html).not.toContain('Gallery');
  });

  it('renders the about fallback without inventing copy', () => {
    const html = render(AboutSection);
    expect(html).toContain('No description yet');
    expect(html).not.toContain('Verified venue');
  });
});

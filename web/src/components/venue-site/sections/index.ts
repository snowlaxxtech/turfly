export { HeroSection } from './Hero';
export { LiveAvailabilitySection } from './LiveAvailability';
export { PricingSection } from './Pricing';
export { CourtsSection } from './Courts';
export { FacilitiesSection } from './Facilities';
export { GallerySection } from './Gallery';
export { AboutSection } from './About';
export { OffersSection } from './Offers';
export { EventsSection } from './Events';
export { CoachingSection } from './Coaching';
export { LocationSection } from './Location';
export { ReviewsSection } from './Reviews';
export { RulesSection } from './Rules';
export { FaqSection } from './FAQ';
export { ContactSection } from './Contact';
export { FooterSection } from './Footer';

export {
  VENUE_SECTION_ANCHORS,
  VENUE_SECTION_IDS,
  VENUE_SECTION_LABELS,
  courtGridClass,
  createEmptySectionContext,
  createEmptySectionVenue,
  formatSectionDate,
  formatSectionPrice,
  resolveActiveOffers,
  resolveContactChannels,
  resolveContactHref,
  resolveFacilities,
  resolveGallery,
  resolveMapsHref,
  resolvePricingRules,
  resolveSectionLinks,
  resolveSocialLinks,
  resolveWhatsAppHref,
  safeImageUrl,
} from '../section-props';

export type {
  SectionBookingUser,
  SectionContent,
  SectionCourt,
  SectionFaqItem,
  SectionHour,
  SectionMedia,
  SectionOffer,
  SectionPriceRule,
  SectionReview,
  SectionSocialKey,
  SectionSocialLinks,
  SectionVenue,
  SectionVenueAmenity,
  VenueSectionComponent,
  VenueSectionContext,
  VenueSectionId,
  VenueSectionRegistry,
} from '../section-props';

import { HeroSection } from './Hero';
import { LiveAvailabilitySection } from './LiveAvailability';
import { PricingSection } from './Pricing';
import { CourtsSection } from './Courts';
import { FacilitiesSection } from './Facilities';
import { GallerySection } from './Gallery';
import { AboutSection } from './About';
import { OffersSection } from './Offers';
import { EventsSection } from './Events';
import { CoachingSection } from './Coaching';
import { LocationSection } from './Location';
import { ReviewsSection } from './Reviews';
import { RulesSection } from './Rules';
import { FaqSection } from './FAQ';
import { ContactSection } from './Contact';
import { FooterSection } from './Footer';
import type { VenueSectionRegistry } from '../section-props';

export const VENUE_SECTION_REGISTRY: VenueSectionRegistry = {
  hero: HeroSection,
  'live-availability': LiveAvailabilitySection,
  pricing: PricingSection,
  courts: CourtsSection,
  facilities: FacilitiesSection,
  gallery: GallerySection,
  about: AboutSection,
  offers: OffersSection,
  events: EventsSection,
  coaching: CoachingSection,
  location: LocationSection,
  reviews: ReviewsSection,
  rules: RulesSection,
  faq: FaqSection,
  contact: ContactSection,
  footer: FooterSection,
};

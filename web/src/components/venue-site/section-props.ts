import type { ComponentType } from 'react';
import type { SiteHeroStyle, SitePaletteId, SiteTemplateId } from '@/lib/venue-site/types';
import type { VenuePageNavItem } from '@/lib/venue-site/pages';
import { resolveMapsHref as resolveVenueMapsHref } from '@/lib/maps';
import { safeExternalUrl, safeGoogleMapsUrl, safeSocialUrl } from '@/lib/url-safety';

export const VENUE_SECTION_IDS = [
  'hero',
  'live-availability',
  'pricing',
  'courts',
  'facilities',
  'gallery',
  'about',
  'offers',
  'events',
  'coaching',
  'location',
  'reviews',
  'rules',
  'faq',
  'contact',
  'footer',
] as const;

export type VenueSectionId = (typeof VENUE_SECTION_IDS)[number];

export const VENUE_SECTION_LABELS: Record<VenueSectionId, string> = {
  hero: 'Home',
  'live-availability': 'Live availability',
  pricing: 'Pricing',
  courts: 'Courts',
  facilities: 'Facilities',
  gallery: 'Gallery',
  about: 'About',
  offers: 'Offers',
  events: 'Events',
  coaching: 'Coaching',
  location: 'Location',
  reviews: 'Reviews',
  rules: 'Rules',
  faq: 'FAQ',
  contact: 'Contact',
  footer: 'Footer',
};

export const VENUE_SECTION_ANCHORS: Record<VenueSectionId, string> = {
  hero: '#hero',
  'live-availability': '#live-availability',
  pricing: '#pricing',
  courts: '#courts',
  facilities: '#facilities',
  gallery: '#gallery',
  about: '#about',
  offers: '#offers',
  events: '#events',
  coaching: '#coaching',
  location: '#location',
  reviews: '#reviews',
  rules: '#rules',
  faq: '#faq',
  contact: '#contact',
  footer: '#footer',
};

export interface SectionVenueAmenity {
  key: string;
  label: string;
  available: boolean;
}

export interface SectionVenue {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  about: string | null;
  locality: string;
  city: string;
  state: string;
  address: string;
  googleMapsUrl: string | null;
  rating: number;
  reviewCount: number;
  startingPricePaise: number;
  coverImage: string | null;
  galleryImages: string[];
  publicPhone: string | null;
  publicEmail: string | null;
  whatsappGreeting: string | null;
  sports: string[];
  amenities: SectionVenueAmenity[];
  cancellationHours: number;
  refundPercentage: number;
  rainPolicy: string | null;
  verified: boolean;
  timezone: string;
  lat?: number | null;
  lng?: number | null;
  googlePlaceId?: string | null;
  directionsUrl?: string | null;
  parkingInstructions?: string | null;
  landmark?: string | null;
  pincode?: string | null;
}

export interface SectionCourt {
  id: string;
  name: string;
  description: string | null;
  supportedSports: string[];
  defaultDurationMinutes: number;
}

export interface SectionHour {
  weekday: number;
  openTime: string | null;
  closeTime: string | null;
  isClosed: boolean;
}

export type SectionPriceRuleType = 'default' | 'weekday' | 'weekend' | 'peak_hours' | 'special_date';

export interface SectionPriceRule {
  id: string;
  courtId: string | null;
  name: string;
  ruleType: SectionPriceRuleType;
  daysOfWeek: number[] | null;
  startTime: string | null;
  endTime: string | null;
  startDate: string | null;
  endDate: string | null;
  pricePerHourPaise: number;
  priority: number;
  isActive: boolean;
}

export interface SectionReview {
  id: string;
  customerName: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  ownerReply: string | null;
  verifiedBooking: boolean;
  sportSlug: string | null;
}

export interface SectionOffer {
  title: string;
  description: string | null;
  badge: string | null;
  validUntil: string | null;
}

export interface SectionEvent {
  title: string;
  description: string | null;
  schedule: string | null;
}

export interface SectionCoaching {
  title: string;
  description: string | null;
  programs: string[];
}

export interface SectionFaqItem {
  question: string;
  answer: string;
}

export interface SectionContactContent {
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  address: string | null;
  mapsUrl: string | null;
}

export interface SectionContent {
  headline: string | null;
  subheadline: string | null;
  about: string | null;
  highlights: string[];
  facilities: string[];
  offers: SectionOffer[];
  events: SectionEvent[];
  coaching: SectionCoaching | null;
  rules: string[];
  faq: SectionFaqItem[];
  contact: SectionContactContent;
}

export interface SectionMedia {
  logoUrl: string | null;
  heroImageUrl: string | null;
  gallery: string[];
}

export const SECTION_SOCIAL_KEYS = ['instagram', 'facebook', 'website', 'youtube', 'x'] as const;

export type SectionSocialKey = (typeof SECTION_SOCIAL_KEYS)[number];

export type SectionSocialLinks = Partial<Record<SectionSocialKey, string>>;

export interface SectionBookingUser {
  full_name: string;
  email: string;
  phone: string;
}

export interface VenueSectionContext {
  templateId: SiteTemplateId;
  heroStyle: SiteHeroStyle;
  paletteId: SitePaletteId;
  venue: SectionVenue;
  courts: SectionCourt[];
  hours: SectionHour[];
  reviews: SectionReview[];
  priceRules: SectionPriceRule[];
  content: SectionContent;
  media: SectionMedia;
  social: SectionSocialLinks;
  preview: boolean;
  onlineEnabled: boolean;
  mapsUrl: string | null;
  policiesHref: string;
  whatsappHref: string | null;
  bookHref: string;
  contactHref?: string;
  pages?: VenuePageNavItem[];
  enabledSections: VenueSectionId[];
  user: SectionBookingUser | null;
}

export type VenueSectionComponent = ComponentType<VenueSectionContext>;

export type VenueSectionRegistry = Record<VenueSectionId, VenueSectionComponent>;

export const EMPTY_SECTION_CONTACT: SectionContactContent = {
  phone: null,
  whatsapp: null,
  email: null,
  address: null,
  mapsUrl: null,
};

export const EMPTY_SECTION_CONTENT: SectionContent = {
  headline: null,
  subheadline: null,
  about: null,
  highlights: [],
  facilities: [],
  offers: [],
  events: [],
  coaching: null,
  rules: [],
  faq: [],
  contact: { ...EMPTY_SECTION_CONTACT },
};

export const EMPTY_SECTION_MEDIA: SectionMedia = {
  logoUrl: null,
  heroImageUrl: null,
  gallery: [],
};

export function createEmptySectionVenue(): SectionVenue {
  return {
    id: '',
    slug: '',
    name: '',
    tagline: null,
    about: null,
    locality: '',
    city: '',
    state: '',
    address: '',
    googleMapsUrl: null,
    rating: 0,
    reviewCount: 0,
    startingPricePaise: 0,
    coverImage: null,
    galleryImages: [],
    publicPhone: null,
    publicEmail: null,
    whatsappGreeting: null,
    sports: [],
    amenities: [],
    cancellationHours: 0,
    refundPercentage: 0,
    rainPolicy: null,
    verified: false,
    timezone: 'Asia/Kolkata',
    lat: null,
    lng: null,
    googlePlaceId: null,
    directionsUrl: null,
    parkingInstructions: null,
    landmark: null,
    pincode: null,
  };
}

export function createEmptySectionContext(
  overrides: Partial<VenueSectionContext> = {},
): VenueSectionContext {
  return {
    templateId: 'stadium-night',
    heroStyle: 'full-bleed',
    paletteId: 'floodlight',
    venue: createEmptySectionVenue(),
    courts: [],
    hours: [],
    reviews: [],
    priceRules: [],
    content: {
      ...EMPTY_SECTION_CONTENT,
      contact: { ...EMPTY_SECTION_CONTACT },
    },
    media: { ...EMPTY_SECTION_MEDIA },
    social: {},
    preview: false,
    onlineEnabled: false,
    mapsUrl: null,
    policiesHref: '',
    whatsappHref: null,
    bookHref: '#book',
    contactHref: '#contact',
    pages: undefined,
    enabledSections: [...VENUE_SECTION_IDS],
    user: null,
    ...overrides,
  };
}

const INR_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const EMAIL_PATTERN = /^[^\s@<>{}]+@[^\s@<>{}]+\.[A-Za-z]{2,}$/;

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export interface SectionToday {
  key: string;
  weekday: number;
  weekdayShort: string;
  day: number;
  monthShort: string;
}

function zonedParts(now: Date, timeZone: string): Intl.DateTimeFormatPart[] {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
  } catch {
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
  }
}

function partValue(parts: Intl.DateTimeFormatPart[], type: string): string {
  return parts.find((part) => part.type === type)?.value ?? '';
}

export function resolveZonedToday(timeZone = 'Asia/Kolkata', now: Date = new Date()): SectionToday {
  const parts = zonedParts(now, timeZone);
  const weekdayShort = partValue(parts, 'weekday');
  const day = Number(partValue(parts, 'day'));
  const monthShort = partValue(parts, 'month');
  const key = (() => {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone }).format(now);
    } catch {
      return now.toISOString().slice(0, 10);
    }
  })();

  return {
    key,
    weekday: WEEKDAY_INDEX[weekdayShort] ?? now.getDay(),
    weekdayShort: weekdayShort || 'Today',
    day: Number.isFinite(day) && day > 0 ? day : now.getDate(),
    monthShort: monthShort || '',
  };
}

export type SectionOpenStateStatus = 'open' | 'closed' | 'unknown';

export interface SectionOpenState {
  status: SectionOpenStateStatus;
  label: string | null;
}

function timeToMinutes(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isInteger(hours) || hours < 0 || hours > 24) return null;
  if (!Number.isInteger(minutes) || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function resolveOpenState(
  hours: SectionHour[],
  timeZone = 'Asia/Kolkata',
  now: Date = new Date(),
): SectionOpenState {
  const today = resolveZonedToday(timeZone, now);
  const todayHours = hours.find((hour) => hour.weekday === today.weekday);
  if (!todayHours) return { status: 'unknown', label: null };
  if (todayHours.isClosed) return { status: 'closed', label: 'Closed today' };

  const open = todayHours.openTime ? timeToMinutes(todayHours.openTime) : null;
  const close = todayHours.closeTime ? timeToMinutes(todayHours.closeTime) : null;
  if (open === null || close === null) return { status: 'unknown', label: null };

  const parts = zonedParts(now, timeZone);
  const nowMinutes = Number(partValue(parts, 'hour')) * 60 + Number(partValue(parts, 'minute'));
  const closeMinutes = close === 0 ? 24 * 60 : close;
  const openLabel = formatClockTime(todayHours.openTime);
  const closeLabel = formatClockTime(todayHours.closeTime);

  if (nowMinutes < open) {
    return { status: 'closed', label: openLabel ? `Opens ${openLabel}` : 'Closed now' };
  }
  if (nowMinutes >= closeMinutes) {
    return { status: 'closed', label: 'Closed now' };
  }
  return {
    status: 'open',
    label: closeLabel ? `Open now until ${closeLabel}` : 'Open now',
  };
}

export const SECTION_DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export const SECTION_DAY_FULL_LABELS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

const RULE_TYPE_LABELS: Record<SectionPriceRuleType, string> = {
  default: 'Standard rate',
  weekday: 'Weekday rate',
  weekend: 'Weekend rate',
  peak_hours: 'Peak hours',
  special_date: 'Special date',
};

const SECTION_NAV_IDS: VenueSectionId[] = [
  'live-availability',
  'pricing',
  'courts',
  'facilities',
  'gallery',
  'about',
  'location',
  'reviews',
  'faq',
  'contact',
];

export function cleanSectionText(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.replace(/\s+/g, ' ').trim();
  return normalized ? normalized : null;
}

export function formatSectionPrice(paise: number | null | undefined): string | null {
  if (typeof paise !== 'number' || !Number.isFinite(paise) || paise <= 0) return null;
  return INR_FORMATTER.format(Math.round(paise / 100));
}

export function formatSectionDate(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const date = new Date(`${match[1]}-${match[2]}-${match[3]}T12:00:00+05:30`);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatClockTime(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{1,2}):(\d{2})/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = match[2];
  if (!Number.isInteger(hours) || hours < 0 || hours > 23) return null;
  const suffix = hours >= 12 ? 'pm' : 'am';
  const display = hours % 12 === 0 ? 12 : hours % 12;
  return minutes === '00' ? `${display} ${suffix}` : `${display}:${minutes} ${suffix}`;
}

export function formatIndianPhone(value: string | null | undefined): string | null {
  const text = cleanSectionText(value);
  if (!text) return null;
  const digits = text.replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    const local = digits.slice(2);
    return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    const local = digits.slice(1);
    return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
  }
  return text;
}

export function phoneHref(value: string | null | undefined): string | null {
  const text = cleanSectionText(value);
  if (!text) return null;
  const digits = text.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return null;
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `tel:+91${digits}`;
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    return `tel:+${digits}`;
  }
  const prefix = text.startsWith('+') ? '+' : '';
  return `tel:${prefix}${digits}`;
}

export function emailHref(value: string | null | undefined): string | null {
  const text = cleanSectionText(value);
  if (!text || !EMAIL_PATTERN.test(text)) return null;
  return `mailto:${text}`;
}

export function safeImageUrl(value: string | null | undefined): string | null {
  const text = cleanSectionText(value);
  if (!text) return null;
  if (text.startsWith('/')) return text.startsWith('//') ? null : text;
  return safeExternalUrl(text);
}

function whatsappNumberDigits(value: string | null | undefined): string | null {
  const text = cleanSectionText(value);
  if (!text) return null;
  const digits = text.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15) return null;
  return digits;
}

function isWhatsAppHost(value: string): boolean {
  try {
    const host = new URL(value).hostname.toLowerCase();
    return host === 'wa.me' || host === 'api.whatsapp.com' || host === 'chat.whatsapp.com';
  } catch {
    return false;
  }
}

export function resolveWhatsAppHref(
  context: Pick<VenueSectionContext, 'whatsappHref' | 'content' | 'venue'>,
): string | null {
  const provided = safeExternalUrl(context.whatsappHref);
  if (provided && isWhatsAppHost(provided)) return provided;
  const digits =
    whatsappNumberDigits(context.content.contact.whatsapp) ??
    whatsappNumberDigits(context.venue.publicPhone);
  if (digits) return `https://wa.me/${digits}`;
  return null;
}

export function resolveMapsHref(
  context: Pick<VenueSectionContext, 'mapsUrl' | 'content' | 'venue'>,
): string | null {
  const direct =
    safeGoogleMapsUrl(context.mapsUrl) ??
    safeGoogleMapsUrl(context.content.contact.mapsUrl) ??
    safeGoogleMapsUrl(context.venue.googleMapsUrl);
  if (direct) return direct;

  const hasStructuredLocation =
    Boolean(context.venue.directionsUrl?.trim()) ||
    Boolean(context.venue.googlePlaceId?.trim()) ||
    (typeof context.venue.lat === 'number' &&
      typeof context.venue.lng === 'number' &&
      Number.isFinite(context.venue.lat) &&
      Number.isFinite(context.venue.lng));
  if (!hasStructuredLocation) return null;

  return resolveVenueMapsHref({
    directions_url: context.venue.directionsUrl,
    google_maps_url: context.venue.googleMapsUrl,
    google_place_id: context.venue.googlePlaceId,
    lat: context.venue.lat,
    lng: context.venue.lng,
    name: context.venue.name,
    address: context.venue.address,
    city: context.venue.city,
  });
}

export function resolveAddressLines(
  context: Pick<VenueSectionContext, 'content' | 'venue'>,
): string[] {
  const venue = context.venue;
  const lines: string[] = [];
  const address = cleanSectionText(context.content.contact.address) ?? cleanSectionText(venue.address);
  if (address) lines.push(address);
  const city = cleanSectionText(venue.city);
  const area = [venue.locality, venue.city, venue.state]
    .map((part) => cleanSectionText(part))
    .filter((part): part is string => Boolean(part))
    .join(', ');
  if (area && (!address || !city || !address.toLowerCase().includes(city.toLowerCase()))) {
    lines.push(area);
  }
  return lines;
}

export interface SectionContactChannels {
  phone: { label: string; href: string } | null;
  whatsapp: { label: string; href: string } | null;
  email: { label: string; href: string } | null;
  maps: { label: string; href: string } | null;
  addressLines: string[];
}

export function resolveContactChannels(context: VenueSectionContext): SectionContactChannels {
  const rawPhone = cleanSectionText(context.content.contact.phone) ?? cleanSectionText(context.venue.publicPhone);
  const formattedPhone = formatIndianPhone(rawPhone);
  const email = cleanSectionText(context.content.contact.email) ?? cleanSectionText(context.venue.publicEmail);
  const whatsapp = resolveWhatsAppHref(context);
  const maps = resolveMapsHref(context);
  return {
    phone: formattedPhone && phoneHref(rawPhone) ? { label: formattedPhone, href: phoneHref(rawPhone) as string } : null,
    whatsapp: whatsapp ? { label: 'WhatsApp', href: whatsapp } : null,
    email: email && emailHref(email) ? { label: email, href: emailHref(email) as string } : null,
    maps: maps ? { label: 'Get directions', href: maps } : null,
    addressLines: resolveAddressLines(context),
  };
}

export interface SectionFacility {
  key: string;
  label: string;
}

export function resolveFacilities(
  amenities: SectionVenueAmenity[],
  contentFacilities: string[],
): SectionFacility[] {
  const result: SectionFacility[] = [];
  const seen = new Set<string>();

  for (const amenity of amenities) {
    if (!amenity.available) continue;
    const label = cleanSectionText(amenity.label);
    if (!label) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ key: amenity.key || 'custom', label });
    if (result.length >= 16) return result;
  }

  for (const item of contentFacilities) {
    const label = cleanSectionText(item);
    if (!label) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const match = amenities.find((amenity) => cleanSectionText(amenity.label)?.toLowerCase() === key);
    result.push({ key: match?.key || 'custom', label });
    if (result.length >= 16) break;
  }

  return result;
}

export function courtGridClass(count: number): string {
  if (count <= 1) return 'grid gap-4';
  if (count === 2) return 'grid gap-4 sm:grid-cols-2';
  if (count >= 8) return 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4';
  return 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3';
}

export interface SectionGallery {
  cover: string | null;
  images: string[];
}

export function resolveGallery(
  media: SectionMedia,
  venue: Pick<SectionVenue, 'coverImage' | 'galleryImages'>,
): SectionGallery {
  const seen = new Set<string>();
  const all: string[] = [];

  const push = (value: string | null | undefined) => {
    const url = safeImageUrl(value);
    if (!url || seen.has(url)) return;
    seen.add(url);
    all.push(url);
  };

  push(media.heroImageUrl);
  push(venue.coverImage);
  for (const image of media.gallery) push(image);
  for (const image of venue.galleryImages) push(image);

  const cover = all[0] ?? null;
  return {
    cover,
    images: all.slice(cover ? 1 : 0, 24),
  };
}

export function resolvePricingRules(rules: SectionPriceRule[], limit = 6): SectionPriceRule[] {
  const result: SectionPriceRule[] = [];
  const seen = new Set<string>();
  for (const rule of rules) {
    if (!rule.isActive) continue;
    if (!Number.isFinite(rule.pricePerHourPaise) || rule.pricePerHourPaise <= 0) continue;
    const key = [
      rule.courtId ?? 'venue',
      cleanSectionText(rule.name)?.toLowerCase() ?? '',
      rule.pricePerHourPaise,
      (rule.daysOfWeek ?? []).join('-'),
      rule.startTime ?? '',
      rule.endTime ?? '',
      rule.startDate ?? '',
      rule.endDate ?? '',
    ].join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(rule);
    if (result.length >= limit) break;
  }
  return result;
}

export function resolveCourtPricePaise(
  courtId: string,
  rules: SectionPriceRule[],
  fallbackPaise: number,
): number | null {
  const prices = rules
    .filter((rule) => rule.isActive && rule.courtId === courtId && rule.pricePerHourPaise > 0)
    .map((rule) => rule.pricePerHourPaise);
  if (prices.length > 0) return Math.min(...prices);
  return fallbackPaise > 0 ? fallbackPaise : null;
}

function formatDayList(days: number[]): string {
  if (days.length === 7) return 'Every day';
  const contiguous = days.every((day, index) => index === 0 || day === days[index - 1] + 1);
  if (days.length >= 3 && contiguous) {
    return `${SECTION_DAY_LABELS[days[0]]} to ${SECTION_DAY_LABELS[days[days.length - 1]]}`;
  }
  return days.map((day) => SECTION_DAY_LABELS[day]).join(', ');
}

export function describeRuleSchedule(rule: SectionPriceRule): string | null {
  const parts: string[] = [];

  if (rule.daysOfWeek && rule.daysOfWeek.length > 0) {
    const days = Array.from(new Set(rule.daysOfWeek))
      .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6)
      .sort((first, second) => first - second);
    if (days.length > 0) parts.push(formatDayList(days));
  }

  const fromDate = formatSectionDate(rule.startDate);
  const toDate = formatSectionDate(rule.endDate);
  if (fromDate && toDate) parts.push(`${fromDate} to ${toDate}`);
  else if (fromDate) parts.push(`From ${fromDate}`);
  else if (toDate) parts.push(`Until ${toDate}`);

  const fromTime = formatClockTime(rule.startTime);
  const toTime = formatClockTime(rule.endTime);
  if (fromTime && toTime) parts.push(`${fromTime} to ${toTime}`);
  else if (fromTime) parts.push(`From ${fromTime}`);
  else if (toTime) parts.push(`Until ${toTime}`);

  return parts.length > 0 ? parts.join(', ') : null;
}

export function priceRuleLabel(rule: SectionPriceRule, courts: SectionCourt[]): string {
  const base = cleanSectionText(rule.name) ?? RULE_TYPE_LABELS[rule.ruleType] ?? 'Venue rate';
  if (!rule.courtId) return base;
  const court = courts.find((entry) => entry.id === rule.courtId);
  return court ? `${base} (${court.name})` : base;
}

export function sortHours(hours: SectionHour[]): SectionHour[] {
  return [...hours]
    .filter((hour) => Number.isInteger(hour.weekday) && hour.weekday >= 0 && hour.weekday <= 6)
    .sort((first, second) => first.weekday - second.weekday);
}

export function formatHourRange(hour: SectionHour): string {
  if (hour.isClosed) return 'Closed';
  const open = formatClockTime(hour.openTime);
  const close = formatClockTime(hour.closeTime);
  if (!open || !close) return 'Hours not listed';
  return `${open} to ${close}`;
}

function todayInIndia(today: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(today);
}

export function resolveActiveOffers(offers: SectionOffer[], today: Date = new Date()): SectionOffer[] {
  const todayKey = todayInIndia(today);
  return offers.filter((offer) => {
    if (!cleanSectionText(offer.title)) return false;
    return !offer.validUntil || offer.validUntil >= todayKey;
  });
}

export interface SectionNavLink {
  id: VenueSectionId;
  label: string;
  href: string;
}

export function resolveContactHref(
  context: Pick<VenueSectionContext, 'enabledSections'> & { contactHref?: string },
): string | null {
  return context.enabledSections.includes('contact') ? context.contactHref ?? '#contact' : null;
}

export function resolveSectionLinks(enabledSections: VenueSectionId[]): SectionNavLink[] {
  const enabled = new Set(enabledSections);
  return SECTION_NAV_IDS.filter((id) => enabled.has(id)).map((id) => ({
    id,
    label: VENUE_SECTION_LABELS[id],
    href: VENUE_SECTION_ANCHORS[id],
  }));
}

export interface SectionSocialLink {
  key: SectionSocialKey;
  label: string;
  href: string;
}

const SOCIAL_LABELS: Record<SectionSocialKey, string> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  website: 'Website',
  youtube: 'YouTube',
  x: 'X',
};

export function resolveSocialLinks(social: SectionSocialLinks): SectionSocialLink[] {
  const links: SectionSocialLink[] = [];
  for (const key of SECTION_SOCIAL_KEYS) {
    const raw = social[key];
    if (!raw) continue;
    const href = key === 'website' ? safeExternalUrl(raw) : safeSocialUrl(raw);
    if (!href) continue;
    links.push({ key, label: SOCIAL_LABELS[key], href });
  }
  return links;
}

import { isSlugValid } from '@/lib/slug';
import { isSafePublicImageUrl, safeExternalUrl, safeGoogleMapsUrl, safeSocialUrl } from '@/lib/url-safety';
import { validateMeaningfulText, validatePhoneStrict } from '@/lib/validation/inputs';
import { VENUE_THEME_IDS } from '@/lib/venue-theme';

export const ONBOARDING_STEP_COUNT = 8;

export interface OnboardingStepMeta {
  n: number;
  id: 'business' | 'venue' | 'location' | 'website' | 'courts' | 'pricing' | 'branding' | 'publish';
  label: string;
  title: string;
  body: string;
}

export const ONBOARDING_STEPS: readonly OnboardingStepMeta[] = [
  {
    n: 1,
    id: 'business',
    label: 'Business',
    title: 'First, tell us about your business.',
    body: 'These details create your owner profile and help players recognise who runs the venue.',
  },
  {
    n: 2,
    id: 'venue',
    label: 'Venue basics',
    title: 'Tell us about your turf.',
    body: 'Create the public profile players will see before they book.',
  },
  {
    n: 3,
    id: 'location',
    label: 'Location & map',
    title: 'Where should players go?',
    body: 'Add the address, paste a Google Maps link or enter coordinates, then confirm the pin. We never guess a location.',
  },
  {
    n: 4,
    id: 'website',
    label: 'Website address',
    title: 'Choose your booking address.',
    body: 'This becomes your shareable BookTurfly page. We check availability before you reserve it.',
  },
  {
    n: 5,
    id: 'courts',
    label: 'Courts & schedule',
    title: 'Set up your playing spaces.',
    body: 'Add the courts or grounds players can book and the hours you operate.',
  },
  {
    n: 6,
    id: 'pricing',
    label: 'Pricing & policies',
    title: 'Set your rates and booking rules.',
    body: 'Prices are shown in rupees. Booking totals are always recalculated on the server.',
  },
  {
    n: 7,
    id: 'branding',
    label: 'Photos & branding',
    title: 'Make this website yours.',
    body: 'Add real photos, amenities and a theme. The preview uses the same theme tokens as your public site.',
  },
  {
    n: 8,
    id: 'publish',
    label: 'Payments & publish',
    title: 'Review, agree and submit.',
    body: 'Check your public summary, confirm the declarations and submit the venue for review.',
  },
] as const;

export interface StepValidationResult {
  ok: boolean;
  message?: string;
  firstField?: string;
  step?: number;
}

export interface ReadinessCheck {
  key: string;
  label: string;
  ok: boolean;
  step: number;
}

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function record(value: unknown): UnknownRecord {
  return isRecord(value) ? value : {};
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : value === null || value === undefined ? '' : String(value);
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function numberValue(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const raw = typeof value === 'number' ? value : String(value).trim();
  if (raw === '') return null;
  const parsed = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

function fail(message: string, firstField?: string): StepValidationResult {
  return { ok: false, message, firstField };
}

export function clampWizardStep(value: unknown): number {
  const parsed = numberValue(value);
  if (parsed === null) return 1;
  return Math.max(1, Math.min(ONBOARDING_STEP_COUNT, Math.floor(parsed)));
}

export function wizardStepFromDraft(
  draft: { current_step?: unknown; payload?: unknown } | null | undefined,
): number {
  const payload = record(draft?.payload);
  return clampWizardStep(payload._wizard_step ?? draft?.current_step ?? 1);
}

export function stepProgress(step: unknown): { current: number; total: number; percent: number } {
  const current = clampWizardStep(step);
  return {
    current,
    total: ONBOARDING_STEP_COUNT,
    percent: Math.round((current / ONBOARDING_STEP_COUNT) * 100),
  };
}

export function toTenDigitPhone(value: unknown): string {
  const checked = validatePhoneStrict(text(value), 'IN');
  if (checked.valid) return checked.digits;
  return text(value).replace(/\D/g, '');
}

export function isValidIndianMobile(value: unknown): boolean {
  return validatePhoneStrict(text(value), 'IN').valid;
}

export function isValidPincode(value: unknown): boolean {
  return /^\d{6}$/.test(text(value).trim());
}

export function isValidTime(value: unknown): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(text(value).trim());
}

export function normalizeSlugInput(value: unknown): string {
  return text(value)
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function parseCoordinate(value: unknown): number | null {
  return numberValue(value);
}

export interface CoordinateResult {
  lat: number | null;
  lng: number | null;
  error: string | null;
}

export function validateCoordinatePair(latRaw: unknown, lngRaw: unknown): CoordinateResult {
  const hasLat = latRaw !== null && latRaw !== undefined && text(latRaw).trim() !== '';
  const hasLng = lngRaw !== null && lngRaw !== undefined && text(lngRaw).trim() !== '';

  if (!hasLat && !hasLng) return { lat: null, lng: null, error: null };
  if (hasLat !== hasLng) {
    return { lat: null, lng: null, error: 'Enter both latitude and longitude, or leave both blank.' };
  }

  const lat = parseCoordinate(latRaw);
  const lng = parseCoordinate(lngRaw);
  if (lat === null || lng === null) {
    return { lat: null, lng: null, error: 'Use decimal coordinates such as 19.2183 and 72.9781.' };
  }
  if (lat < -90 || lat > 90) return { lat: null, lng: null, error: 'Latitude must be between -90 and 90.' };
  if (lng < -180 || lng > 180) return { lat: null, lng: null, error: 'Longitude must be between -180 and 180.' };
  return { lat, lng, error: null };
}

/**
 * Reads coordinates that the owner explicitly included in a Google Maps URL.
 * This is parsing, not geocoding: short links and place names return null.
 */
export function extractCoordinatesFromMapsUrl(raw: unknown): { lat: number; lng: number } | null {
  const safe = safeGoogleMapsUrl(text(raw));
  if (!safe) return null;

  let url: URL;
  try {
    url = new URL(safe);
  } catch {
    return null;
  }

  const candidates: Array<[unknown, unknown]> = [];
  const query = url.searchParams.get('query') || url.searchParams.get('q') || url.searchParams.get('ll');
  if (query) {
    const parts = query.split(',').map((part) => part.trim());
    if (parts.length >= 2) candidates.push([parts[0], parts[1]]);
  }

  const placePin = url.pathname.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (placePin) candidates.push([placePin[1], placePin[2]]);

  const at = url.pathname.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (at) candidates.push([at[1], at[2]]);

  for (const [latRaw, lngRaw] of candidates) {
    const parsed = validateCoordinatePair(latRaw, lngRaw);
    if (!parsed.error && parsed.lat !== null && parsed.lng !== null) {
      return { lat: parsed.lat, lng: parsed.lng };
    }
  }
  return null;
}

const GOOGLE_REVIEW_HOSTS = [
  'google.com',
  'www.google.com',
  'search.google.com',
  'maps.google.com',
  'maps.app.goo.gl',
  'g.page',
  'share.google',
];

function isGoogleReviewHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return GOOGLE_REVIEW_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
}

export function safeGoogleReviewUrl(raw: unknown): string | null {
  const safe = safeExternalUrl(text(raw));
  if (!safe) return null;
  try {
    return isGoogleReviewHost(new URL(safe).hostname) ? safe : null;
  } catch {
    return null;
  }
}

function validateBusiness(data: UnknownRecord): StepValidationResult {
  const business = record(data.business);
  const ownerErr = validateMeaningfulText(business.owner_name, "Owner's full name", 2, 80);
  if (ownerErr) return fail(ownerErr, 'owner_name');
  const bizErr = validateMeaningfulText(business.business_name, 'Business name', 2, 120);
  if (bizErr) return fail(bizErr, 'business_name');
  if (text(business.legal_name).length > 160) {
    return fail('The legal business name is too long.', 'business_legal_name');
  }
  const contactPhone = text(business.contact_phone);
  if (contactPhone && !isValidIndianMobile(contactPhone)) {
    return fail('Enter an exact 10-digit Indian mobile number (starting with 6-9).', 'business_contact_phone');
  }
  const businessType = text(business.business_type);
  if (
    businessType &&
    !['individual', 'proprietorship', 'partnership', 'llp', 'private_limited', 'other'].includes(businessType)
  ) {
    return fail('Choose a valid business type.', 'business_type');
  }
  return { ok: true };
}

function validateVenueBasics(data: UnknownRecord): StepValidationResult {
  const venue = record(data.venue);
  const name = text(venue.venue_name).trim();
  const venueErr = validateMeaningfulText(name, 'Venue name', 3, 120);
  if (venueErr) return fail(venueErr, 'venue_name');
  if (!text(venue.category).trim()) return fail('Choose a venue category.', 'venue_category');
  if (text(venue.description).length > 800) {
    return fail('Keep the description under 800 characters.', 'venue_description');
  }
  const establishedYear = numberValue(venue.established_year);
  if (
    establishedYear !== null &&
    (!Number.isInteger(establishedYear) || establishedYear < 1900 || establishedYear > new Date().getFullYear())
  ) {
    return fail('Enter an established year between 1900 and this year.', 'venue_established_year');
  }
  const contactPhone = text(venue.contact_phone);
  if (contactPhone && !isValidIndianMobile(contactPhone)) {
    return fail('Enter an exact 10-digit venue contact number (starting with 6-9).', 'venue_contact_phone');
  }
  const website = text(venue.website).trim();
  if (website && !safeExternalUrl(website)) {
    return fail('The website must be a public HTTPS link, for example https://example.com.', 'venue_website');
  }
  return { ok: true };
}

function validateLocation(data: UnknownRecord): StepValidationResult {
  const venue = record(data.venue);
  const addressErr = validateMeaningfulText(venue.address_line, 'Street address', 5, 300);
  if (addressErr) return fail(addressErr, 'venue_address_line');
  const localityErr = validateMeaningfulText(venue.locality, 'Locality', 2, 80);
  if (localityErr) return fail(localityErr, 'venue_locality');
  const cityErr = validateMeaningfulText(venue.city, 'City', 2, 80);
  if (cityErr) return fail(cityErr, 'venue_city');
  const stateErr = validateMeaningfulText(venue.state, 'State', 2, 80);
  if (stateErr) return fail(stateErr, 'venue_state');
  if (!isValidPincode(venue.pincode)) return fail('Enter a valid 6-digit Indian PIN code.', 'venue_pincode');
  if (text(venue.landmark).length > 160) return fail('Keep the landmark under 160 characters.', 'venue_landmark');

  const mapsUrl = text(venue.google_maps_url).trim();
  if (mapsUrl && !safeGoogleMapsUrl(mapsUrl)) {
    return fail('Use a Google Maps HTTPS link, for example a maps.app.goo.gl share link.', 'venue_google_maps_url');
  }

  const coordinates = validateCoordinatePair(venue.lat, venue.lng);
  if (coordinates.error) return fail(coordinates.error, coordinates.error.includes('Latitude') ? 'venue_lat' : 'venue_lng');
  if (!mapsUrl && (coordinates.lat === null || coordinates.lng === null)) {
    return fail('Add a Google Maps link or enter the venue coordinates.', 'venue_google_maps_url');
  }
  if (venue.map_confirmed !== true) {
    return fail('Confirm that the map link or coordinates point to the venue entrance.', 'venue_map_confirmed');
  }

  const businessStatus = text(venue.google_business_status);
  if (businessStatus && !['yes_verified', 'yes_unverified', 'no', 'not_sure'].includes(businessStatus)) {
    return fail('Choose a valid Google Business Profile status.', 'venue_google_business_status');
  }
  const businessUrl = text(venue.google_business_url).trim();
  if (businessUrl && !safeExternalUrl(businessUrl)) {
    return fail('Use a public HTTPS Google Business Profile link.', 'venue_google_business_url');
  }
  const reviewUrl = text(venue.google_review_url).trim();
  if (reviewUrl && !safeGoogleReviewUrl(reviewUrl)) {
    return fail('Use a Google review link from g.page, maps.app.goo.gl or Google.', 'venue_google_review_url');
  }
  return { ok: true };
}

function validateWebsiteAddress(data: UnknownRecord): StepValidationResult {
  const slug = text(data.slug).trim();
  if (!slug) return fail('Choose a website address.', 'venue_slug');
  if (slug.length > 60) return fail('Keep the website address under 60 characters.', 'venue_slug');
  if (!isSlugValid(slug)) {
    return fail('Use 3-60 lowercase letters, numbers or single hyphens. Reserved names are not allowed.', 'venue_slug');
  }
  return { ok: true };
}

function validateCourtsAndSchedule(data: UnknownRecord): StepValidationResult {
  const sports = list(data.sports).map((sport) => text(sport).trim()).filter(Boolean);
  if (sports.length === 0) return fail('Select at least one sport.', 'sports');
  if (sports.length > 12) return fail('Select up to 12 sports.', 'sports');

  const courts = list(data.courts);
  if (courts.length === 0) return fail('Add at least one court or ground.', 'court_0_name');
  if (courts.length > 20) return fail('Up to 20 courts are supported.', 'court_0_name');

  for (let index = 0; index < courts.length; index += 1) {
    const court = record(courts[index]);
    if (!text(court.name).trim()) return fail(`Name court ${index + 1}.`, `court_${index}_name`);
    if (text(court.name).length > 80) return fail(`Court ${index + 1} name is too long.`, `court_${index}_name`);
    if (!text(court.sport).trim()) return fail(`Choose a sport for court ${index + 1}.`, `court_${index}_sport`);
    const duration = numberValue(court.duration);
    if (duration === null || !Number.isInteger(duration) || duration < 15 || duration > 180) {
      return fail(`Court ${index + 1} duration must be between 15 and 180 minutes.`, `court_${index}_duration`);
    }
    const buffer = numberValue(court.buffer_minutes);
    if (buffer !== null && (!Number.isInteger(buffer) || buffer < 0 || buffer > 60)) {
      return fail(`Court ${index + 1} buffer must be between 0 and 60 minutes.`, `court_${index}_buffer`);
    }
    const capacity = numberValue(court.capacity);
    if (capacity !== null && (!Number.isInteger(capacity) || capacity < 1 || capacity > 100)) {
      return fail(`Court ${index + 1} capacity must be between 1 and 100.`, `court_${index}_capacity`);
    }
  }

  const hours = list(data.hours);
  if (hours.length !== 7) return fail('Add opening hours for all seven days.', 'hours_0_open');
  const weekdays = new Set<number>();
  let openDays = 0;
  for (let index = 0; index < hours.length; index += 1) {
    const hour = record(hours[index]);
    const weekday = numberValue(hour.weekday);
    if (weekday === null || !Number.isInteger(weekday) || weekday < 0 || weekday > 6) {
      return fail('Opening hours contain an invalid day.', `hours_${index}_open`);
    }
    if (weekdays.has(weekday)) return fail('Opening hours contain a duplicate day.', `hours_${index}_open`);
    weekdays.add(weekday);
    if (hour.closed === true) continue;
    openDays += 1;
    if (!isValidTime(hour.open)) return fail('Enter a valid opening time.', `hours_${index}_open`);
    if (!isValidTime(hour.close)) return fail('Enter a valid closing time.', `hours_${index}_close`);
    if (text(hour.open) === text(hour.close)) {
      return fail('Opening and closing times must be different.', `hours_${index}_close`);
    }
  }
  if (openDays === 0) return fail('Keep at least one day open for bookings.', 'hours_0_open');
  return { ok: true };
}

function validatePricingAndPolicies(data: UnknownRecord): StepValidationResult {
  const pricing = record(data.pricing);
  const weekday = numberValue(pricing.weekday_paise);
  const weekend = numberValue(pricing.weekend_paise);
  if (weekday === null || !Number.isInteger(weekday) || weekday < 5000 || weekday > 5_000_000) {
    return fail('Weekday price must be between ₹50 and ₹50,000 per hour.', 'pricing_weekday');
  }
  if (weekend === null || !Number.isInteger(weekend) || weekend < 5000 || weekend > 5_000_000) {
    return fail('Weekend price must be between ₹50 and ₹50,000 per hour.', 'pricing_weekend');
  }
  const duration = numberValue(pricing.duration);
  if (duration === null || !Number.isInteger(duration) || duration < 15 || duration > 180) {
    return fail('Default session length must be between 15 and 180 minutes.', 'pricing_duration');
  }

  const policies = record(data.policies);
  const cancellation = numberValue(policies.cancellation_hours);
  if (cancellation === null || !Number.isInteger(cancellation) || cancellation < 0 || cancellation > 72) {
    return fail('Cancellation notice must be between 0 and 72 hours.', 'policies_cancellation_hours');
  }
  const refund = numberValue(policies.refund_percentage);
  if (refund === null || !Number.isInteger(refund) || refund < 0 || refund > 100) {
    return fail('Refund percentage must be between 0 and 100.', 'policies_refund_percentage');
  }
  const reschedule = numberValue(policies.reschedule_hours);
  if (reschedule === null || !Number.isInteger(reschedule) || reschedule < 0 || reschedule > 72) {
    return fail('Reschedule notice must be between 0 and 72 hours.', 'policies_reschedule_hours');
  }
  if (text(policies.rain_policy).length > 500) {
    return fail('Keep the rain policy under 500 characters.', 'policies_rain_policy');
  }
  const paymentPolicy = text(policies.payment_policy) || 'pay_at_venue';
  if (!['pay_at_venue', 'full_online', 'advance_online'].includes(paymentPolicy)) {
    return fail('Choose a valid payment mode.', 'policies_payment_policy');
  }
  if (paymentPolicy === 'advance_online') {
    const advance = numberValue(policies.advance_percent);
    if (advance === null || !Number.isInteger(advance) || advance < 1 || advance > 100) {
      return fail('Advance percentage must be between 1 and 100.', 'policies_advance_percent');
    }
  }
  return { ok: true };
}

function validateBranding(data: UnknownRecord): StepValidationResult {
  const assets = record(data.assets);
  const cover = text(assets.cover_image).trim();
  if (!cover) return fail('Upload a cover photo before continuing.', 'assets_cover_image');
  if (!isSafePublicImageUrl(cover)) {
    return fail('Upload the cover photo through BookTurfly or use an approved HTTPS image host.', 'assets_cover_image');
  }
  const logo = text(assets.logo_url).trim();
  if (logo && !isSafePublicImageUrl(logo)) {
    return fail('Upload the logo through BookTurfly or use an approved HTTPS image host.', 'assets_logo_url');
  }
  const gallery = list(assets.gallery_images).map((image) => text(image).trim()).filter(Boolean);
  if (gallery.length > 12) return fail('Add up to 12 gallery photos.', 'assets_gallery_images');
  if (gallery.some((image) => !isSafePublicImageUrl(image))) {
    return fail('One or more gallery photos are not from approved storage.', 'assets_gallery_images');
  }
  if (list(assets.amenities).length > 30) return fail('Keep the amenities list to 30 items.', 'assets_amenities');

  const branding = record(data.branding);
  const theme = text(branding.theme) || 'field-green';
  if (!(VENUE_THEME_IDS as readonly string[]).includes(theme)) {
    return fail('Choose a valid website theme.', 'branding_theme');
  }
  const accent = text(branding.accent).trim();
  if (accent && !/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(accent)) {
    return fail('Use a 3 or 6 digit hex accent colour, or leave it blank.', 'branding_accent');
  }
  if (text(branding.seo_title).length > 160) {
    return fail('Keep the SEO title under 160 characters.', 'branding_seo_title');
  }
  if (text(branding.seo_description).length > 300) {
    return fail('Keep the SEO description under 300 characters.', 'branding_seo_description');
  }

  const socials = record(branding.socials);
  for (const key of ['instagram', 'facebook', 'youtube', 'x'] as const) {
    const value = text(socials[key]).trim();
    if (value && !safeSocialUrl(value)) {
      return fail(`The ${key} link must be a valid HTTPS profile link.`, `branding_social_${key}`);
    }
  }
  const website = text(socials.website).trim();
  if (website && !safeExternalUrl(website)) {
    return fail('The website social link must be a public HTTPS link.', 'branding_social_website');
  }
  return { ok: true };
}

function validateDeclarations(data: UnknownRecord): StepValidationResult {
  const declarations = record(data.declarations);
  if (declarations.accurate !== true) {
    return fail('Confirm that the business, venue, location and pricing details are accurate.', 'declaration_accurate');
  }
  if (declarations.photo_rights !== true) {
    return fail('Confirm that you own or have permission to publish the uploaded photos.', 'declaration_photo_rights');
  }
  if (declarations.terms !== true) {
    return fail('Confirm that you understand the review and publication rules.', 'declaration_terms');
  }
  return { ok: true };
}

export function validateStep(step: unknown, data: unknown): StepValidationResult {
  const safeStep = clampWizardStep(step);
  const source = record(data);
  switch (safeStep) {
    case 1:
      return validateBusiness(source);
    case 2:
      return validateVenueBasics(source);
    case 3:
      return validateLocation(source);
    case 4:
      return validateWebsiteAddress(source);
    case 5:
      return validateCourtsAndSchedule(source);
    case 6:
      return validatePricingAndPolicies(source);
    case 7:
      return validateBranding(source);
    case 8:
      return validateDeclarations(source);
    default:
      return { ok: true };
  }
}

export interface PublishContext {
  phoneVerified: boolean;
  reservedSlug?: string | null;
}

export function validatePublishReadiness(data: unknown, context: PublishContext): StepValidationResult {
  if (!context.phoneVerified) {
    return fail('Verify your mobile number before submitting. Use the verify link to finish OTP verification.', 'verify-mobile');
  }
  const source = record(data);
  const slug = text(source.slug).trim();
  if (!context.reservedSlug || context.reservedSlug !== slug) {
    return fail('Reserve this exact website address before submitting.', 'venue_slug');
  }
  for (let step = 1; step <= 7; step += 1) {
    const result = validateStep(step, source);
    if (!result.ok) {
      return {
        ...result,
        message: `Step ${step} (${ONBOARDING_STEPS[step - 1].label}): ${result.message}`,
        step,
      };
    }
  }
  const declarations = validateDeclarations(source);
  if (!declarations.ok) return declarations;
  return { ok: true };
}

export function readinessChecks(data: unknown, context: PublishContext): ReadinessCheck[] {
  const source = record(data);
  const slug = text(source.slug).trim();
  return [
    {
      key: 'mobile',
      label: 'Mobile verified',
      ok: context.phoneVerified,
      step: 1,
    },
    {
      key: 'business',
      label: 'Business identity',
      ok: validateStep(1, source).ok,
      step: 1,
    },
    {
      key: 'venue',
      label: 'Venue basics',
      ok: validateStep(2, source).ok,
      step: 2,
    },
    {
      key: 'location',
      label: 'Location & map confirmed',
      ok: validateStep(3, source).ok,
      step: 3,
    },
    {
      key: 'website',
      label: 'Website address reserved',
      ok: validateStep(4, source).ok && Boolean(context.reservedSlug) && context.reservedSlug === slug,
      step: 4,
    },
    {
      key: 'courts',
      label: 'Courts & schedule',
      ok: validateStep(5, source).ok,
      step: 5,
    },
    {
      key: 'pricing',
      label: 'Pricing & policies',
      ok: validateStep(6, source).ok,
      step: 6,
    },
    {
      key: 'branding',
      label: 'Photos & branding',
      ok: validateStep(7, source).ok,
      step: 7,
    },
    {
      key: 'declarations',
      label: 'Declarations accepted',
      ok: validateStep(8, source).ok,
      step: 8,
    },
  ];
}

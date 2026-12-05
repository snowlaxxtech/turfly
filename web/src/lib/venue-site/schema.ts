import { z } from 'zod';
import { safeExternalUrl, safeGoogleMapsUrl, safeSocialUrl } from '@/lib/url-safety';
import { VENUE_ARCHETYPE_IDS } from '@/lib/venue-templates/archetypes';
import { normalizeSectionOrder, normalizeSectionToggles, normalizeSiteAccent } from './registry';
import { DEFAULT_SITE_TEMPLATE_ID, createDefaultSiteConfig } from './templates';
import {
  SITE_CONFIG_VERSION,
  SITE_COLOR_MODES,
  SITE_FONT_PAIR_IDS,
  SITE_HERO_STYLE_IDS,
  SITE_LANGUAGE_CODES,
  SITE_PALETTE_IDS,
  SITE_RADIUS_STYLE_IDS,
  SITE_SOCIAL_KEYS,
  SITE_TEMPLATE_IDS,
  isSiteTemplateId,
  type SiteCoaching,
  type SiteConfig,
  type SiteContactContent,
  type SiteContent,
  type SiteEvent,
  type SiteFaqItem,
  type SiteIndexingCheck,
  type SiteIndexingReadiness,
  type SiteMedia,
  type SiteOffer,
  type SiteSocialLinks,
  type SiteTemplateId,
} from './types';

const MAX_JSON_LENGTH = 100_000;
const MAX_URL_LENGTH = 2048;
const MAX_GALLERY_IMAGES = 24;
const MAX_HIGHLIGHTS = 8;
const MAX_FACILITIES = 16;
const MAX_OFFERS = 8;
const MAX_EVENTS = 8;
const MAX_RULES = 20;
const MAX_FAQ = 12;
const MAX_PROGRAMS = 6;

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;
const MARKUP_CHARS = /[<>{}`\\]/;
const DANGEROUS_PATTERN = /javascript:|url\s*\(|expression\s*\(/i;
const UNSAFE_URL_CHARS = /[\u0000-\u001F\u007F\s<>{}`\\]/;
const EMAIL_PATTERN = /^[^\s@<>{}`\\]+@[^\s@<>{}`\\]+\.[A-Za-z]{2,}$/;
const PHONE_PATTERN = /^\+?[0-9][0-9\s()-]{5,19}$/;
const HEX_COLOR = /^#[0-9a-f]{6}$/;
const PLACEHOLDER_PATTERN = /\b(lorem ipsum|placeholder|tbd|to be (?:determined|confirmed)|coming soon|sample (?:venue|text|content)|dummy)\b/i;

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function coerceConfigRecord(input: unknown): UnknownRecord {
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed || trimmed.length > MAX_JSON_LENGTH) return {};
    try {
      const parsed: unknown = JSON.parse(trimmed);
      return isRecord(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return isRecord(input) ? input : {};
}

function cleanPublicText(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.replace(/\s+/g, ' ').trim();
  if (!normalized || normalized.length > maxLength) return null;
  if (CONTROL_CHARS.test(normalized) || MARKUP_CHARS.test(normalized) || DANGEROUS_PATTERN.test(normalized)) return null;
  return normalized;
}

function cleanMediaUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) return null;
  if (UNSAFE_URL_CHARS.test(trimmed)) return null;
  if (trimmed.startsWith('/')) return trimmed.startsWith('//') ? null : trimmed;
  return safeExternalUrl(trimmed);
}

function cleanMapsUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return safeGoogleMapsUrl(value);
}

function cleanPhone(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!PHONE_PATTERN.test(trimmed)) return null;
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return null;
  return trimmed;
}

function cleanEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 254) return null;
  if (CONTROL_CHARS.test(trimmed) || MARKUP_CHARS.test(trimmed)) return null;
  return EMAIL_PATTERN.test(trimmed) ? trimmed : null;
}

function cleanDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const date = new Date(`${match[1]}-${match[2]}-${match[3]}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10) === trimmed ? trimmed : null;
}

function normalizeTextList(value: unknown, maxItems: number, maxLength: number): string[] {
  if (!Array.isArray(value)) return [];
  const items: string[] = [];
  for (const item of value) {
    const cleaned = cleanPublicText(item, maxLength);
    if (cleaned && !items.includes(cleaned)) items.push(cleaned);
    if (items.length >= maxItems) break;
  }
  return items;
}

function normalizeUrlList(value: unknown, maxItems: number): string[] {
  if (!Array.isArray(value)) return [];
  const urls: string[] = [];
  for (const item of value) {
    const cleaned = cleanMediaUrl(item);
    if (cleaned && !urls.includes(cleaned)) urls.push(cleaned);
    if (urls.length >= maxItems) break;
  }
  return urls;
}

function normalizeOffers(value: unknown): SiteOffer[] {
  if (!Array.isArray(value)) return [];
  const offers: SiteOffer[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    const title = cleanPublicText(item.title, 80);
    if (!title) continue;
    offers.push({
      title,
      description: cleanPublicText(item.description, 240),
      badge: cleanPublicText(item.badge, 24),
      validUntil: cleanDate(item.validUntil),
    });
    if (offers.length >= MAX_OFFERS) break;
  }
  return offers;
}

function normalizeEvents(value: unknown): SiteEvent[] {
  if (!Array.isArray(value)) return [];
  const events: SiteEvent[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    const title = cleanPublicText(item.title, 100);
    if (!title) continue;
    events.push({
      title,
      description: cleanPublicText(item.description, 300),
      schedule: cleanPublicText(item.schedule, 120),
    });
    if (events.length >= MAX_EVENTS) break;
  }
  return events;
}

function normalizeFaq(value: unknown): SiteFaqItem[] {
  if (!Array.isArray(value)) return [];
  const faq: SiteFaqItem[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    const question = cleanPublicText(item.question, 160);
    const answer = cleanPublicText(item.answer, 500);
    if (!question || !answer) continue;
    faq.push({ question, answer });
    if (faq.length >= MAX_FAQ) break;
  }
  return faq;
}

function normalizeCoaching(value: unknown): SiteCoaching | null {
  if (!isRecord(value)) return null;
  const title = cleanPublicText(value.title, 100);
  if (!title) return null;
  return {
    title,
    description: cleanPublicText(value.description, 300),
    programs: normalizeTextList(value.programs, MAX_PROGRAMS, 60),
  };
}

function normalizeSocialLinks(value: unknown): SiteSocialLinks {
  const source = isRecord(value) ? value : {};
  const links: SiteSocialLinks = {};
  for (const key of SITE_SOCIAL_KEYS) {
    const raw = source[key];
    if (typeof raw !== 'string') continue;
    const url = key === 'website' ? safeExternalUrl(raw) : safeSocialUrl(raw);
    if (url) links[key] = url;
  }
  return links;
}

function normalizeMedia(value: unknown, defaults: SiteMedia): SiteMedia {
  if (!isRecord(value)) return clone(defaults);
  return {
    logoUrl: cleanMediaUrl(value.logoUrl),
    heroImageUrl: cleanMediaUrl(value.heroImageUrl),
    gallery: normalizeUrlList(value.gallery, MAX_GALLERY_IMAGES),
  };
}

function optionalTextSchema(maxLength: number, fallback: string | null) {
  return z
    .preprocess((value) => (value === undefined ? fallback : cleanPublicText(value, maxLength)), z.string().nullable())
    .catch(fallback);
}

function createContactSchema(defaults: SiteContactContent) {
  return z
    .object({
      phone: z
        .preprocess((value) => (value === undefined ? defaults.phone : cleanPhone(value)), z.string().nullable())
        .catch(defaults.phone),
      whatsapp: z
        .preprocess((value) => (value === undefined ? defaults.whatsapp : cleanPhone(value)), z.string().nullable())
        .catch(defaults.whatsapp),
      email: z
        .preprocess((value) => (value === undefined ? defaults.email : cleanEmail(value)), z.string().nullable())
        .catch(defaults.email),
      address: optionalTextSchema(240, defaults.address),
      mapsUrl: z
        .preprocess((value) => (value === undefined ? defaults.mapsUrl : cleanMapsUrl(value)), z.string().nullable())
        .catch(defaults.mapsUrl),
    })
    .catch(() => clone(defaults));
}

function createContentSchema(defaults: SiteContent) {
  return z
    .object({
      headline: optionalTextSchema(120, defaults.headline),
      subheadline: optionalTextSchema(160, defaults.subheadline),
      about: optionalTextSchema(2000, defaults.about),
      highlights: z
        .unknown()
        .transform((value) =>
          value === undefined ? clone(defaults.highlights) : normalizeTextList(value, MAX_HIGHLIGHTS, 80),
        )
        .catch(() => clone(defaults.highlights)),
      facilities: z
        .unknown()
        .transform((value) =>
          value === undefined ? clone(defaults.facilities) : normalizeTextList(value, MAX_FACILITIES, 60),
        )
        .catch(() => clone(defaults.facilities)),
      offers: z
        .unknown()
        .transform((value) => (value === undefined ? clone(defaults.offers) : normalizeOffers(value)))
        .catch(() => clone(defaults.offers)),
      events: z
        .unknown()
        .transform((value) => (value === undefined ? clone(defaults.events) : normalizeEvents(value)))
        .catch(() => clone(defaults.events)),
      coaching: z
        .unknown()
        .transform((value) => (value === undefined ? clone(defaults.coaching) : normalizeCoaching(value)))
        .catch(() => clone(defaults.coaching)),
      rules: z
        .unknown()
        .transform((value) => (value === undefined ? clone(defaults.rules) : normalizeTextList(value, MAX_RULES, 160)))
        .catch(() => clone(defaults.rules)),
      faq: z
        .unknown()
        .transform((value) => (value === undefined ? clone(defaults.faq) : normalizeFaq(value)))
        .catch(() => clone(defaults.faq)),
      seoTitle: optionalTextSchema(70, defaults.seoTitle),
      seoDescription: optionalTextSchema(320, defaults.seoDescription),
      contact: createContactSchema(defaults.contact),
    })
    .catch(() => clone(defaults));
}

function buildSiteConfigSchema(templateId: SiteTemplateId) {
  const defaults = createDefaultSiteConfig(templateId);
  const objectSchema = z.object({
    version: z.literal(SITE_CONFIG_VERSION).catch(SITE_CONFIG_VERSION),
    templateId: z.enum(SITE_TEMPLATE_IDS).catch(defaults.templateId),
    archetypeId: z.enum(VENUE_ARCHETYPE_IDS).nullable().optional().catch(undefined),
    proSpecs: z
      .object({
        groundSize: optionalTextSchema(40, null).transform((v) => v ?? undefined),
        roofHeight: optionalTextSchema(40, null).transform((v) => v ?? undefined),
        turfSurface: optionalTextSchema(40, null).transform((v) => v ?? undefined),
      })
      .optional()
      .catch(undefined),
    palette: z.enum(SITE_PALETTE_IDS).catch(defaults.palette),
    accent: z
      .preprocess((value) => normalizeSiteAccent(value, defaults.accent), z.string().regex(HEX_COLOR))
      .catch(defaults.accent),
    mode: z.enum(SITE_COLOR_MODES).catch(defaults.mode),
    fontPair: z.enum(SITE_FONT_PAIR_IDS).catch(defaults.fontPair),
    radiusStyle: z.enum(SITE_RADIUS_STYLE_IDS).catch(defaults.radiusStyle),
    heroStyle: z.enum(SITE_HERO_STYLE_IDS).catch(defaults.heroStyle),
    sectionOrder: z
      .unknown()
      .transform((value) => normalizeSectionOrder(value === undefined ? defaults.sectionOrder : value))
      .catch(() => [...defaults.sectionOrder]),
    sectionToggles: z
      .unknown()
      .transform((value) =>
        normalizeSectionToggles(value === undefined ? defaults.sectionToggles : value, defaults.sectionToggles),
      )
      .catch(() => ({ ...defaults.sectionToggles })),
    content: createContentSchema(defaults.content),
    media: z
      .unknown()
      .transform((value) => normalizeMedia(value, defaults.media))
      .catch(() => clone(defaults.media)),
    social: z
      .unknown()
      .transform((value) => (value === undefined ? clone(defaults.social) : normalizeSocialLinks(value)))
      .catch(() => clone(defaults.social)),
    language: z.enum(SITE_LANGUAGE_CODES).catch(defaults.language),
  });
  return z.preprocess(coerceConfigRecord, objectSchema);
}

type SiteConfigSchema = ReturnType<typeof buildSiteConfigSchema>;

const schemaCache = new Map<SiteTemplateId, SiteConfigSchema>();

function getSiteConfigSchema(templateId: SiteTemplateId): SiteConfigSchema {
  const cached = schemaCache.get(templateId);
  if (cached) return cached;
  const schema = buildSiteConfigSchema(templateId);
  schemaCache.set(templateId, schema);
  return schema;
}

export type { SiteConfigSchema };

export function createSiteConfigSchema(templateId: SiteTemplateId = DEFAULT_SITE_TEMPLATE_ID): SiteConfigSchema {
  return getSiteConfigSchema(templateId);
}

export interface ParseSiteConfigOptions {
  templateId?: SiteTemplateId;
}

function selectTemplateId(raw: UnknownRecord, fallback?: SiteTemplateId): SiteTemplateId {
  return isSiteTemplateId(raw.templateId) ? raw.templateId : fallback ?? DEFAULT_SITE_TEMPLATE_ID;
}

export interface SiteConfigIssue {
  path: string;
  message: string;
}

export interface SiteConfigParseResult {
  success: boolean;
  config: SiteConfig;
  issues: SiteConfigIssue[];
}

export function parseSiteConfig(input: unknown, options: ParseSiteConfigOptions = {}): SiteConfig {
  const raw = coerceConfigRecord(input);
  const templateId = selectTemplateId(raw, options.templateId);
  const result = getSiteConfigSchema(templateId).safeParse(raw);
  return result.success ? result.data : createDefaultSiteConfig(templateId);
}

export function safeParseSiteConfig(input: unknown, options: ParseSiteConfigOptions = {}): SiteConfigParseResult {
  const raw = coerceConfigRecord(input);
  const templateId = selectTemplateId(raw, options.templateId);
  const result = getSiteConfigSchema(templateId).safeParse(raw);
  if (result.success) {
    return { success: true, config: result.data, issues: [] };
  }
  return {
    success: false,
    config: createDefaultSiteConfig(templateId),
    issues: result.error.issues.map((issue) => ({
      path: issue.path.map(String).join('.'),
      message: issue.message,
    })),
  };
}

export function hasPlaceholderContent(content: SiteContent): boolean {
  const texts: Array<string | null> = [
    content.headline,
    content.subheadline,
    content.about,
    content.seoTitle,
    content.seoDescription,
    ...content.highlights,
    ...content.facilities,
    ...content.rules,
    ...content.offers.flatMap((offer) => [offer.title, offer.description, offer.badge]),
    ...content.events.flatMap((event) => [event.title, event.description, event.schedule]),
    content.coaching?.title ?? null,
    content.coaching?.description ?? null,
    ...(content.coaching?.programs ?? []),
    ...content.faq.flatMap((item) => [item.question, item.answer]),
    content.contact.address,
  ];
  return texts.some((text) => typeof text === 'string' && PLACEHOLDER_PATTERN.test(text));
}

export function assessSiteIndexingReadiness(
  input: unknown,
  options: ParseSiteConfigOptions = {},
): SiteIndexingReadiness {
  const config = parseSiteConfig(input, options);
  const { content, media, sectionToggles } = config;
  const checks: SiteIndexingCheck[] = [];

  function add(id: string, label: string, ok: boolean, weight: number, blocking: boolean) {
    checks.push({ id, label, ok, weight, blocking });
  }

  const headline = content.headline ?? '';
  add('headline', 'A specific headline of 12 to 90 characters', headline.length >= 12 && headline.length <= 90, 10, true);

  const about = content.about ?? '';
  add('about', 'About copy of at least 120 characters', about.length >= 120, 20, true);

  const seoTitle = content.seoTitle ?? '';
  add('seo-title', 'SEO title of 15 to 70 characters', seoTitle.length >= 15 && seoTitle.length <= 70, 10, true);

  const seoDescription = content.seoDescription ?? '';
  add(
    'seo-description',
    'SEO description of 70 to 320 characters',
    seoDescription.length >= 70 && seoDescription.length <= 320,
    15,
    true,
  );

  add('hero-image', 'A hero image for previews and social cards', Boolean(media.heroImageUrl), 10, true);
  add('gallery', 'A gallery of at least three photos', sectionToggles.gallery && media.gallery.length >= 3, 5, true);

  const { contact } = content;
  add(
    'contact',
    'A public phone, WhatsApp or email',
    Boolean(contact.phone || contact.whatsapp || contact.email),
    10,
    true,
  );
  add('location', 'A street address and a maps link', Boolean(contact.address && contact.mapsUrl), 5, true);
  add('faq', 'At least two owner-written FAQs', sectionToggles.faq && content.faq.length >= 2, 5, false);
  add('facilities', 'At least three facilities', content.facilities.length >= 3, 5, false);

  const coreSections = ['hero', 'live-availability', 'pricing', 'courts', 'contact'] as const;
  add(
    'core-sections',
    'Hero, availability, pricing, courts and contact enabled',
    coreSections.every((id) => sectionToggles[id]),
    10,
    true,
  );
  add('no-placeholders', 'No placeholder or unfinished copy', !hasPlaceholderContent(content), 0, true);

  const totalWeight = checks.reduce((sum, check) => sum + check.weight, 0);
  const earned = checks.reduce((sum, check) => sum + (check.ok ? check.weight : 0), 0);
  const score = totalWeight > 0 ? Math.round((earned / totalWeight) * 100) : 0;
  const blockers = checks.filter((check) => check.blocking && !check.ok).map((check) => check.id);

  return { indexable: blockers.length === 0 && score >= 75, score, checks, blockers };
}

export function isSiteIndexingReady(input: unknown, options: ParseSiteConfigOptions = {}): boolean {
  return assessSiteIndexingReadiness(input, options).indexable;
}

import {
  isVenueArchetypeId,
  VENUE_ARCHETYPE_IDS,
  type VenueArchetypeId,
} from '@/lib/venue-templates/archetypes';

/**
 * Non-destructive feature flags.
 * - Custom Studio stays in the codebase but is hidden by default so turf owners
 *   get a fast, focused template picker instead of complex drag-and-drop chrome.
 * - ACTIVE_TEMPLATE_IDS promotes the 4 cleanest mobile-first templates by default
 *   while keeping all 8 archetypes functional for existing venues or opt-in overrides.
 */
export const ENABLE_CUSTOM_STUDIO =
  process.env.NEXT_PUBLIC_ENABLE_CUSTOM_STUDIO === 'true';

export const PRIMARY_TEMPLATE_IDS: readonly VenueArchetypeId[] = [
  'floodlight-pro',
  'pavilion-club',
  'court-precision',
  'sunday-league',
] as const;

export function getActiveTemplateIds(): readonly VenueArchetypeId[] {
  const raw = (process.env.NEXT_PUBLIC_ACTIVE_TEMPLATES || '').trim();
  if (!raw) return PRIMARY_TEMPLATE_IDS;
  const parsed = raw
    .split(',')
    .map((s) => s.trim())
    .filter(isVenueArchetypeId);
  return parsed.length > 0 ? parsed : PRIMARY_TEMPLATE_IDS;
}

export const ACTIVE_TEMPLATE_IDS: readonly VenueArchetypeId[] = getActiveTemplateIds();
export const ALL_TEMPLATE_IDS: readonly VenueArchetypeId[] = VENUE_ARCHETYPE_IDS;

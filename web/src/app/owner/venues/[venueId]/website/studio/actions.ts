'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { enforceRequiredSiteSections, parseSiteConfig, resolveSiteTheme } from '@/lib/venue-site';
import {
  friendlyVenueSitePublishError,
  publishLatestVenueSiteDraft,
  saveVenueSiteDraft,
} from '@/lib/venue-site/publish';

export interface StudioActionState {
  ok: boolean;
  error?: string;
  message?: string;
  version?: number;
  versionId?: string;
}

const actionSchema = z.object({
  venue_id: z.string().uuid(),
  config: z.string().max(150_000).optional(),
});

async function resolveVenueSlug(venueId: string): Promise<string | undefined> {
  const supabase = await supabaseServerReadClient();
  const { data } = await supabase.from('venues').select('slug').eq('id', venueId).maybeSingle();
  return typeof data?.slug === 'string' ? data.slug : undefined;
}

function parseConfigJson(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

export async function saveStudioDraftAction(
  _previous: StudioActionState,
  formData: FormData,
): Promise<StudioActionState> {
  const parsed = actionSchema.safeParse({
    venue_id: String(formData.get('venue_id') ?? ''),
    config: formData.get('config') ? String(formData.get('config')) : undefined,
  });
  if (!parsed.success) return { ok: false, error: 'Invalid venue or website configuration.' };

  const { venue_id, config: rawConfig } = parsed.data;
  await requireVenueAccess(venue_id, `/owner/venues/${venue_id}/website/studio`);
  if (!rawConfig) return { ok: false, error: 'No website configuration was submitted.' };

  const json = parseConfigJson(rawConfig);
  if (!json) return { ok: false, error: 'The website configuration could not be read.' };

  const parsedConfig = enforceRequiredSiteSections(parseSiteConfig(json));
  const config = { ...parsedConfig, accent: resolveSiteTheme(parsedConfig).accent };
  const slug = await resolveVenueSlug(venue_id);

  try {
    const draft = await saveVenueSiteDraft({ venueId: venue_id, config, slug });
    revalidatePath(`/owner/venues/${venue_id}/website/studio`);
    return {
      ok: true,
      message: `Draft v${draft.version} saved. The public site stays unchanged until you publish.`,
      version: draft.version,
      versionId: draft.id,
    };
  } catch (error) {
    return { ok: false, error: friendlyVenueSitePublishError(error) };
  }
}

export async function publishStudioDraftAction(
  _previous: StudioActionState,
  formData: FormData,
): Promise<StudioActionState> {
  const parsed = actionSchema.safeParse({
    venue_id: String(formData.get('venue_id') ?? ''),
  });
  if (!parsed.success) return { ok: false, error: 'Invalid venue.' };

  const venueId = parsed.data.venue_id;
  await requireVenueAccess(venueId, `/owner/venues/${venueId}/website/studio`);
  const slug = await resolveVenueSlug(venueId);

  try {
    const published = await publishLatestVenueSiteDraft({ venueId, slug });
    revalidatePath(`/owner/venues/${venueId}/website/studio`);
    return {
      ok: true,
      message: `Published v${published.version}. The public venue website now uses this draft.`,
      version: published.version,
      versionId: published.versionId,
    };
  } catch (error) {
    return { ok: false, error: friendlyVenueSitePublishError(error) };
  }
}

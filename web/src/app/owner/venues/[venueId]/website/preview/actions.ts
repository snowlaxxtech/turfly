'use server';

import { z } from 'zod';
import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import {
  friendlyVenueSitePublishError,
  publishLatestVenueSiteDraft,
  publishVenueSiteVersion,
  restoreVenueSiteVersion,
} from '@/lib/venue-site/publish';

export interface VenueSitePreviewActionState {
  ok: boolean;
  error?: string;
  message?: string;
}

const actionSchema = z.object({
  venue_id: z.string().uuid(),
  version_id: z.string().uuid().optional(),
});

function parseActionForm(formData: FormData) {
  return actionSchema.safeParse({
    venue_id: String(formData.get('venue_id') ?? ''),
    version_id: String(formData.get('version_id') ?? '') || undefined,
  });
}

/** Slug is only used for cache revalidation; resolve it server-side. */
async function resolveVenueSlug(venueId: string): Promise<string | undefined> {
  const supabase = await supabaseServerReadClient();
  const { data } = await supabase.from('venues').select('slug').eq('id', venueId).maybeSingle();
  return typeof data?.slug === 'string' ? data.slug : undefined;
}

export async function publishWebsitePreviewAction(
  _previous: unknown,
  formData: FormData
): Promise<VenueSitePreviewActionState> {
  const parsed = parseActionForm(formData);
  if (!parsed.success) return { ok: false, error: 'Invalid website version.' };

  const { venue_id, version_id } = parsed.data;
  await requireVenueAccess(venue_id, `/owner/venues/${venue_id}/website/preview`);

  try {
    const slug = await resolveVenueSlug(venue_id);
    if (version_id) {
      await publishVenueSiteVersion({ venueId: venue_id, versionId: version_id, slug });
    } else {
      await publishLatestVenueSiteDraft({ venueId: venue_id, slug });
    }
    return { ok: true, message: 'Published. The public venue website now uses this version.' };
  } catch (error) {
    return { ok: false, error: friendlyVenueSitePublishError(error) };
  }
}

export async function restoreWebsitePreviewVersionAction(
  _previous: unknown,
  formData: FormData
): Promise<VenueSitePreviewActionState> {
  const parsed = parseActionForm(formData);
  if (!parsed.success || !parsed.data.version_id) {
    return { ok: false, error: 'Choose a version to restore.' };
  }

  const { venue_id, version_id } = parsed.data;
  await requireVenueAccess(venue_id, `/owner/venues/${venue_id}/website/preview`);

  try {
    const slug = await resolveVenueSlug(venue_id);
    const restored = await restoreVenueSiteVersion({
      venueId: venue_id,
      versionId: version_id,
      slug,
    });
    return {
      ok: true,
      message: `Version ${restored.restoredFrom.version} was copied into a new draft (v${restored.draft.version}). Review it, then publish.`,
    };
  } catch (error) {
    return { ok: false, error: friendlyVenueSitePublishError(error) };
  }
}

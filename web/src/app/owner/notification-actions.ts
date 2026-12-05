'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import {
  DIGEST_MODES,
  NOTIFICATION_EVENT_TYPES,
  type NotificationPreferencesActionState,
} from '@/lib/notifications/types';

type ActionClient = Awaited<ReturnType<typeof supabaseServerActionClient>>;

const quietHoursSchema = z
  .object({
    start: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    end: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  })
  .refine((value) => value.start !== value.end, {
    message: 'Quiet hours must start and end at different times.',
  });

const preferenceRowSchema = z.object({
  event_type: z.enum(NOTIFICATION_EVENT_TYPES),
  in_app: z.boolean(),
  email: z.boolean(),
});

const saveSchema = z
  .object({
    scope: z.string().uuid().nullable(),
    rows: z.array(preferenceRowSchema).length(NOTIFICATION_EVENT_TYPES.length),
    digest_mode: z.enum(DIGEST_MODES),
    quiet_hours: quietHoursSchema.nullable(),
  })
  .superRefine((value, ctx) => {
    const seen = new Set(value.rows.map((row) => row.event_type));
    if (seen.size !== NOTIFICATION_EVENT_TYPES.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['rows'],
        message: 'Every notification event type must be supplied exactly once.',
      });
    }
  });

async function userBelongsToVenue(
  supabase: ActionClient,
  userId: string,
  venueId: string
): Promise<boolean> {
  const [memberRes, ownedRes] = await Promise.all([
    supabase
      .from('venue_members')
      .select('venue_id')
      .eq('venue_id', venueId)
      .eq('user_id', userId)
      .maybeSingle(),
    supabase
      .from('venues')
      .select('id')
      .eq('id', venueId)
      .eq('owner_user_id', userId)
      .maybeSingle(),
  ]);
  return Boolean(memberRes.data || ownedRes.data);
}

function refreshNotificationSurfaces() {
  revalidatePath('/owner/notifications/preferences');
  revalidatePath('/owner/notifications');
}

export async function saveNotificationPreferences(
  _previous: NotificationPreferencesActionState,
  formData: FormData
): Promise<NotificationPreferencesActionState> {
  const supabase = await supabaseServerActionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: 'Your session expired. Sign in again to save notification settings.' };
  }

  let raw: unknown;
  try {
    raw = JSON.parse(String(formData.get('payload') || ''));
  } catch {
    return { error: 'The settings form could not be read. Reload the page and try again.' };
  }

  const parsed = saveSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: 'Some notification settings are invalid. Review the form and try again.' };
  }

  const { scope, rows, digest_mode, quiet_hours } = parsed.data;
  if (scope && !(await userBelongsToVenue(supabase, user.id, scope))) {
    return { error: 'You do not have access to that venue.' };
  }

  const preferenceRows = rows.map((row) => ({
    user_id: user.id,
    venue_id: scope,
    event_type: row.event_type,
    in_app: row.in_app,
    email: row.email,
    digest_mode,
    quiet_hours,
  }));

  const { error } = await supabase.from('notification_preferences').upsert(preferenceRows, {
    onConflict: 'user_id,venue_scope,event_type',
  });
  if (error) {
    console.error('notification_preferences_upsert_failed', error.code || 'unknown');
    return { error: 'Could not save notification preferences. Try again.' };
  }

  refreshNotificationSurfaces();
  return {
    ok: true,
    message: scope
      ? 'Venue notification preferences saved.'
      : 'All-venues notification preferences saved.',
  };
}

export async function resetVenueNotificationPreferences(
  _previous: NotificationPreferencesActionState,
  formData: FormData
): Promise<NotificationPreferencesActionState> {
  const supabase = await supabaseServerActionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: 'Your session expired. Sign in again to reset notification settings.' };
  }

  const venueId = z.string().uuid().safeParse(String(formData.get('venue_id') || ''));
  if (!venueId.success) {
    return { error: 'Choose a venue before resetting its override.' };
  }
  if (!(await userBelongsToVenue(supabase, user.id, venueId.data))) {
    return { error: 'You do not have access to that venue.' };
  }

  const { error } = await supabase
    .from('notification_preferences')
    .delete()
    .eq('user_id', user.id)
    .eq('venue_id', venueId.data);
  if (error) {
    return { error: 'Could not remove the venue override. Try again.' };
  }

  refreshNotificationSurfaces();
  return {
    ok: true,
    message: 'Venue override removed. This venue now follows the all-venues settings.',
  };
}

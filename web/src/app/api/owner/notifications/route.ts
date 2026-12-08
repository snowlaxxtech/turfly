import { NextResponse } from 'next/server';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import {
  type NotificationQueryRow,
  type OwnerNotification,
  toOwnerNotification,
} from '@/lib/notifications/types';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' } as const;

const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  venue_id: z.preprocess(
    (value) => (value === '' || value == null ? undefined : value),
    z.string().uuid().optional()
  ),
  unread_only: z.enum(['true', 'false', '1', '0']).optional(),
});

const markSchema = z.union([
  z.object({ all: z.literal(true) }),
  z.object({ id: z.string().uuid() }),
]);

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

export async function GET(req: Request) {
  const supabase = await supabaseServerActionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return json({ error: 'Sign in required.' }, 401);

  const parsed = listQuerySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) return json({ error: 'Invalid notification query.' }, 400);
  const { limit, venue_id: venueId, unread_only: unreadOnlyParam } = parsed.data;
  const unreadOnly = unreadOnlyParam === 'true' || unreadOnlyParam === '1';

  // Defense-in-depth: verify venue membership server-side alongside RLS when
  // filtering notifications by venue_id.
  if (venueId) {
    const { data: membership, error: memberErr } = await supabase
      .from('venue_members')
      .select('role')
      .eq('venue_id', venueId)
      .eq('user_id', user.id)
      .maybeSingle();
    if (memberErr || !membership) {
      return json({ error: 'Venue access required.' }, 403);
    }
  }

  let listQuery = supabase
    .from('notifications')
    .select('id, venue_id, event_type, title, body, href, read_at, created_at, venues(name)')
    .eq('recipient_user_id', user.id)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(limit);
  if (venueId) listQuery = listQuery.eq('venue_id', venueId);
  if (unreadOnly) listQuery = listQuery.is('read_at', null);

  let unreadQuery = supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('recipient_user_id', user.id)
    .is('read_at', null);
  if (venueId) unreadQuery = unreadQuery.eq('venue_id', venueId);

  const [listRes, unreadRes] = await Promise.all([listQuery, unreadQuery]);
  if (listRes.error || unreadRes.error) {
    return json({ error: 'Could not load notifications.' }, 500);
  }

  const items: OwnerNotification[] = ((listRes.data as NotificationQueryRow[] | null) ?? []).map(
    toOwnerNotification
  );

  return json({
    user_id: user.id,
    unread: unreadRes.count ?? 0,
    items,
  });
}

export async function PATCH(req: Request) {
  const supabase = await supabaseServerActionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return json({ error: 'Sign in required.' }, 401);

  const body: unknown = await req.json().catch(() => null);
  const parsed = markSchema.safeParse(body);
  if (!parsed.success) return json({ error: 'Send { all: true } or a notification id.' }, 400);

  if ('all' in parsed.data) {
    const { data, error } = await supabase.rpc('mark_all_notifications_read');
    if (error) return json({ error: 'Could not mark notifications as read.' }, 500);
    const result = data as { marked_read?: number } | null;
    return json({ ok: true, marked_read: result?.marked_read ?? 0 });
  }

  const readAt = new Date().toISOString();
  const { data, error } = await supabase
    .from('notifications')
    .update({ read_at: readAt })
    .eq('id', parsed.data.id)
    .eq('recipient_user_id', user.id)
    .select('id')
    .maybeSingle();

  if (error) return json({ error: 'Could not mark the notification as read.' }, 500);
  if (!data) return json({ error: 'Notification not found.' }, 404);
  return json({ ok: true, id: parsed.data.id, read_at: readAt });
}

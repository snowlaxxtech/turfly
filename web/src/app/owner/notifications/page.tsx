import Link from 'next/link';
import { z } from 'zod';
import { requireOwner } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { DashboardShell, type ShellNavItem } from '@/components/shell/DashboardShell';
import { ButtonLink } from '@/components/ui/Button';
import { NotificationInbox } from '@/components/owner/NotificationInbox';
import {
  BOOKING_EVENT_TYPES,
  PAYMENT_EVENT_TYPES,
  isNotificationFilter,
  notificationInboxHref,
  toOwnerNotification,
  type NotificationFilter,
  type NotificationQueryRow,
  type OwnerNotification,
} from '@/lib/notifications/types';
import { RefreshCw, TriangleAlert } from 'lucide-react';

export const metadata = { title: 'Notifications' };
export const dynamic = 'force-dynamic';

const PAGE_SIZE = 50;

const NAV: ShellNavItem[] = [
  { label: 'Overview', href: '/owner/dashboard', icon: 'overview', exact: true },
  { label: 'My venues', href: '/owner/venues', icon: 'venues' },
  { label: 'Notifications', href: '/owner/notifications', icon: 'settings' },
  { label: 'Add venue', href: '/owner/onboarding?new=1', icon: 'add' },
  { label: 'Subscription', href: '/owner/subscription', icon: 'payments' },
];

interface VenueOption {
  id: string;
  name: string;
  slug: string;
  status: string;
}

export default async function OwnerNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; venue?: string; page?: string }>;
}) {
  const { filter: filterParam, venue: venueParam, page: pageParam } = await searchParams;
  const { user, memberships } = await requireOwner();
  const supabase = await supabaseServerReadClient();

  const filter: NotificationFilter = isNotificationFilter(filterParam) ? filterParam : 'all';
  const parsedPage = Number.parseInt(pageParam ?? '1', 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const membershipIds = memberships.map((membership) => membership.venue_id);
  const parsedVenue = z.string().uuid().safeParse(venueParam ?? '');
  const venueId =
    parsedVenue.success && membershipIds.includes(parsedVenue.data) ? parsedVenue.data : null;
  const venueFilterRejected = Boolean(venueParam) && !venueId;

  let notificationsQuery = supabase
    .from('notifications')
    .select('id, venue_id, event_type, title, body, href, read_at, created_at, venues(name)', {
      count: 'exact',
    })
    .eq('recipient_user_id', user.id)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  if (filter === 'unread') {
    notificationsQuery = notificationsQuery.is('read_at', null);
  } else if (filter === 'bookings') {
    notificationsQuery = notificationsQuery.in('event_type', [...BOOKING_EVENT_TYPES]);
  } else if (filter === 'payments') {
    notificationsQuery = notificationsQuery.in('event_type', [...PAYMENT_EVENT_TYPES]);
  } else if (filter === 'system') {
    notificationsQuery = notificationsQuery.not('event_type', 'like', 'booking.%');
  }
  if (venueId) notificationsQuery = notificationsQuery.eq('venue_id', venueId);

  let unreadQuery = supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('recipient_user_id', user.id)
    .is('read_at', null);
  if (venueId) unreadQuery = unreadQuery.eq('venue_id', venueId);

  const [notificationsRes, unreadRes, venuesRes] = await Promise.all([
    notificationsQuery,
    unreadQuery,
    membershipIds.length > 0
      ? supabase
          .from('venues')
          .select('id, name, slug, status')
          .in('id', membershipIds)
          .order('name')
      : Promise.resolve({ data: [] as VenueOption[], error: null }),
  ]);

  const queryError = notificationsRes.error || unreadRes.error || venuesRes.error;
  const venues = ((venuesRes.data as VenueOption[] | null) ?? []).filter(
    (venue) => Boolean(venue?.id && venue?.name)
  );
  const items: OwnerNotification[] = (
    (notificationsRes.data as NotificationQueryRow[] | null) ?? []
  ).map(toOwnerNotification);
  const totalCount = notificationsRes.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const unreadCount = unreadRes.count ?? 0;

  return (
    <DashboardShell
      user={{ full_name: user.full_name, email: user.email }}
      nav={NAV}
      eyebrow="Owner console"
      title="Notifications"
      venues={venues.map((venue) => ({
        id: venue.id,
        name: venue.name,
        slug: venue.slug,
        status: venue.status,
      }))}
    >
      {venueFilterRejected && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/25 bg-amber-500/[0.07] px-4 py-3 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
          <TriangleAlert className="size-4 shrink-0" aria-hidden />
          <span className="flex-1">
            That venue filter is not available for your account, so the inbox is showing all
            venues.
          </span>
          <Link
            href={notificationInboxHref({ filter, page: 1 })}
            className="font-black underline underline-offset-2"
          >
            Clear filter
          </Link>
        </div>
      )}

      {queryError ? (
        <div
          role="alert"
          className="rounded-2xl border border-destructive/25 bg-destructive/[0.06] px-5 py-10 text-center"
        >
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-destructive/10 text-destructive">
            <TriangleAlert className="size-5" aria-hidden />
          </span>
          <h2 className="mt-4 font-display text-lg font-bold text-foreground">
            Notifications could not load
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
            The notification service did not respond. Your booking data is unaffected; retry the
            inbox below.
          </p>
          <div className="mt-5">
            <ButtonLink
              href={notificationInboxHref({ filter, venueId, page })}
              variant="outline"
            >
              <RefreshCw aria-hidden />
              Try again
            </ButtonLink>
          </div>
        </div>
      ) : (
        <NotificationInbox
          initialItems={items}
          initialUnread={unreadCount}
          filter={filter}
          venueId={venueId}
          venues={venues.map((venue) => ({ id: venue.id, name: venue.name }))}
          page={page}
          totalPages={totalPages}
          totalCount={totalCount}
        />
      )}
    </DashboardShell>
  );
}

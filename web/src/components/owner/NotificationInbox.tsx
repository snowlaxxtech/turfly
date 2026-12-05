'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowUpRight,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Inbox,
  Loader2,
  RefreshCw,
  Settings2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { NotificationEventIcon, RelativeTime } from '@/components/owner/NotificationBits';
import {
  NOTIFICATION_FILTERS,
  NOTIFICATION_FILTER_LABELS,
  notificationEventMeta,
  notificationInboxHref,
  safeNotificationHref,
  type NotificationFilter,
  type OwnerNotification,
} from '@/lib/notifications/types';
import { cn } from '@/lib/utils';

type FailedAction = { kind: 'all' } | { kind: 'one'; item: OwnerNotification };

function badgeVariant(eventType: string): 'default' | 'warn' | 'danger' | 'secondary' {
  if (eventType === 'booking.payment_failed') return 'danger';
  if (eventType === 'booking.cancelled') return 'warn';
  if (eventType === 'booking.created' || eventType === 'booking.checked_in') return 'default';
  return 'secondary';
}

export function NotificationInbox({
  initialItems,
  initialUnread,
  filter,
  venueId,
  venues,
  page,
  totalPages,
  totalCount,
}: {
  initialItems: OwnerNotification[];
  initialUnread: number;
  filter: NotificationFilter;
  venueId: string | null;
  venues: { id: string; name: string }[];
  page: number;
  totalPages: number;
  totalCount: number;
}) {
  const router = useRouter();
  const [items, setItems] = React.useState(initialItems);
  const [unread, setUnread] = React.useState(initialUnread);
  const [pendingId, setPendingId] = React.useState<string | null>(null);
  const [markingAll, setMarkingAll] = React.useState(false);
  const [failed, setFailed] = React.useState<FailedAction | null>(null);
  const [announcement, setAnnouncement] = React.useState('');

  React.useEffect(() => {
    setItems(initialItems);
    setUnread(initialUnread);
  }, [initialItems, initialUnread]);

  const markRead = React.useCallback(
    async (item: OwnerNotification, options: { silent?: boolean } = {}) => {
      if (item.read_at) return;
      if (!options.silent) {
        setPendingId(item.id);
        setFailed(null);
      }
      try {
        const res = await fetch('/api/owner/notifications', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: item.id }),
          cache: 'no-store',
          keepalive: Boolean(options.silent),
        });
        if (!res.ok) throw new Error('request_failed');
        const readAt = new Date().toISOString();
        setItems((prev) =>
          filter === 'unread'
            ? prev.filter((row) => row.id !== item.id)
            : prev.map((row) =>
                row.id === item.id ? { ...row, read_at: row.read_at ?? readAt } : row
              )
        );
        setUnread((prev) => Math.max(0, prev - 1));
        if (!options.silent) {
          setAnnouncement('Notification marked as read.');
          router.refresh();
        }
      } catch {
        if (!options.silent) setFailed({ kind: 'one', item });
      } finally {
        if (!options.silent) setPendingId(null);
      }
    },
    [filter, router]
  );

  const markAll = React.useCallback(async () => {
    if (markingAll || unread === 0) return;
    setMarkingAll(true);
    setFailed(null);
    try {
      const res = await fetch('/api/owner/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true }),
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('request_failed');
      const readAt = new Date().toISOString();
      setItems((prev) =>
        filter === 'unread'
          ? []
          : prev.map((row) => ({ ...row, read_at: row.read_at ?? readAt }))
      );
      setUnread(0);
      setAnnouncement('All notifications marked as read.');
      router.refresh();
    } catch {
      setFailed({ kind: 'all' });
    } finally {
      setMarkingAll(false);
    }
  }, [filter, markingAll, router, unread]);

  const retryFailed = () => {
    if (!failed) return;
    if (failed.kind === 'all') void markAll();
    else void markRead(failed.item);
  };

  const from = items.length > 0 ? (page - 1) * 50 + 1 : 0;
  const to = items.length > 0 ? from + items.length - 1 : 0;

  return (
    <div className="space-y-4">
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </span>

      <section
        aria-labelledby="owner-notification-inbox-heading"
        className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2
              id="owner-notification-inbox-heading"
              className="font-display text-lg font-bold tracking-tight text-foreground"
            >
              Inbox
            </h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {unread > 0
                ? `${unread} unread notification${unread === 1 ? '' : 's'}`
                : 'You are all caught up on in-app updates.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {unread > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void markAll()}
                loading={markingAll}
              >
                <CheckCheck aria-hidden />
                Mark all read
              </Button>
            )}
            <ButtonLink
              href="/owner/notifications/preferences"
              variant="outline"
              size="sm"
            >
              <Settings2 aria-hidden />
              Preferences
            </ButtonLink>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <nav aria-label="Notification filters" className="flex flex-wrap gap-1.5">
            {NOTIFICATION_FILTERS.map((option) => {
              const active = option === filter;
              return (
                <Link
                  key={option}
                  href={notificationInboxHref({ filter: option, venueId })}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                    active
                      ? 'border-primary/30 bg-primary/10 text-primary'
                      : 'border-border bg-background text-muted-foreground hover:border-primary/30 hover:text-foreground'
                  )}
                >
                  {NOTIFICATION_FILTER_LABELS[option]}
                  {option === 'unread' && unread > 0 && (
                    <span className="grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[11px] font-black leading-4 text-primary-foreground">
                      {unread > 99 ? '99+' : unread}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <form
            method="get"
            action="/owner/notifications"
            className="flex items-end gap-2"
            aria-label="Filter by venue"
          >
            {filter !== 'all' && <input type="hidden" name="filter" value={filter} />}
            <label className="min-w-0 text-[11px] font-bold text-muted-foreground">
              <span className="mb-1 block text-[11px] font-black uppercase tracking-[0.12em]">
                Venue
              </span>
              <select
                name="venue"
                defaultValue={venueId ?? ''}
                className="h-11 w-full min-w-40 rounded-xl border border-input bg-background px-3 text-xs font-semibold text-foreground shadow-sm focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/15"
              >
                <option value="">All venues</option>
                {venues.map((venue) => (
                  <option key={venue.id} value={venue.id}>
                    {venue.name}
                  </option>
                ))}
              </select>
            </label>
            <Button type="submit" variant="outline" size="sm" className="h-11">
              Apply
            </Button>
          </form>
        </div>
      </section>

      {failed && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2 rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-[11px] font-semibold text-destructive"
        >
          <span className="flex-1">
            {failed.kind === 'all'
              ? 'We could not mark all notifications as read.'
              : 'We could not mark that notification as read.'}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={retryFailed}
            loading={failed.kind === 'all' ? markingAll : pendingId === failed.item.id}
          >
            <RefreshCw aria-hidden />
            Retry
          </Button>
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/50 px-4 py-14 text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Inbox className="size-5" aria-hidden />
          </span>
          <h3 className="mt-4 font-display text-lg font-bold text-foreground">
            {page > totalPages
              ? 'No notifications on this page'
              : filter === 'unread'
                ? 'You are all caught up'
                : 'No notifications yet'}
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
            {page > totalPages
              ? 'This page is past the end of the inbox. Jump back to the newest updates.'
              : 'New bookings, cancellations, reschedules, check-ins and payment updates for your venues will appear here in real time.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {(filter !== 'all' || venueId || page > 1) && (
              <ButtonLink
                href={notificationInboxHref({ filter: 'all' })}
                variant="outline"
                size="sm"
              >
                Clear filters
              </ButtonLink>
            )}
            <ButtonLink href="/owner/notifications/preferences" variant="outline" size="sm">
              <Settings2 aria-hidden />
              Notification settings
            </ButtonLink>
            <ButtonLink href="/owner/dashboard" size="sm">
              Back to overview
            </ButtonLink>
          </div>
        </div>
      ) : (
        <ul
          aria-label="Notifications"
          className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
        >
          {items.map((item) => {
            const href = safeNotificationHref(item.href);
            const meta = notificationEventMeta(item.event_type);
            const isPending = pendingId === item.id;
            return (
              <li
                key={item.id}
                className={cn('flex items-start gap-3 p-4', !item.read_at && 'bg-primary/[0.04]')}
              >
                <NotificationEventIcon eventType={item.event_type} className="mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={badgeVariant(item.event_type)} className="tracking-normal">
                      {meta.label}
                    </Badge>
                    {item.venue_name && (
                      <span className="truncate text-[11px] font-semibold text-muted-foreground">
                        {item.venue_name}
                      </span>
                    )}
                    {!item.read_at && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-primary">
                        <span className="size-1.5 rounded-full bg-primary" aria-hidden />
                        Unread
                      </span>
                    )}
                  </div>

                  <div className="mt-1.5">
                    {href ? (
                      <Link
                        href={href}
                        onClick={() => {
                          if (!item.read_at) void markRead(item, { silent: true });
                        }}
                        className="font-display text-sm font-bold text-foreground underline-offset-2 hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                      >
                        {item.title}
                      </Link>
                    ) : (
                      <span className="font-display text-sm font-bold text-foreground">
                        {item.title}
                      </span>
                    )}
                  </div>

                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.body}</p>

                  <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                    <RelativeTime iso={item.created_at} />
                    {href && (
                      <Link
                        href={href}
                        onClick={() => {
                          if (!item.read_at) void markRead(item, { silent: true });
                        }}
                        className="inline-flex items-center gap-1 font-bold text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                      >
                        Open update
                        <ArrowUpRight className="size-3.5" aria-hidden />
                      </Link>
                    )}
                  </div>
                </div>

                {!item.read_at && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-11 w-11 shrink-0"
                    onClick={() => void markRead(item)}
                    disabled={isPending}
                    aria-label={`Mark ${item.title} as read`}
                    aria-busy={isPending}
                  >
                    {isPending ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden />
                    ) : (
                      <Check className="size-4" aria-hidden />
                    )}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {items.length > 0 && (
        <div className="flex flex-col gap-2 text-[11px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            Showing {from}-{to} of {totalCount}
          </p>
          {totalPages > 1 && (
            <div className="flex items-center gap-2">
              {page > 1 ? (
                <ButtonLink
                  href={notificationInboxHref({ filter, venueId, page: page - 1 })}
                  variant="outline"
                  size="sm"
                  aria-label="Newer notifications"
                >
                  <ChevronLeft aria-hidden />
                  Newer
                </ButtonLink>
              ) : null}
              <span className="px-1 font-semibold text-foreground">
                Page {page} of {totalPages}
              </span>
              {page < totalPages ? (
                <ButtonLink
                  href={notificationInboxHref({ filter, venueId, page: page + 1 })}
                  variant="outline"
                  size="sm"
                  aria-label="Older notifications"
                >
                  Older
                  <ChevronRight aria-hidden />
                </ButtonLink>
              ) : null}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

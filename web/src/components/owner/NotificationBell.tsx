'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  Loader2,
  RefreshCw,
  Settings2,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/skeleton';
import { NotificationEventIcon, RelativeTime } from '@/components/owner/NotificationBits';
import { supabaseBrowser } from '@/lib/supabase/browser';
import {
  notificationEventMeta,
  safeNotificationHref,
  type OwnerNotification,
} from '@/lib/notifications/types';
import { cn } from '@/lib/utils';
import { REALTIME_SUBSCRIBE_STATES } from '@supabase/supabase-js';

const POLL_INTERVAL_MS = 45_000;

type RealtimeState = 'connecting' | 'live' | 'reconnecting' | 'offline';

interface NotificationsPayload {
  user_id?: unknown;
  unread?: unknown;
  items?: unknown;
}

function isOwnerNotification(value: unknown): value is OwnerNotification {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.id === 'string' &&
    typeof row.venue_id === 'string' &&
    typeof row.event_type === 'string' &&
    typeof row.title === 'string' &&
    typeof row.body === 'string' &&
    typeof row.created_at === 'string' &&
    (row.href === null || typeof row.href === 'string') &&
    (row.read_at === null || typeof row.read_at === 'string') &&
    (row.venue_name === null || typeof row.venue_name === 'string')
  );
}

export function NotificationBell() {
  const [items, setItems] = React.useState<OwnerNotification[]>([]);
  const [unread, setUnread] = React.useState(0);
  const [userId, setUserId] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [open, setOpen] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [markingAll, setMarkingAll] = React.useState(false);
  const [markingId, setMarkingId] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [realtimeState, setRealtimeState] = React.useState<RealtimeState>('connecting');
  const [announcement, setAnnouncement] = React.useState('');

  const inFlight = React.useRef(false);
  const mounted = React.useRef(true);
  const channelSuffix = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');

  React.useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const load = React.useCallback(async (options: { quiet?: boolean } = {}) => {
    if (inFlight.current) return;
    inFlight.current = true;
    if (!options.quiet) setLoading(true);
    try {
      const res = await fetch('/api/owner/notifications?limit=10', {
        cache: 'no-store',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) throw new Error('request_failed');
      const payload = (await res.json()) as NotificationsPayload;
      if (!Array.isArray(payload.items) || typeof payload.unread !== 'number') {
        throw new Error('invalid_payload');
      }
      if (!mounted.current) return;
      setItems(payload.items.filter(isOwnerNotification));
      setUnread(Math.max(0, payload.unread));
      if (typeof payload.user_id === 'string' && payload.user_id) setUserId(payload.user_id);
      setError(null);
    } catch {
      if (mounted.current) setError('Could not load notifications.');
    } finally {
      inFlight.current = false;
      if (mounted.current && !options.quiet) setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load({ quiet: true });
    }, POLL_INTERVAL_MS);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') void load({ quiet: true });
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [load]);

  // Fallback identity source if the first API response is unavailable: the
  // browser session can still open a recipient-scoped Realtime channel.
  React.useEffect(() => {
    const client = supabaseBrowser();
    if (!client) return;
    let cancelled = false;
    void client.auth.getUser().then(({ data }) => {
      if (!cancelled && data.user) setUserId((current) => current ?? data.user.id);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    if (!userId) return;
    const client = supabaseBrowser();
    if (!client) {
      setRealtimeState('offline');
      return;
    }

    let disposed = false;
    let refreshTimer: number | undefined;
    const channel = client
      .channel(`owner-notifications-${userId}-${channelSuffix}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_user_id=eq.${userId}`,
        },
        (payload) => {
          if (disposed) return;
          if (payload.eventType === 'INSERT') {
            const row = payload.new as { title?: unknown };
            setAnnouncement(
              typeof row.title === 'string' && row.title
                ? `New notification: ${row.title}`
                : 'New notification received.'
            );
          }
          if (refreshTimer) window.clearTimeout(refreshTimer);
          refreshTimer = window.setTimeout(() => {
            void load({ quiet: true });
          }, 350);
        }
      )
      .subscribe((status) => {
        if (disposed) return;
        if (status === REALTIME_SUBSCRIBE_STATES.SUBSCRIBED) {
          setRealtimeState('live');
        } else if (status === REALTIME_SUBSCRIBE_STATES.CLOSED) {
          setRealtimeState('offline');
        } else {
          setRealtimeState('reconnecting');
        }
      });

    return () => {
      disposed = true;
      if (refreshTimer) window.clearTimeout(refreshTimer);
      void client.removeChannel(channel);
    };
  }, [userId, load, channelSuffix]);

  const markRead = React.useCallback(
    async (item: OwnerNotification, options: { keepalive?: boolean; silent?: boolean } = {}) => {
      if (item.read_at || markingId) return;
      if (!options.silent) {
        setMarkingId(item.id);
        setActionError(null);
      }
      try {
        const res = await fetch('/api/owner/notifications', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: item.id }),
          cache: 'no-store',
          keepalive: options.keepalive,
        });
        if (!res.ok) throw new Error('request_failed');
        const readAt = new Date().toISOString();
        if (mounted.current) {
          setItems((prev) =>
            prev.map((row) => (row.id === item.id ? { ...row, read_at: row.read_at ?? readAt } : row))
          );
          setUnread((prev) => Math.max(0, prev - 1));
          if (!options.silent) setAnnouncement('Notification marked as read.');
        }
      } catch {
        if (mounted.current && !options.silent) {
          setActionError('Could not mark that notification as read. Try again.');
        }
      } finally {
        if (mounted.current && !options.silent) setMarkingId(null);
      }
    },
    [markingId]
  );

  const markAll = React.useCallback(async () => {
    if (markingAll || unread === 0) return;
    setMarkingAll(true);
    setActionError(null);
    try {
      const res = await fetch('/api/owner/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true }),
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('request_failed');
      const readAt = new Date().toISOString();
      if (mounted.current) {
        setItems((prev) => prev.map((row) => ({ ...row, read_at: row.read_at ?? readAt })));
        setUnread(0);
        setAnnouncement('All notifications marked as read.');
      }
    } catch {
      if (mounted.current) setActionError('Could not mark all notifications as read. Try again.');
    } finally {
      if (mounted.current) setMarkingAll(false);
    }
  }, [markingAll, unread]);

  const label = unread > 0 ? `Notifications, ${unread} unread` : 'Notifications';

  return (
    <div className="relative">
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </span>

      <DropdownMenu
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          if (nextOpen) void load({ quiet: true });
        }}
      >
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" className="relative h-11 w-11" aria-label={label}>
            <Bell className="size-4" />
            {unread > 0 && (
              <span
                className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] font-black leading-none text-primary-foreground shadow-sm"
                aria-hidden
              >
                {unread > 99 ? '99+' : unread}
              </span>
            )}
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="end"
          sideOffset={8}
          collisionPadding={8}
          aria-label="Notifications"
          className="w-[min(24rem,calc(100vw-1rem))] p-0"
        >
          <div className="flex items-start justify-between gap-2 border-b border-border px-3 py-2.5">
            <div className="min-w-0">
              <DropdownMenuLabel className="px-0 py-0">Notifications</DropdownMenuLabel>
              <p className="mt-0.5 text-[11px] text-muted-foreground" aria-live="polite">
                {loading
                  ? 'Loading updates…'
                  : unread > 0
                    ? `${unread} unread`
                    : 'You are all caught up'}
              </p>
            </div>
            {unread > 0 && (
              <DropdownMenuItem
                onSelect={(event) => {
                  event.preventDefault();
                  void markAll();
                }}
                disabled={markingAll}
                className="shrink-0 px-2 text-[11px] font-bold text-primary focus:text-primary"
              >
                {markingAll ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden />
                ) : (
                  <CheckCheck className="size-3.5" aria-hidden />
                )}
                Mark all read
              </DropdownMenuItem>
            )}
          </div>

          <div className="max-h-[min(60vh,26rem)] overflow-y-auto p-1.5">
            {loading ? (
              <div className="space-y-1 p-1.5" aria-busy="true" aria-label="Loading notifications">
                {Array.from({ length: 3 }).map((_, index) => (
                  <div key={index} className="flex items-start gap-2.5 rounded-xl p-2">
                    <Skeleton className="size-9 shrink-0 rounded-xl" />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <Skeleton className="h-3 w-2/3" />
                      <Skeleton className="h-3 w-full" />
                      <Skeleton className="h-2.5 w-1/3" />
                    </div>
                  </div>
                ))}
              </div>
            ) : error && items.length === 0 ? (
              <div className="px-4 py-7 text-center">
                <BellOff className="mx-auto size-6 text-muted-foreground" aria-hidden />
                <p className="mt-2 text-xs font-bold text-foreground">Notifications unavailable</p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  We could not reach the notification service. Updates will keep polling in the
                  background.
                </p>
                <DropdownMenuItem
                  onSelect={(event) => {
                    event.preventDefault();
                    void load();
                  }}
                  className="mx-auto mt-3 w-fit justify-center font-bold text-primary focus:text-primary"
                >
                  <RefreshCw className="size-3.5" aria-hidden /> Try again
                </DropdownMenuItem>
              </div>
            ) : items.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <BellOff className="mx-auto size-6 text-muted-foreground" aria-hidden />
                <p className="mt-2 text-xs font-bold text-foreground">No notifications yet</p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  Booking and payment updates for your venues will appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-0.5">
                {items.map((item) => {
                  const href = safeNotificationHref(item.href) ?? '/owner/notifications';
                  const meta = notificationEventMeta(item.event_type);
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        'flex items-start gap-0.5 rounded-xl',
                        !item.read_at && 'bg-primary/[0.04]'
                      )}
                    >
                      <DropdownMenuItem asChild className="min-w-0 flex-1 items-start p-2">
                        <Link
                          href={href}
                          onClick={() => {
                            if (!item.read_at) {
                              void markRead(item, { keepalive: true, silent: true });
                            }
                          }}
                          className="flex min-w-0 flex-1 items-start gap-2.5"
                        >
                          <NotificationEventIcon eventType={item.event_type} />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5">
                              <span className="truncate text-xs font-bold text-foreground">
                                {item.title}
                              </span>
                              {!item.read_at && (
                                <span
                                  className="size-1.5 shrink-0 rounded-full bg-primary"
                                  aria-hidden
                                />
                              )}
                            </span>
                            <span className="mt-0.5 block line-clamp-2 text-[11px] leading-snug text-muted-foreground">
                              {item.body}
                            </span>
                            <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-muted-foreground">
                              {item.venue_name && (
                                <>
                                  <span className="max-w-[10rem] truncate">{item.venue_name}</span>
                                  <span aria-hidden>·</span>
                                </>
                              )}
                              <RelativeTime iso={item.created_at} />
                              <span className="sr-only">{meta.label}</span>
                            </span>
                          </span>
                        </Link>
                      </DropdownMenuItem>
                      {!item.read_at && (
                        <DropdownMenuItem
                          onSelect={(event) => {
                            event.preventDefault();
                            void markRead(item);
                          }}
                          disabled={markingId === item.id}
                          aria-label={`Mark ${item.title} as read`}
                          className="size-11 shrink-0 justify-center p-0 text-muted-foreground"
                        >
                          {markingId === item.id ? (
                            <Loader2 className="size-4 animate-spin" aria-hidden />
                          ) : (
                            <Check className="size-4" aria-hidden />
                          )}
                        </DropdownMenuItem>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            {!loading && error && items.length > 0 && (
              <div className="mx-1.5 mb-1.5 flex items-center gap-2 rounded-xl border border-destructive/20 bg-destructive/5 px-3 py-2 text-[11px] font-semibold text-destructive">
                <span className="flex-1">Refresh failed. Showing the last updates.</span>
                <DropdownMenuItem
                  onSelect={(event) => {
                    event.preventDefault();
                    void load();
                  }}
                  className="shrink-0 px-2 font-bold text-destructive focus:text-destructive"
                >
                  <RefreshCw className="size-3.5" aria-hidden />
                  Retry
                </DropdownMenuItem>
              </div>
            )}
          </div>

          {actionError && (
            <p className="border-t border-destructive/20 bg-destructive/5 px-3 py-2 text-[11px] font-semibold text-destructive" role="alert">
              {actionError}
            </p>
          )}

          <div className="border-t border-border p-1.5">
            <DropdownMenuItem asChild>
              <Link href="/owner/notifications" className="flex w-full items-center gap-2">
                <span className="flex-1">View all notifications</span>
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/owner/notifications/preferences" className="flex w-full items-center gap-2">
                <Settings2 className="size-3.5" aria-hidden />
                Notification settings
              </Link>
            </DropdownMenuItem>
            <div className="flex items-center gap-1.5 px-2 py-1.5 text-[11px] text-muted-foreground">
              <span
                className={cn(
                  'size-1.5 rounded-full',
                  realtimeState === 'live' ? 'bg-primary' : 'bg-muted-foreground/40'
                )}
                aria-hidden
              />
              <span>
                {realtimeState === 'live'
                  ? 'Live updates'
                  : realtimeState === 'offline'
                    ? 'Polling for updates'
                    : 'Reconnecting updates'}
              </span>
            </div>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

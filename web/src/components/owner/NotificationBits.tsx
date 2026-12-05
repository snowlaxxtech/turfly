'use client';

import * as React from 'react';
import {
  Bell,
  CalendarClock,
  CalendarPlus,
  CalendarX2,
  IndianRupee,
  TriangleAlert,
  UserCheck,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  formatNotificationAbsolute,
  formatNotificationRelative,
  type NotificationEventType,
} from '@/lib/notifications/types';

const EVENT_ICONS: Record<NotificationEventType, LucideIcon> = {
  'booking.created': CalendarPlus,
  'booking.cancelled': CalendarX2,
  'booking.rescheduled': CalendarClock,
  'booking.checked_in': UserCheck,
  'booking.payment_received': IndianRupee,
  'booking.payment_failed': TriangleAlert,
};

const EVENT_TONES: Record<NotificationEventType, string> = {
  'booking.created': 'border-primary/20 bg-primary/10 text-primary',
  'booking.cancelled': 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400',
  'booking.rescheduled': 'border-border bg-secondary text-secondary-foreground',
  'booking.checked_in': 'border-primary/20 bg-primary/10 text-primary',
  'booking.payment_received': 'border-primary/20 bg-primary/10 text-primary',
  'booking.payment_failed': 'border-destructive/25 bg-destructive/10 text-destructive',
};

const DEFAULT_TONE = 'border-border bg-secondary text-secondary-foreground';

export function NotificationEventIcon({
  eventType,
  className,
}: {
  eventType: string;
  className?: string;
}) {
  const Icon = (EVENT_ICONS as Record<string, LucideIcon | undefined>)[eventType] ?? Bell;
  const tone = (EVENT_TONES as Record<string, string | undefined>)[eventType] ?? DEFAULT_TONE;
  return (
    <span
      className={cn(
        'grid size-9 shrink-0 place-items-center rounded-xl border',
        tone,
        className
      )}
      aria-hidden
    >
      <Icon className="size-4" />
    </span>
  );
}

/**
 * Renders a deterministic absolute time on the server/first paint, then
 * switches to relative time after hydration. This avoids timezone hydration
 * mismatches while still giving owners a human-friendly timestamp.
 */
export function RelativeTime({
  iso,
  className,
}: {
  iso: string;
  className?: string;
}) {
  const [now, setNow] = React.useState<number | null>(null);
  const absolute = formatNotificationAbsolute(iso);

  React.useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <time dateTime={iso} title={absolute} className={className} suppressHydrationWarning>
      {now === null ? absolute : formatNotificationRelative(iso, now)}
    </time>
  );
}

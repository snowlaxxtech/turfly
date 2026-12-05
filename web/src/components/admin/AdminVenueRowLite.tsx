import Link from 'next/link';
import { StatusBadge } from '@/components/shell/StatusBadge';
import { MapPin } from 'lucide-react';

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

export function AdminVenueRowLite({ venue }: { venue: any }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-5 py-4">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-foreground">{venue.name}</p>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
          <MapPin className="size-3.5" /> {venue.locality}, {venue.city}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <StatusBadge status={venue.status} />
        <Link
          href="/platform-admin/approvals"
          aria-label={`Review ${venue.name}`}
          className={`inline-flex min-h-11 items-center rounded-lg px-3 text-xs font-semibold text-primary transition-colors hover:bg-primary/[0.06] ${focusRing}`}
        >
          Review
        </Link>
      </div>
    </div>
  );
}

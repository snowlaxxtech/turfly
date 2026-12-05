import Link from 'next/link';
import { ArrowLeft, RefreshCw, TriangleAlert } from 'lucide-react';
import { requireOwner } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { emailConfigured } from '@/lib/notifications/email';
import {
  parseQuietHours,
  type DigestMode,
  type NotificationPreferenceRow,
} from '@/lib/notifications/types';
import { DashboardShell, type ShellNavItem } from '@/components/shell/DashboardShell';
import { ButtonLink } from '@/components/ui/Button';
import { NotificationPreferences } from '@/components/owner/NotificationPreferences';

export const metadata = { title: 'Notification preferences' };
export const dynamic = 'force-dynamic';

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

interface PreferenceDbRow {
  venue_id: string | null;
  event_type: string;
  in_app: boolean;
  email: boolean;
  digest_mode: string;
  quiet_hours: unknown;
}

export default async function NotificationPreferencesPage() {
  const { user, memberships } = await requireOwner();
  const supabase = await supabaseServerReadClient();
  const membershipIds = memberships.map((membership) => membership.venue_id);

  const [venuesRes, preferencesRes] = await Promise.all([
    membershipIds.length > 0
      ? supabase
          .from('venues')
          .select('id, name, slug, status')
          .in('id', membershipIds)
          .order('name')
      : Promise.resolve({ data: [] as VenueOption[], error: null }),
    supabase
      .from('notification_preferences')
      .select('venue_id, event_type, in_app, email, digest_mode, quiet_hours')
      .eq('user_id', user.id),
  ]);

  const queryError = venuesRes.error || preferencesRes.error;
  const venues = ((venuesRes.data as VenueOption[] | null) ?? []).filter(
    (venue) => Boolean(venue?.id && venue?.name)
  );

  const globalRows: NotificationPreferenceRow[] = [];
  const venueRows: Record<string, NotificationPreferenceRow[]> = {};
  for (const raw of (preferencesRes.data as PreferenceDbRow[] | null) ?? []) {
    if (!raw || typeof raw.event_type !== 'string' || !raw.event_type) continue;
    const digest: DigestMode =
      raw.digest_mode === 'daily' || raw.digest_mode === 'weekly' ? raw.digest_mode : 'instant';
    const row: NotificationPreferenceRow = {
      venue_id: raw.venue_id ?? null,
      event_type: raw.event_type,
      in_app: raw.in_app === true,
      email: raw.email === true,
      digest_mode: digest,
      quiet_hours: parseQuietHours(raw.quiet_hours),
    };
    if (raw.venue_id) {
      (venueRows[raw.venue_id] ??= []).push(row);
    } else {
      globalRows.push(row);
    }
  }

  return (
    <DashboardShell
      user={{ full_name: user.full_name, email: user.email }}
      nav={NAV}
      eyebrow="Owner console"
      title="Notification preferences"
      venues={venues.map((venue) => ({
        id: venue.id,
        name: venue.name,
        slug: venue.slug,
        status: venue.status,
      }))}
    >
      <div className="mb-4">
        <Link
          href="/owner/notifications"
          className="inline-flex min-h-11 items-center gap-1.5 text-[11px] font-bold text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          Back to inbox
        </Link>
      </div>

      {queryError ? (
        <div
          role="alert"
          className="rounded-2xl border border-destructive/25 bg-destructive/[0.06] px-5 py-10 text-center"
        >
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-destructive/10 text-destructive">
            <TriangleAlert className="size-5" aria-hidden />
          </span>
          <h2 className="mt-4 font-display text-lg font-bold text-foreground">
            Notification preferences could not load
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
            We could not reach the preferences service. Your current notification choices are
            unchanged; retry below.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <ButtonLink href="/owner/notifications/preferences" variant="outline">
              <RefreshCw aria-hidden />
              Try again
            </ButtonLink>
            <ButtonLink href="/owner/notifications" variant="ghost">
              Back to inbox
            </ButtonLink>
          </div>
        </div>
      ) : (
        <NotificationPreferences
          venues={venues.map((venue) => ({ id: venue.id, name: venue.name }))}
          globalRows={globalRows}
          venueRows={venueRows}
          emailConfigured={emailConfigured()}
        />
      )}
    </DashboardShell>
  );
}

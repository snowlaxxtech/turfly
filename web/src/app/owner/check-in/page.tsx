import Link from 'next/link';
import { ArrowRight, ScanLine, ShieldAlert } from 'lucide-react';
import { requireOwner } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import {
  DashboardShell,
  type ShellNavItem,
  type ShellVenue,
} from '@/components/shell/DashboardShell';
import { CheckInScanner } from '@/components/owner/check-in/CheckInScanner';
import { ButtonLink } from '@/components/ui/Button';

export const metadata = {
  title: 'QR check-in',
  robots: { index: false, follow: false },
};
export const dynamic = 'force-dynamic';

const NAV: ShellNavItem[] = [
  { label: 'Overview', href: '/owner/dashboard', icon: 'overview', exact: true },
  { label: 'Check-in', href: '/owner/check-in', icon: 'passes' },
  { label: 'My venues', href: '/owner/venues', icon: 'venues' },
  { label: 'Subscription', href: '/owner/subscription', icon: 'payments' },
];

interface VenueRow {
  id: string;
  name: string;
  slug: string;
  status: string;
}

export default async function CheckInPage({
  searchParams,
}: {
  searchParams: Promise<{ venue?: string | string[] }>;
}) {
  const { venue } = await searchParams;
  const { user, memberships } = await requireOwner();
  const supabase = await supabaseServerReadClient();

  const memberVenueIds = memberships.map((membership) => membership.venue_id);
  const [memberVenues, ownedVenues] = await Promise.all([
    memberVenueIds.length
      ? supabase
          .from('venues')
          .select('id, name, slug, status')
          .in('id', memberVenueIds)
          .order('name')
      : Promise.resolve({ data: [] as VenueRow[] }),
    supabase
      .from('venues')
      .select('id, name, slug, status')
      .eq('owner_user_id', user.id)
      .order('name'),
  ]);

  const venueMap = new Map<string, VenueRow>();
  for (const row of [
    ...((memberVenues.data as VenueRow[] | null) ?? []),
    ...((ownedVenues.data as VenueRow[] | null) ?? []),
  ]) {
    if (row?.id) venueMap.set(row.id, row);
  }
  const venues = [...venueMap.values()].sort((a, b) => a.name.localeCompare(b.name));

  const requestedVenueId = typeof venue === 'string' ? venue : null;
  const selectedVenue =
    (requestedVenueId ? venueMap.get(requestedVenueId) : null) ?? venues[0] ?? null;

  let canCheckIn = true;
  let permissionWarning: string | null = null;
  if (selectedVenue) {
    const permission = await supabase.rpc('has_venue_permission', {
      p_venue_id: selectedVenue.id,
      p_permission: 'check_in',
    });
    if (permission.error) {
      permissionWarning =
        'Check-in permission could not be verified on this environment. The server will re-check when you scan.';
    } else if (permission.data !== true) {
      canCheckIn = false;
    }
  }

  const shellVenues: ShellVenue[] = venues.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    status: row.status,
  }));

  return (
    <DashboardShell
      user={{ full_name: user.full_name, email: user.email }}
      nav={NAV}
      eyebrow="Owner console"
      title="QR check-in"
      venues={shellVenues}
      activeVenueId={selectedVenue?.id}
      venueStatus={selectedVenue?.status}
    >
      <div className="mx-auto w-full max-w-2xl space-y-4">
        <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
          <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-primary">
            <ScanLine className="size-3.5" aria-hidden /> Gate entry
          </p>
          <h2 className="mt-1.5 font-display text-xl font-bold tracking-tight text-foreground">
            Scan the customer&apos;s pass
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Check-in opens 60 minutes before the slot and closes 60 minutes after the start (or at
            the slot end for longer sessions). Every scan is recorded against your staff account
            and cannot be undone from this screen.
          </p>
        </div>

        {venues.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card/50 px-5 py-12 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
              <ScanLine className="size-5" aria-hidden />
            </span>
            <h2 className="mt-4 font-display text-lg font-bold text-foreground">
              No venue to check in yet
            </h2>
            <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
              Create a venue first. Staff with a venue membership will see their venues here.
            </p>
            <div className="mt-5">
              <ButtonLink href="/owner/onboarding?new=1">
                Create venue <ArrowRight aria-hidden />
              </ButtonLink>
            </div>
          </div>
        ) : !selectedVenue ? (
          <div className="rounded-2xl border border-border bg-card p-6 text-center text-xs text-muted-foreground">
            Choose a venue to start checking in.
          </div>
        ) : !canCheckIn ? (
          <div
            role="status"
            className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.07] p-4 text-xs leading-relaxed text-amber-800 dark:text-amber-300"
          >
            <p className="flex items-center gap-2 font-bold">
              <ShieldAlert className="size-4" aria-hidden /> Check-in permission required
            </p>
            <p className="mt-1">
              You do not have check-in permission for {selectedVenue.name}. Ask the venue owner or
              manager to grant it.
            </p>
            <Link
              href={`/owner/venues/${selectedVenue.id}/staff`}
              className="mt-2 inline-flex min-h-11 items-center font-black underline underline-offset-2"
            >
              Open staff permissions
            </Link>
          </div>
        ) : (
          <>
            {permissionWarning && (
              <div
                role="status"
                className="rounded-xl border border-amber-500/25 bg-amber-500/[0.07] px-4 py-3 text-[11px] font-semibold leading-relaxed text-amber-800 dark:text-amber-300"
              >
                {permissionWarning}
              </div>
            )}
            <CheckInScanner
              venues={venues.map((row) => ({ id: row.id, name: row.name }))}
              selectedVenueId={selectedVenue.id}
            />
          </>
        )}
      </div>
    </DashboardShell>
  );
}

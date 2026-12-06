import Link from 'next/link';
import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { DashboardShell, type ShellNavItem } from '@/components/shell/DashboardShell';
import { Badge } from '@/components/ui/badge';
import { ArrowUpRight } from 'lucide-react';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

export default async function VenueOwnerLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ venueId: string }>;
}) {
  const { venueId } = await params;
  const { user } = await requireVenueAccess(venueId, `/owner/venues/${venueId}`);
  const supabase = await supabaseServerReadClient();

  const [venueRes, membershipsRes] = await Promise.all([
    supabase.from('venues').select('id, name, slug, status').eq('id', venueId).maybeSingle(),
    supabase.from('venue_members').select('venue_id').eq('user_id', user.id),
  ]);

  if (!venueRes.data) {
    return (
      <div className="grid min-h-screen place-items-center bg-background px-4">
        <div className="max-w-sm rounded-2xl border border-border bg-card p-8 text-center">
          <h1 className="font-display text-lg font-bold text-foreground">Venue unavailable</h1>
          <p className="mt-1 text-xs text-muted-foreground">This venue does not exist or you are not a member of it.</p>
          <Link href="/owner/dashboard" className="mt-4 inline-flex h-11 items-center rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground">Back to overview</Link>
        </div>
      </div>
    );
  }

  const ids = (membershipsRes.data || []).map((m: any) => m.venue_id);
  const { data: venues } = ids.length
    ? await supabase.from('venues').select('id, name, slug, status').in('id', ids).order('name')
    : { data: [] as any[] };

  const venue = venueRes.data as any;

  const nav: ShellNavItem[] = [
    { label: 'Overview', href: '/owner/dashboard', icon: 'overview', exact: true, section: 'Daily' },
    { label: 'Calendar', href: `/owner/venues/${venueId}/calendar`, icon: 'calendar', section: 'Daily' },
    { label: 'Bookings', href: `/owner/venues/${venueId}/bookings`, icon: 'bookings', section: 'Daily' },
    { label: 'Check-in', href: `/owner/check-in?venue=${venueId}`, icon: 'passes', section: 'Daily' },
    { label: 'Payments & payouts', href: `/owner/venues/${venueId}/payments/setup`, icon: 'payments', section: 'Turf & Money' },
    { label: 'Money & cash', href: `/owner/venues/${venueId}/finance`, icon: 'finance', section: 'Turf & Money' },
    { label: 'Pricing & offers', href: `/owner/venues/${venueId}/pricing`, icon: 'pricing', section: 'Turf & Money' },
    { label: 'Website & photos', href: `/owner/venues/${venueId}/website`, icon: 'website', section: 'Turf & Money' },
    { label: 'Staff & settings', href: `/owner/venues/${venueId}/settings`, icon: 'settings', section: 'Settings' },
  ];

  return (
    <DashboardShell
      user={{ full_name: user.full_name, email: user.email }}
      nav={nav}
      eyebrow="Venue workspace"
      title={venue.name}
      titleFromNav
      venueStatus={venue.status}
      activeVenueId={venueId}
      venues={((venues as any[]) || []).map((v) => ({ id: v.id, name: v.name, slug: v.slug, status: v.status }))}
      actions={
        <Link
          href={`/t/${venue.slug}`}
          target="_blank"
          className="hidden h-11 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-[11px] font-bold text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:inline-flex"
        >
          View public page <ArrowUpRight className="size-3.5" />
        </Link>
      }
    >
      {venue.status !== 'approved' && (
        <div className="mb-5 flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/25 bg-amber-500/[0.07] px-4 py-3 text-xs font-semibold text-amber-900 dark:text-amber-200">
          <Badge variant="warn">{venue.status.replace(/_/g, ' ')}</Badge>
          <span>
            {venue.status === 'pending_review'
              ? 'Your venue is under review and will be accepted by the BookTurfly team shortly. You can keep managing courts, pricing, photos, and payouts right now.'
              : venue.status === 'draft'
                ? 'Finish your venue details and submit for review so the BookTurfly team can approve and publish your booking page.'
                : 'This venue is not publicly bookable right now.'}
          </span>
          <Link href={`/owner/venues/${venueId}/settings`} className="ml-auto inline-flex min-h-11 items-center font-black underline underline-offset-2">
            {venue.status === 'pending_review' ? 'Review status' : 'Submit for review'}
          </Link>
        </div>
      )}
      {children}
    </DashboardShell>
  );
}

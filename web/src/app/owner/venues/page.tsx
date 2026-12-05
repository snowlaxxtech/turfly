import Link from 'next/link';
import { requireOwner } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { DashboardShell, type ShellNavItem } from '@/components/shell/DashboardShell';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/Button';
import { StatusBadge } from '@/components/shell/StatusBadge';
import { Plus, ExternalLink, CalendarRange, Settings2, Star, MapPin } from 'lucide-react';
import { ArchiveVenueButton } from '@/components/owner/OwnerExtras';

export const metadata = { title: 'My venues' };
export const dynamic = 'force-dynamic';

const NAV: ShellNavItem[] = [
  { label: 'Overview', href: '/owner/dashboard', icon: 'overview', exact: true },
  { label: 'My venues', href: '/owner/venues', icon: 'venues' },
  { label: 'Add venue', href: '/owner/onboarding?new=1', icon: 'add' },
  { label: 'Subscription', href: '/owner/subscription', icon: 'payments' },
];

export default async function OwnerVenuesPage() {
  const { user, memberships } = await requireOwner();
  const supabase = await supabaseServerReadClient();
  const ids = memberships.map((m) => m.venue_id);

  const [{ data: venues }, { data: subs }] = await Promise.all([
    ids.length ? supabase.from('venues').select('id, name, slug, status, city, locality, cover_image, rating, review_count').in('id', ids).order('created_at') : Promise.resolve({ data: [] as any[] }),
    ids.length ? supabase.from('subscriptions').select('venue_id, plan, status, current_period_end').in('venue_id', ids) : Promise.resolve({ data: [] as any[] }),
  ]);
  const subByVenue: Record<string, any> = {};
  ((subs as any[]) || []).forEach((s) => { subByVenue[s.venue_id] = s; });

  const rows = ((venues as any[]) || []);

  return (
    <DashboardShell
      user={{ full_name: user.full_name, email: user.email }}
      nav={NAV}
      eyebrow="Owner console"
      title="My venues"
      actions={<ButtonLink href="/owner/onboarding?new=1" size="sm" className="h-11"><Plus className="size-3.5" /> New venue</ButtonLink>}
    >
      <div className="space-y-6">
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Drafts are unlimited. A venue appears publicly only when it is approved, its subscription is active and its court count fits the plan limit.
        </p>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((v) => {
            const s = subByVenue[v.id];
            const entitled = ['trialing', 'active', 'past_due', 'grace'].includes(s?.status || '');
            return (
              <div key={v.id} className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
                <div className="h-32 bg-muted">
                  {v.cover_image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={v.cover_image} alt="" className="size-full object-cover" />
                  )}
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-display text-base font-semibold text-foreground">{v.name}</p>
                    <StatusBadge status={v.status} />
                  </div>
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground"><MapPin className="size-3.5" /> {v.locality}, {v.city}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Star className="size-3.5 text-lime-500" /> {v.review_count > 0 ? `${v.rating} (${v.review_count})` : 'No reviews yet'}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                      {s?.plan || 'No plan'}
                    </span>
                    <StatusBadge status={s?.status} label={s ? undefined : 'No plan'} />
                    <Badge variant="secondary">{entitled && v.status === 'approved' ? 'Public eligible' : 'Not public'}</Badge>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
                    <Link href={`/owner/venues/${v.id}/calendar`} className="inline-flex h-11 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"><CalendarRange className="size-3.5" /> Calendar</Link>
                    <Link href={`/owner/venues/${v.id}/settings`} className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"><Settings2 className="size-3.5" /> Settings</Link>
                    <Link href={`/t/${v.slug}`} className="inline-flex h-11 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary">Preview <ExternalLink className="size-3.5" /></Link>
                    {v.status !== 'archived' && <ArchiveVenueButton venueId={v.id} />}
                  </div>
                </div>
              </div>
            );
          })}
          <Link href="/owner/onboarding?new=1" className="grid min-h-[280px] place-items-center rounded-lg border border-dashed border-border bg-card/40 text-center transition-colors hover:border-primary/40">
            <div>
              <span className="mx-auto grid size-12 place-items-center rounded-lg bg-primary/[0.07] text-primary"><Plus className="size-5" /></span>
              <p className="mt-3 text-sm font-semibold text-foreground">Add a venue</p>
              <p className="mt-1 text-xs text-muted-foreground">Draft first, publish after review.</p>
            </div>
          </Link>
        </div>

        {rows.length === 0 && (
          <p className="rounded-lg border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
            No venues yet. Start a draft; drafting does not need a subscription.
          </p>
        )}
      </div>
    </DashboardShell>
  );
}

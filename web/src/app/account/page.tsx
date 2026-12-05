import Link from 'next/link';
import { requireUser } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { ButtonLink } from '@/components/ui/Button';
import { Badge } from '@/components/ui/badge';
import { formatDate, formatTime } from '@/lib/utils';
import {
  ArrowRight,
  Bookmark,
  CalendarCheck2,
  Compass,
  KeyRound,
  LifeBuoy,
  MapPin,
  Star,
  User2,
} from 'lucide-react';

export const metadata = { title: 'My account' };
export const dynamic = 'force-dynamic';

export default async function AccountPage() {
  const user = await requireUser('/account');
  const supabase = await supabaseServerReadClient();

  const [upcomingRes, countRes, savedRes] = await Promise.all([
    supabase
      .from('bookings')
      .select('id, public_code, starts_at, ends_at, status, venues(name, locality, city)')
      .eq('user_id', user.id)
      .gte('starts_at', new Date().toISOString())
      .not('status', 'in', '(cancelled_by_customer,cancelled_by_venue,expired)')
      .order('starts_at')
      .limit(1)
      .maybeSingle(),
    supabase.from('bookings').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
    supabase.from('favorites').select('venue_id', { count: 'exact', head: true }).eq('user_id', user.id),
  ]);

  const next = upcomingRes.data as any;
  const totalBookings = countRes.count ?? 0;
  const savedCount = savedRes.count ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">Player hub</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Hi, {user.full_name.split(' ')[0]}
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">{user.email}</p>
        </div>
        <ButtonLink href="/explore" variant="premium" size="sm" className="min-h-11">
          <Compass className="size-4" aria-hidden /> Find a turf
        </ButtonLink>
      </div>

      {/* Minimalist Flat 2.0 Bento Grid */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-border bg-card p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Next booking pass
            </span>
            <Badge variant="secondary">{totalBookings} total</Badge>
          </div>
          {next ? (
            <div className="mt-4 rounded-xl border border-primary/20 bg-primary/[0.04] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-lg font-black tracking-[0.2em] text-primary">{next.public_code}</p>
                <span className="rounded-full bg-primary/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-primary">
                  {String(next.status).replace(/_/g, ' ')}
                </span>
              </div>
              <p className="mt-2 font-display text-lg font-bold text-foreground">{next.venues?.name}</p>
              <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-muted-foreground">
                <MapPin className="size-3.5 shrink-0 text-primary" aria-hidden /> {next.venues?.locality}, {next.venues?.city}
              </p>
              <p className="mt-3 text-xs font-bold tabular-nums text-foreground">
                {formatDate(next.starts_at, { weekday: 'short', day: 'numeric', month: 'short' })} | {formatTime(next.starts_at)} - {formatTime(next.ends_at)}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <ButtonLink href={`/account/bookings/${next.id}`} variant="premium" size="sm" className="min-h-11">
                  Open pass <ArrowRight className="size-3.5" aria-hidden />
                </ButtonLink>
                <ButtonLink href="/account/bookings" variant="outline" size="sm" className="min-h-11">
                  All bookings
                </ButtonLink>
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-dashed border-border bg-background/60 px-4 py-8 text-center">
              <CalendarCheck2 className="mx-auto size-6 text-primary/70" aria-hidden />
              <p className="mt-2.5 text-sm font-semibold text-foreground">No upcoming bookings yet</p>
              <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-muted-foreground">
                Browse nearby turfs or recover a guest booking pass with your secure link.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <ButtonLink href="/explore" variant="premium" size="sm" className="min-h-11">
                  Explore venues
                </ButtonLink>
                <ButtonLink href="/booking/lookup" variant="outline" size="sm" className="min-h-11">
                  Find guest pass
                </ButtonLink>
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 lg:col-span-5">
          <StatTile href="/account/bookings" icon={CalendarCheck2} label="Bookings" value={String(totalBookings)} hint="Upcoming and past" />
          <StatTile href="/account/saved" icon={Bookmark} label="Saved turfs" value={String(savedCount)} hint="Quick rebook list" />
          <QuickLink href="/account/reviews" icon={Star} title="Reviews" desc="Verified match feedback" className="col-span-2" />
          <QuickLink href="/account/guest-lookup" icon={KeyRound} title="Guest pass lookup" desc="Recover a booking with link" className="col-span-2" />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <QuickLink href="/account/profile" icon={User2} title="Profile and mobile" desc="Keep details ready for faster checkout" />
        <QuickLink href="/account/support" icon={LifeBuoy} title="Booking support" desc="Report an issue or check ticket replies" />
        <QuickLink href="/explore" icon={Compass} title="Discover venues" desc="Filter by sport, locality and live slots" />
      </div>
    </div>
  );
}

function StatTile({
  href,
  icon: Icon,
  label,
  value,
  hint,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Link
      href={href}
      className="group flex min-h-28 flex-col justify-between rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/40"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">{label}</span>
        <span className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary">
          <Icon className="size-4" aria-hidden />
        </span>
      </div>
      <div>
        <p className="font-display text-2xl font-bold tabular-nums text-foreground">{value}</p>
        <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p>
      </div>
    </Link>
  );
}

function QuickLink({
  href,
  icon: Icon,
  title,
  desc,
  className = '',
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  desc: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={`group flex min-h-16 items-center gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/40 ${className}`}
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
        <Icon className="size-4" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-foreground">{title}</span>
        <span className="block truncate text-xs text-muted-foreground">{desc}</span>
      </span>
      <ArrowRight className="ml-auto size-4 shrink-0 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
    </Link>
  );
}

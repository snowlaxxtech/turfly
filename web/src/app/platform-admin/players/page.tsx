import { requirePlatformAdmin } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { Badge } from '@/components/ui/badge';
import { EmptyState, ReportError, ReportKpi } from '@/components/reports/report-ui';
import { formatCount, formatInr, formatIstDate } from '@/components/reports/report-format';

export const metadata = { title: 'Players' };
export const dynamic = 'force-dynamic';

type Profile = {
  id: string;
  full_name: string | null;
  phone: string | null;
  created_at: string | null;
};

type Booking = {
  customer_id: string | null;
  total_amount_paise: number | null;
  status: string | null;
  starts_at: string | null;
};

function maskPhone(value: string | null): string {
  const digits = (value || '').replace(/\D/g, '');
  if (digits.length < 4) return 'Not added';
  return `+91 ${'*'.repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`;
}

export default async function AdminPlayersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requirePlatformAdmin('/platform-admin/players');
  const { q } = await searchParams;
  const supabase = await supabaseServerReadClient();

  const [profilesResult, ownersResult, bookingsResult] = await Promise.all([
    supabase.from('profiles').select('id, full_name, phone, created_at').order('created_at', { ascending: false }).limit(500),
    supabase.from('owner_accounts').select('user_id'),
    supabase.from('bookings').select('customer_id, total_amount_paise, status, starts_at').not('customer_id', 'is', null).order('starts_at', { ascending: false }).limit(2_000),
  ]);

  if (profilesResult.error || ownersResult.error || bookingsResult.error) {
    return <ReportError title="Player records unavailable" description="Player records could not be read. Check the platform-admin session and database policies." />;
  }

  const ownerIds = new Set(((ownersResult.data as { user_id: string }[] | null) || []).map((row) => row.user_id));
  const bookingMap = new Map<string, { count: number; spend: number; last: string | null }>();
  for (const booking of ((bookingsResult.data as Booking[] | null) || [])) {
    if (!booking.customer_id) continue;
    const current = bookingMap.get(booking.customer_id) || { count: 0, spend: 0, last: null };
    current.count += 1;
    if (booking.status === 'confirmed' || booking.status === 'completed') current.spend += Number(booking.total_amount_paise || 0);
    if (booking.starts_at && (!current.last || booking.starts_at > current.last)) current.last = booking.starts_at;
    bookingMap.set(booking.customer_id, current);
  }

  let players = ((profilesResult.data as Profile[] | null) || [])
    .filter((profile) => !ownerIds.has(profile.id))
    .map((profile) => ({ ...profile, ...(bookingMap.get(profile.id) || { count: 0, spend: 0, last: null }) }));

  if (q) {
    const needle = q.toLowerCase();
    players = players.filter((player) => `${player.full_name || ''} ${player.phone || ''}`.toLowerCase().includes(needle));
  }
  players.sort((a, b) => b.count - a.count || (a.full_name || '').localeCompare(b.full_name || ''));

  const withBookings = players.filter((player) => player.count > 0);
  const repeat = players.filter((player) => player.count > 1);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-primary">Demand side</p>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">Players with a BookTurfly profile and their booking history. Phone numbers are masked; open a booking from the booking explorer for an incident.</p>
        </div>
        <Badge variant="outline">AAL2 required</Badge>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <ReportKpi label="Player profiles" value={formatCount(players.length)} hint="Excludes owner accounts" definition="All non-owner profiles in the current page of records." />
        <ReportKpi label="Have booked" value={formatCount(withBookings.length)} hint="At least one linked booking" definition="Players with at least one booking linked to their profile." />
        <ReportKpi label="Repeat players" value={formatCount(repeat.length)} hint="More than one booking" definition="Players with two or more linked bookings." />
      </div>

      <form method="get" className="max-w-sm">
        <input name="q" defaultValue={q || ''} placeholder="Search player name or phone" aria-label="Search players" className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm" />
      </form>

      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        {players.length === 0 ? (
          <EmptyState title="No player profiles found" description={q ? 'Try a different name or phone number.' : 'Player profiles appear here after they create an account.'} />
        ) : (
          <ul className="divide-y divide-border">
            {players.slice(0, 100).map((player) => (
              <li key={player.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-foreground">{player.full_name || 'Unnamed player'}</p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">{maskPhone(player.phone)} / joined {player.created_at ? formatIstDate(player.created_at) : 'unknown'}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-right">
                  <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-bold text-muted-foreground">{formatCount(player.count)} booking{player.count === 1 ? '' : 's'}</span>
                  <span className="text-[10px] font-semibold tabular-nums text-foreground">{formatInr(player.spend)}</span>
                  {player.count > 1 ? <Badge variant="secondary">Repeat</Badge> : null}
                  {player.last ? <span className="hidden text-[10px] text-muted-foreground sm:inline">Last {formatIstDate(player.last)}</span> : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {players.length > 100 ? <p className="text-[10px] text-muted-foreground">Showing the first 100 players. Add server-side pagination before the player base grows.</p> : null}
    </div>
  );
}

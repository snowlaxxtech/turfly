import Link from 'next/link';
import { requireUser } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import CancelBookingButton from '@/components/account/CancelBookingButton';
import { icsHrefFromIso } from '@/lib/calendar/ics';
import { resolveMapsHref } from '@/lib/maps';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/Button';
import { CalendarDays, Download, MapPin, Ticket } from 'lucide-react';
import { cn, formatDate, formatTime } from '@/lib/utils';

export const metadata = { title: 'My bookings' };
export const dynamic = 'force-dynamic';

interface Row {
  id: string;
  public_code: string;
  status: string;
  payment_status: string;
  starts_at: string;
  ends_at: string;
  amount_paise: number;
  total_amount_paise: number;
  venue_id: string;
  court_id: string;
  sport_slug: string;
  venues: {
    name: string;
    locality: string;
    city: string;
    slug: string;
    google_maps_url: string | null;
    directions_url: string | null;
    lat: number | string | null;
    lng: number | string | null;
  } | null;
  courts: { name: string } | null;
}

export default async function BookingsPage() {
  const user = await requireUser('/account/bookings');
  const supabase = await supabaseServerReadClient();
  const { data: bookings } = await supabase
    .from('bookings')
    .select(
      'id, public_code, status, payment_status, starts_at, ends_at, amount_paise, total_amount_paise, venue_id, court_id, sport_slug, venues(name, locality, city, slug, google_maps_url, directions_url, lat, lng), courts(name)'
    )
    .eq('user_id', user.id)
    .order('starts_at', { ascending: false });

  const rows = (bookings as unknown as Row[]) || [];
  const now = Date.now();
  const upcoming = rows.filter((b) => new Date(b.starts_at).getTime() > now && !isEnded(b.status));
  const past = rows.filter((b) => new Date(b.starts_at).getTime() <= now && !isEnded(b.status));
  const cancelledRows = rows.filter((b) => isEnded(b.status));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">My bookings</h1>
          <p className="mt-1 text-xs text-muted-foreground">{upcoming.length} upcoming · {past.length} past</p>
        </div>
        <ButtonLink href="/turfs" variant="outline" size="sm">Book another slot</ButtonLink>
      </div>

      <Section title="Upcoming" rows={upcoming} empty="No upcoming matches yet." cta />
      <Section title="Past" rows={past} empty="Past matches will appear here." />
      {cancelledRows.length > 0 && <Section title="Cancelled & expired" rows={cancelledRows} empty="" muted />}
    </div>
  );
}

function isEnded(status: string): boolean {
  return status.startsWith('cancelled') || status === 'expired' || status === 'no_show';
}

function Section({ title, rows, empty, cta, muted }: { title: string; rows: Row[]; empty: string; cta?: boolean; muted?: boolean }) {
  if (rows.length === 0 && !empty) return null;
  return (
    <section>
      <h2 className="font-display text-sm font-bold text-foreground">{title}</h2>
      {rows.length === 0 ? (
        <div className="mt-3 rounded-2xl border border-dashed border-border py-10 text-center">
          <Ticket className="mx-auto size-5 text-muted-foreground/50" />
          <p className="mt-2 text-xs font-medium text-muted-foreground">{empty}</p>
          {cta && <ButtonLink href="/turfs" variant="premium" size="sm" className="mt-3">Find a turf</ButtonLink>}
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          {rows.map((b) => <BookingRow key={b.id} b={b} muted={muted} />)}
        </div>
      )}
    </section>
  );
}

function BookingRow({ b, muted }: { b: Row; muted?: boolean }) {
  const ended = isEnded(b.status);
  const isUpcoming = new Date(b.starts_at).getTime() > Date.now() && !ended;
  const location = [b.venues?.name, b.venues?.locality, b.venues?.city].filter(Boolean).join(', ');
  const mapsHref = resolveMapsHref(b.venues);
  const calendarHref = icsHrefFromIso({
    code: b.public_code,
    startsAt: b.starts_at,
    endsAt: b.ends_at,
    courtName: b.courts?.name,
    venueName: b.venues?.name,
    location,
  });
  return (
    <div className={cn('rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5', muted && 'opacity-75')}>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-black tracking-[0.18em] text-primary">{b.public_code}</span>
            <Badge variant={ended ? 'danger' : isUpcoming ? 'default' : 'secondary'}>{b.status.replace(/_/g, ' ')}</Badge>
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{b.payment_status.replace(/_/g, ' ')}</span>
          </div>
          <h3 className="mt-2 font-display text-[15px] font-bold text-foreground">{b.venues?.name || 'Venue'}</h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-muted-foreground">
            <span className="inline-flex items-center gap-1"><MapPin className="size-3" /> {b.venues?.locality}, {b.venues?.city}</span>
            <span>{b.courts?.name}</span>
          </p>
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-foreground">
            <CalendarDays className="size-3.5 text-primary" />
            {formatDate(b.starts_at, { weekday: 'short', day: 'numeric', month: 'short' })} · {formatTime(b.starts_at)} - {formatTime(b.ends_at)}
          </p>
        </div>
        <div className="shrink-0 sm:text-right">
          <p className="font-display text-lg font-bold tabular-nums text-foreground">₹{(b.total_amount_paise / 100).toFixed(0)}</p>
          <p className="text-[10px] font-medium text-muted-foreground">total</p>
        </div>
      </div>

      {isUpcoming && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
          <a
            href={calendarHref}
            download="turfly-booking.ics"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-2.5 text-[11px] font-bold text-muted-foreground transition-colors hover:text-foreground"
          >
            <Download className="size-3.5" /> Calendar
          </a>
          {mapsHref && (
            <a
              href={mapsHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-2.5 text-[11px] font-bold text-muted-foreground transition-colors hover:text-foreground"
            >
              <MapPin className="size-3.5" /> Directions
            </a>
          )}
          <Link href={`/account/bookings/${b.id}`} className="inline-flex h-8 items-center rounded-lg border border-border px-2.5 text-[11px] font-bold text-muted-foreground hover:text-foreground">Booking pass</Link>
          <span className="ml-auto"><CancelBookingButton bookingId={b.id} /></span>
        </div>
      )}
    </div>
  );
}

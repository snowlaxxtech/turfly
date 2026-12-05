import Link from 'next/link';
import { z } from 'zod';
import { ArrowLeft, ChevronLeft, ChevronRight, RefreshCw, ShieldCheck } from 'lucide-react';
import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseAdminClient } from '@/lib/supabase/admin';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/Button';
import { formatIstDateTime, isValidIsoDate } from '@/lib/cash/date';
import {
  formatAuditMetadata,
  isSafeAuditFilter,
} from '@/app/owner/venues/[venueId]/audit/audit-format';

export const metadata = { title: 'Audit log', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

const PAGE_SIZE = 50;
const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const fieldClass = `h-11 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground shadow-sm focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/15 ${focusRing}`;

const ENTITIES = [
  'bookings',
  'payments',
  'refunds',
  'daily_closings',
  'cash_handovers',
  'venue_closures',
  'review_requests',
  'venue_permissions',
  'venue_members',
  'venues',
];

interface AuditRow {
  id: string;
  actor: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  metadata: unknown;
  created_at: string;
}

export default async function VenueAuditPage({
  params,
  searchParams,
}: {
  params: Promise<{ venueId: string }>;
  searchParams: Promise<{
    actor?: string;
    action?: string;
    entity?: string;
    from?: string;
    to?: string;
    page?: string;
  }>;
}) {
  const { venueId } = await params;
  const search = await searchParams;
  const { role } = await requireVenueAccess(venueId, `/owner/venues/${venueId}/audit`);

  if (role !== 'owner' && role !== 'manager') {
    return (
      <div className="rounded-lg border border-border bg-card p-6">
        <p className="font-display text-base font-semibold text-foreground">Audit log access required</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Only venue owners and managers can read the audit trail. Ask the owner to update your permissions.
        </p>
        <div className="mt-4">
          <ButtonLink href={`/owner/venues/${venueId}/bookings`} variant="outline" className="h-11">
            <ArrowLeft /> Back to bookings
          </ButtonLink>
        </div>
      </div>
    );
  }

  const actor = z.string().uuid().safeParse(search.actor || '').success ? search.actor! : '';
  const action = isSafeAuditFilter(search.action) ? search.action!.trim() : '';
  const entity = isSafeAuditFilter(search.entity) ? search.entity!.trim() : '';
  const from = isValidIsoDate(search.from) ? search.from : '';
  const to = isValidIsoDate(search.to) ? search.to : '';
  const parsedPage = Number.parseInt(search.page || '1', 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  let admin;
  try {
    admin = supabaseAdminClient();
  } catch {
    return (
      <div className="rounded-lg border border-amber-500/25 bg-amber-500/[0.06] p-5">
        <p className="font-display text-base font-semibold text-foreground">Audit log needs server configuration</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Audit rows are protected by platform-admin RLS. This owner view needs the server service role key
          (<code className="font-mono">SUPABASE_SERVICE_ROLE_KEY</code>) to read them after the membership and role gate.
        </p>
      </div>
    );
  }

  let query = admin
    .from('audit_logs')
    .select('id, actor, action, entity, entity_id, metadata, created_at', { count: 'exact' })
    .eq('venue_id', venueId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  if (actor) query = query.eq('actor', actor);
  if (action) query = query.eq('action', action);
  if (entity) query = query.eq('entity', entity);
  if (from) query = query.gte('created_at', `${from}T00:00:00+05:30`);
  if (to) query = query.lte('created_at', `${to}T23:59:59+05:30`);

  const { data, error, count } = await query;
  const rows = (data as AuditRow[] | null) || [];

  const actorIds = Array.from(new Set(rows.map((row) => row.actor).filter((id): id is string => Boolean(id))));
  const profilesRes = actorIds.length
    ? await admin.from('profiles').select('id, full_name').in('id', actorIds)
    : { data: [] as Array<{ id: string; full_name: string | null }> };
  const actorNames = new Map(
    ((profilesRes.data as Array<{ id: string; full_name: string | null }> | null) || []).map((profile) => [
      profile.id,
      profile.full_name || profile.id.slice(0, 8),
    ])
  );

  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  const hrefFor = (nextPage: number) => {
    const queryString = new URLSearchParams();
    if (actor) queryString.set('actor', actor);
    if (action) queryString.set('action', action);
    if (entity) queryString.set('entity', entity);
    if (from) queryString.set('from', from);
    if (to) queryString.set('to', to);
    if (nextPage > 1) queryString.set('page', String(nextPage));
    const suffix = queryString.toString();
    return `/owner/venues/${venueId}/audit${suffix ? `?${suffix}` : ''}`;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link
            href={`/owner/venues/${venueId}/bookings`}
            className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary"
          >
            <ArrowLeft className="size-3.5" aria-hidden /> Back to bookings
          </Link>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground">Audit log</h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
            Owner and staff writes recorded against this venue. Metadata is shown as escaped text, and sensitive keys are redacted.
          </p>
        </div>
        <Badge variant="secondary">
          {count ?? 0} event{(count ?? 0) === 1 ? '' : 's'}
        </Badge>
      </div>

      <form method="get" className="rounded-lg border border-border bg-card p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
          <label>
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Actor UUID</span>
            <input name="actor" defaultValue={actor} placeholder="Optional" className={fieldClass} />
          </label>
          <label>
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Action</span>
            <input name="action" defaultValue={action} placeholder="owner_set_booking_status" className={fieldClass} />
          </label>
          <label>
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Entity</span>
            <select name="entity" defaultValue={entity} className={fieldClass}>
              <option value="">All entities</option>
              {ENTITIES.map((value) => (
                <option key={value} value={value}>{value.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">From</span>
            <input name="from" type="date" defaultValue={from} className={fieldClass} />
          </label>
          <label>
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">To</span>
            <input name="to" type="date" defaultValue={to} className={fieldClass} />
          </label>
          <div className="flex gap-2">
            <button type="submit" className={`inline-flex h-11 items-center justify-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 ${focusRing}`}>
              Filter
            </button>
            <Link href={`/owner/venues/${venueId}/audit`} className={`inline-flex h-11 items-center justify-center rounded-lg border border-border px-3 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground ${focusRing}`}>
              Clear
            </Link>
          </div>
        </div>
      </form>

      {error ? (
        <div role="alert" className="rounded-lg border border-destructive/25 bg-destructive/[0.06] px-5 py-10 text-center">
          <p className="font-display text-base font-semibold text-foreground">Audit rows could not load</p>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
            Check the server service role configuration and try again.
          </p>
          <div className="mt-4">
            <ButtonLink href={hrefFor(1)} variant="outline" className="h-11">
              <RefreshCw /> Try again
            </ButtonLink>
          </div>
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border px-5 py-14 text-center">
          <ShieldCheck className="mx-auto size-6 text-primary" aria-hidden />
          <p className="mt-3 text-sm font-semibold text-foreground">No audit events match these filters</p>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
            Booking changes, collections, closings, permissions and exports write audit rows here.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <ul className="divide-y divide-border">
            {rows.map((row) => {
              const metadata = formatAuditMetadata(row.metadata);
              return (
                <li key={row.id} className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-semibold text-foreground">{row.action}</p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {row.actor ? actorNames.get(row.actor) || row.actor.slice(0, 8) : 'System'} | {row.entity}
                        {row.entity_id ? ` | ${row.entity_id}` : ''}
                      </p>
                    </div>
                    <time className="text-[11px] font-medium text-muted-foreground" dateTime={row.created_at}>
                      {formatIstDateTime(row.created_at)}
                    </time>
                  </div>
                  {metadata.length > 0 && (
                    <dl className="mt-3 flex flex-wrap gap-1.5">
                      {metadata.map((entry) => (
                        <div key={entry.key} className="max-w-full rounded-md border border-border bg-muted/40 px-2 py-1 text-[10px]">
                          <dt className="inline font-semibold text-muted-foreground">{entry.key}: </dt>
                          <dd className={`inline break-words ${entry.redacted ? 'italic text-muted-foreground' : 'text-foreground'}`}>
                            {entry.value || 'empty'}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3">
            <span className="text-[11px] text-muted-foreground">
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              {page > 1 ? (
                <ButtonLink href={hrefFor(page - 1)} variant="outline" size="sm" className="h-11">
                  <ChevronLeft /> Previous
                </ButtonLink>
              ) : (
                <span className="inline-flex h-11 items-center rounded-lg border border-border px-3 text-xs font-semibold text-muted-foreground/50">
                  <ChevronLeft className="size-3.5" /> Previous
                </span>
              )}
              {page < totalPages ? (
                <ButtonLink href={hrefFor(page + 1)} variant="outline" size="sm" className="h-11">
                  Next <ChevronRight />
                </ButtonLink>
              ) : (
                <span className="inline-flex h-11 items-center rounded-lg border border-border px-3 text-xs font-semibold text-muted-foreground/50">
                  Next <ChevronRight className="size-3.5" />
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

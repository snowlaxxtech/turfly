import Link from 'next/link';
import { ArrowRight, Clock3, ShieldAlert } from 'lucide-react';
import { requirePlatformAdmin } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/Button';
import { AdminVenueRowLite } from '@/components/admin/AdminVenueRowLite';
import { FunnelTable, WeeklyBookingsChart } from '@/components/reports/charts';
import { Definitions, EmptyState, ReportCard, ReportError, ReportKpi, ReportWarning, TableShell } from '@/components/reports/report-ui';
import { formatCount, formatInr, formatIstDateTime, formatIstTimestamp, formatPercent, todayInIst } from '@/components/reports/report-format';
import {
  VENUE_ISSUE_LABELS,
  buildActivationFunnel,
  buildVenueHealth,
  buildWeeklyBookingBuckets,
  computeMrr,
  computeTrialConversion,
  type PlatformBooking,
  type PlatformPaymentAccount,
  type PlatformReviewSetting,
  type PlatformSubscription,
  type PlatformVenue,
} from '@/components/reports/platform-report-data';
import { fetchAllRows } from '@/components/reports/query-utils';

export const metadata = { title: 'Platform overview' };
export const dynamic = 'force-dynamic';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

export default async function AdminOverviewPage() {
  await requirePlatformAdmin('/platform-admin/overview');
  const supabase = await supabaseServerReadClient();
  const today = todayInIst();
  const nowIso = new Date().toISOString();

  const [venuesResult, ownersResult, publicResult, subscriptionsResult, bookingsResult, paymentAccountsResult, reviewSettingsResult, supportOpenResult, hiddenReviewsResult, initiatedRefundsResult, auditsResult] =
    await Promise.all([
      fetchAllRows<PlatformVenue>((offset, limit) =>
        supabase
          .from('venues')
          .select('id, name, slug, status, submitted_at, owner_user_id, published_branding_version_id, created_at, city, locality')
          .order('name')
          .range(offset, offset + limit - 1)
      ),
      supabase.from('owner_accounts').select('user_id', { count: 'exact', head: true }),
      fetchAllRows<{ id: string }>((offset, limit) =>
        supabase.from('public_venues').select('id').range(offset, offset + limit - 1)
      ),
      fetchAllRows<PlatformSubscription>((offset, limit) =>
        supabase
          .from('subscriptions')
          .select('status, monthly_price_paise, plan, trial_ends_at')
          .range(offset, offset + limit - 1)
      ),
      fetchAllRows<PlatformBooking>((offset, limit) => {
        const currentMonday = mondayOfWeek(today);
        const fromIso = `${addDaysIsoLocal(currentMonday, -49)}T00:00:00+05:30`;
        const toExclusiveIso = `${addDaysIsoLocal(addDaysIsoLocal(currentMonday, 6), 1)}T00:00:00+05:30`;
        return supabase
          .from('bookings')
          .select('starts_at, status, total_amount_paise')
          .gte('starts_at', fromIso)
          .lt('starts_at', toExclusiveIso)
          .order('starts_at', { ascending: true })
          .range(offset, offset + limit - 1);
      }),
      fetchAllRows<PlatformPaymentAccount>((offset, limit) =>
        supabase
          .from('venue_payment_accounts')
          .select('venue_id, kyc_status')
          .range(offset, offset + limit - 1)
      ),
      fetchAllRows<PlatformReviewSetting>((offset, limit) =>
        supabase
          .from('review_settings')
          .select('venue_id, enabled, google_review_url, place_id')
          .range(offset, offset + limit - 1)
      ),
      supabase.from('support_tickets').select('id', { count: 'exact', head: true }).in('status', ['open', 'waiting']),
      supabase.from('reviews').select('id', { count: 'exact', head: true }).eq('is_public', false),
      supabase.from('refunds').select('id', { count: 'exact', head: true }).eq('status', 'initiated'),
      supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(6),
    ]);

  if (venuesResult.error) {
    return (
      <ReportError
        title="Platform data could not be loaded"
        description="The overview reads platform tables with admin RLS. Nothing is estimated. Check the connection and try again."
        action={
          <ButtonLink href="/platform-admin/overview" variant="outline" className="h-11">
            Try again
          </ButtonLink>
        }
      />
    );
  }

  const venues = venuesResult.rows;
  const publicVenueIds = publicResult.error ? [] : publicResult.rows.map((row) => row.id);
  const subscriptions = subscriptionsResult.error ? [] : subscriptionsResult.rows;
  const bookings = bookingsResult.error ? [] : bookingsResult.rows;
  const paymentAccounts = paymentAccountsResult.error ? [] : paymentAccountsResult.rows;
  const reviewSettings = reviewSettingsResult.error ? [] : reviewSettingsResult.rows;

  const ownerCount = ownersResult.count ?? 0;
  const funnel = buildActivationFunnel(venues, publicVenueIds, ownerCount);
  const weekly = buildWeeklyBookingBuckets(bookings, today);
  const mrr = computeMrr(subscriptions);
  const trial = computeTrialConversion(subscriptions, nowIso);
  const health = buildVenueHealth(venues, paymentAccounts, reviewSettings);

  const approvals = venues
    .filter((venue) => venue.status === 'pending_review')
    .sort((a, b) => Date.parse(a.created_at || '') - Date.parse(b.created_at || ''));
  const currentWeek = weekly[weekly.length - 1];
  const supportOpen = supportOpenResult.error ? null : supportOpenResult.count ?? 0;
  const hiddenReviews = hiddenReviewsResult.error ? null : hiddenReviewsResult.count ?? 0;
  const initiatedRefunds = initiatedRefundsResult.error ? null : initiatedRefundsResult.count ?? 0;

  const warnings: string[] = [];
  if (bookingsResult.error) warnings.push('Weekly bookings could not be read from the bookings table.');
  if (subscriptionsResult.error) warnings.push('Subscription rows could not be read, so MRR and trial conversion are unavailable.');
  if (paymentAccountsResult.error || reviewSettingsResult.error) warnings.push('One or more venue-health inputs could not be read, so gap counts may be incomplete.');
  if (publicResult.error) warnings.push('The public_venues view could not be read, so the public-venue count is unavailable.');
  if (supportOpenResult.error || hiddenReviewsResult.error || initiatedRefundsResult.error) warnings.push('One or more queue counts could not be read.');

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Current state</p>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Activation, subscription and venue health at a glance. Every count is defined at the bottom of this page.
          </p>
        </div>
        <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Clock3 className="size-3.5" /> Read at {formatIstTimestamp()}
        </p>
      </div>

      {warnings.map((warning) => (
        <ReportWarning key={warning}>{warning}</ReportWarning>
      ))}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ReportKpi
          label="Owner accounts"
          value={formatCount(ownerCount)}
          hint="owner_accounts rows"
          definition="Every recorded owner/business account. This is the account base, not a count of active venues."
        />
        <ReportKpi
          label="Venues submitted"
          value={formatCount(funnel.find((step) => step.key === 'submitted')?.count ?? 0)}
          hint={`${formatCount(funnel.find((step) => step.key === 'submitted')?.owners ?? 0)} unique owners`}
          definition="Venues with submitted_at recorded or any status other than draft. A current-state snapshot, not a historical cohort."
        />
        <ReportKpi
          label="Approved venues"
          value={formatCount(funnel.find((step) => step.key === 'approved')?.count ?? 0)}
          hint="Status = approved"
          definition="Venues currently approved. Approval makes a venue eligible; it still needs an active entitlement to be public."
        />
        <ReportKpi
          label="Public venues"
          value={publicResult.error ? 'n/a' : formatCount(publicVenueIds.length)}
          hint="Approved + entitled + within court limit"
          definition="Rows in the public_venues view: approved, subscription-entitled and within the active-court entitlement. This is the only public-visibility definition."
          tone="positive"
        />
        <ReportKpi
          label="MRR (active)"
          value={subscriptionsResult.error ? 'n/a' : formatInr(mrr.mrrPaise)}
          hint={`${formatCount(mrr.activeCount)} active subscription${mrr.activeCount === 1 ? '' : 's'}`}
          definition="Sum of monthly_price_paise for subscriptions whose status is active. List-price MRR; manual invoices are not cash-collected revenue."
        />
        <ReportKpi
          label="Bookings this week"
          value={bookingsResult.error ? 'n/a' : formatCount(currentWeek?.bookings ?? 0)}
          hint={currentWeek ? `${currentWeek.label}, Mon-Sun` : 'Current week'}
          definition="Live bookings (confirmed, checked_in, completed) whose start time falls in the current Monday-Sunday IST week, including future slots through Sunday."
        />
        <ReportKpi
          label="Trial conversion"
          value={subscriptionsResult.error ? 'n/a' : formatPercent(trial.conversionPct, 1)}
          hint={`${formatCount(trial.activeFromTrial)} active of ${formatCount(trial.trialsEnded)} ended trials`}
          definition="Snapshot: subscriptions whose recorded trial ended and whose current status is active, divided by all ended recorded trials. No status-history event exists, so later cancellations are indistinguishable from non-conversion."
          tone="warn"
        />
        <ReportKpi
          label="Support queue"
          value={supportOpen === null ? 'n/a' : formatCount(supportOpen)}
          hint="Open + waiting tickets"
          definition="support_tickets with status open or waiting. Resolved and closed tickets are excluded."
        />
      </div>

      <ReportCard
        title="Activation funnel"
        description="Current supply snapshot. Venue-stage shares compare approved / submitted and public / approved; the owner-account stage is not a venue denominator because one owner may operate multiple venues."
      >
        <FunnelTable steps={funnel} />
      </ReportCard>

      <ReportCard
        title="Weekly booking demand"
        description="Live bookings by calendar week (Monday-Sunday, Asia/Kolkata). The current week includes future slots through Sunday. Exact values are listed beneath the chart."
      >
        <WeeklyBookingsChart buckets={weekly} />
      </ReportCard>

      <div className="grid gap-4 xl:grid-cols-2">
        <ReportCard
          title="Subscription revenue"
          description="Active subscriptions only, at their stored monthly list price. Billing is manual during beta; this is not cash collected."
        >
          {subscriptionsResult.error ? (
            <EmptyState title="Subscriptions unavailable" description="The subscriptions table could not be read." />
          ) : mrr.activeCount === 0 ? (
            <EmptyState title="No active subscriptions" description="MRR stays at zero until a subscription row has status active." />
          ) : (
            <TableShell caption="Active subscriptions and list-price MRR by plan">
              <thead className="bg-muted/40 text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Plan</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Active</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">MRR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {mrr.plans.map((plan) => (
                  <tr key={plan.plan}>
                    <th scope="row" className="px-4 py-3 font-semibold text-foreground">{plan.label}</th>
                    <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">{formatCount(plan.count)}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">{formatInr(plan.mrrPaise, 2)}</td>
                  </tr>
                ))}
                <tr className="bg-muted/20 font-bold">
                  <th scope="row" className="px-4 py-3 text-foreground">Total</th>
                  <td className="px-4 py-3 text-right tabular-nums text-foreground">{formatCount(mrr.activeCount)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-foreground">{formatInr(mrr.mrrPaise, 2)}</td>
                </tr>
              </tbody>
            </TableShell>
          )}
        </ReportCard>

        <ReportCard
          title="Trial conversion snapshot"
          description="Only subscriptions with a recorded trial_ends_at are counted. This is a current-status view; the schema has no conversion event history."
        >
          {subscriptionsResult.error ? (
            <EmptyState title="Trials unavailable" description="The subscriptions table could not be read." />
          ) : (
            <TableShell caption="Trial conversion snapshot">
              <tbody className="divide-y divide-border">
                {[
                  ['Recorded trials', trial.trialsRecorded],
                  ['Trials ended', trial.trialsEnded],
                  ['Active after trial', trial.activeFromTrial],
                  ['Past due / grace after trial', trial.atRiskFromTrial],
                  ['Lapsed / cancelled / expired', trial.lapsedFromTrial],
                  ['Still trialing', trial.stillTrialing],
                ].map(([label, value]) => (
                  <tr key={String(label)}>
                    <th scope="row" className="px-4 py-3 font-semibold text-foreground">{label}</th>
                    <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">{formatCount(Number(value))}</td>
                  </tr>
                ))}
                <tr className="bg-muted/20 font-bold">
                  <th scope="row" className="px-4 py-3 text-foreground">Active / ended trials</th>
                  <td className="px-4 py-3 text-right tabular-nums text-foreground">{formatPercent(trial.conversionPct, 1)}</td>
                </tr>
              </tbody>
            </TableShell>
          )}
        </ReportCard>
      </div>

      <ReportCard
        title="Venue health"
        description="Approved venues only. These are activation/readiness gaps, not claims that something is broken. A payment gap means no verified gateway; pay-at-venue remains a valid live path."
      >
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <ReportKpi
            label="Payment gap"
            value={formatCount(health.paymentGaps)}
            hint="No verified gateway account"
            definition="Approved venues with no venue_payment_accounts row whose kyc_status is verified."
          />
          <ReportKpi
            label="Website gap"
            value={formatCount(health.websiteGaps)}
            hint="No published branding version"
            definition="Approved venues without a published branding version."
          />
          <ReportKpi
            label="Review gap"
            value={formatCount(health.reviewGaps)}
            hint="Review requests not enabled"
            definition="Approved venues with review settings missing, disabled, or without a Google review URL or Place ID."
          />
          <ReportKpi
            label="No gaps"
            value={formatCount(health.cleanVenues)}
            hint={`of ${formatCount(health.checkedVenues)} checked`}
            definition="Approved venues with no payment, website or review gap."
            tone="positive"
          />
        </div>

        {health.checkedVenues === 0 ? (
          <EmptyState
            className="mt-4"
            title="No approved venues yet"
            description="Health checks run on approved venues only. Approve a venue and this table will show its activation gaps."
          />
        ) : health.rows.length === 0 ? (
          <EmptyState
            className="mt-4"
            title="No approved-venue health gaps"
            description="No approved venue is missing a verified gateway, published branding or review link. This is a readiness check, not a guarantee of trading activity."
          />
        ) : (
          <div className="mt-4">
            <TableShell caption="Approved venues with one or more activation/readiness gaps">
              <thead className="bg-muted/40 text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Venue</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Gaps</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {health.rows.slice(0, 15).map((venue) => (
                  <tr key={venue.id}>
                    <th scope="row" className="px-4 py-3 font-semibold text-foreground">
                      <span>{venue.name}</span>
                      <span className="mt-0.5 block font-mono text-[10px] font-normal text-muted-foreground">/t/{venue.slug}</span>
                    </th>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {venue.issues.map((issue) => (
                          <Badge key={issue} variant={issue === 'payment' ? 'warn' : 'secondary'} className="normal-case tracking-normal">
                            {VENUE_ISSUE_LABELS[issue]}
                          </Badge>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableShell>
            {health.rows.length > 15 && (
              <p className="mt-2 text-[10px] text-muted-foreground">
                Showing 15 of {formatCount(health.rows.length)} flagged approved venues. Use the venues list for the rest.
              </p>
            )}
          </div>
        )}
      </ReportCard>

      <section aria-labelledby="queues-heading">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-border pb-3">
          <div>
            <h2 id="queues-heading" className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Support and review queues</h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Work waiting for a platform operator. Counts come from the queue tables; nothing is sampled.
            </p>
          </div>
          <ShieldAlert className="size-4 text-muted-foreground" aria-hidden />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <QueueCard
            href="/platform-admin/approvals"
            label="Venue approvals"
            value={formatCount(approvals.length)}
            description="pending_review venues"
          />
          <QueueCard
            href="/platform-admin/support"
            label="Support"
            value={supportOpen === null ? 'n/a' : formatCount(supportOpen)}
            description="open + waiting tickets"
          />
          <QueueCard
            href="/platform-admin/reviews"
            label="Hidden reviews"
            value={hiddenReviews === null ? 'n/a' : formatCount(hiddenReviews)}
            description="is_public = false"
          />
          <QueueCard
            href="/platform-admin/refunds"
            label="Refunds in progress"
            value={initiatedRefunds === null ? 'n/a' : formatCount(initiatedRefunds)}
            description="status = initiated"
          />
        </div>

        <div className="mt-6 border-t border-border pt-5">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Observability readiness</h3>
            <p className="text-[10px] text-muted-foreground">Placeholders only. No metric is estimated.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <SignalCard
              label="Error monitoring"
              status="Not connected"
              description="No error feed is read by this console. Use the host and Sentry dashboards directly."
            />
            <SignalCard
              label="Queue workers"
              status="Not exposed"
              description="No worker heartbeat or queue lag table is published to this page."
            />
            <SignalCard
              label="Incident feed"
              status="No source"
              description="No incident service is configured. Queue counts above come from queue tables only."
            />
          </div>
        </div>
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Approval queue</h2>
          <ButtonLink href="/platform-admin/approvals" variant="outline" className="h-11">
            Open queue <ArrowRight />
          </ButtonLink>
        </div>
        <div className="space-y-2">
          {approvals.slice(0, 5).map((venue) => <AdminVenueRowLite key={venue.id} venue={venue} />)}
          {approvals.length === 0 && (
            <p className="rounded-lg border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
              Nothing waiting for review.
            </p>
          )}
        </div>
      </section>

      <section>
        <h2 className="mb-4 border-b border-border pb-3 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Recent admin activity</h2>
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <ul className="divide-y divide-border">
            {((auditsResult.data as any[]) || []).map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-center gap-2 px-5 py-3 text-xs">
                <span className="font-mono text-[11px] text-muted-foreground/70">{formatIstDateTime(entry.created_at)}</span>
                <Badge variant="secondary" className="normal-case tracking-normal">{String(entry.action).replace(/_/g, ' ')}</Badge>
                <span className="font-mono text-muted-foreground">{entry.entity} {String(entry.entity_id || '').slice(0, 8)}</span>
              </li>
            ))}
            {auditsResult.data?.length === 0 && <li className="px-5 py-10 text-center text-sm text-muted-foreground">No admin actions yet.</li>}
          </ul>
        </div>
      </section>

      <Definitions
        items={[
          { term: 'Owner accounts', definition: 'Rows in owner_accounts, the business-identity table. Not the same as active subscriptions or public venues.' },
          { term: 'Venues submitted', definition: 'Venues with submitted_at recorded, or a status other than draft. This counts current state, not the date a venue first submitted.' },
          { term: 'Approved venues', definition: 'Venues whose current status is approved. Approval is necessary but not sufficient for public visibility.' },
          { term: 'Public venues', definition: 'Rows in public_venues: approved, subscription-entitled and within the active-court limit. This is the canonical public test.' },
          { term: 'Weekly bookings', definition: 'Live bookings (confirmed, checked_in, completed) by start-date week, Monday to Sunday, in Asia/Kolkata. The current week includes future slots.' },
          { term: 'MRR', definition: 'Sum of stored monthly_price_paise for status = active subscriptions. List price, not cash collected; manual billing is a known limitation.' },
          { term: 'Trial conversion', definition: 'Snapshot only: active subscriptions with an ended trial / all subscriptions with an ended trial. No conversion event history exists.' },
          { term: 'Payment gap', definition: 'Approved venue with no venue_payment_accounts row whose kyc_status is verified. Pay-at-venue remains available.' },
          { term: 'Website gap', definition: 'Approved venue without published_branding_version_id. The shared template can still render, but the owner has not published branding.' },
          { term: 'Review gap', definition: 'Approved venue with review_settings missing, disabled, or no Google review URL/Place ID.' },
          { term: 'Support queue', definition: 'support_tickets with status open or waiting. Resolved and closed are excluded.' },
          { term: 'Hidden reviews', definition: 'reviews with is_public = false. This is a moderation backlog, not a claim that the reviews are abusive.' },
          { term: 'Observability readiness', definition: 'Placeholders show where an external error, queue or incident feed would appear. No value is fabricated when a source is absent.' },
        ]}
        title="Definitions and data notes"
      />

      <div className="rounded-lg border border-border bg-card p-5 text-sm leading-relaxed text-muted-foreground sm:p-6">
        <p className="font-display text-base font-semibold text-foreground">Known limits</p>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          <li>All numbers are current snapshots. The schema does not keep historical funnel events, so this is not a cohort conversion analysis.</li>
          <li>MRR is list price for active subscriptions. Billing is manual during beta; no payment gateway collection is claimed.</li>
          <li>Online checkout stays disabled until provider credentials and per-venue merchant state exist. Pay-at-venue is the honest live path.</li>
          <li>Queue and health counts are read with platform-admin RLS. No write actions are available from this page.</li>
          <li>PostgREST responses are paged to 1,000 rows internally so large tables are not silently truncated.</li>
        </ul>
      </div>
    </div>
  );
}

function SignalCard({ label, status, description }: { label: string; status: string; description: string }) {
  return (
    <div className="flex min-h-32 flex-col justify-between rounded-lg border border-dashed border-border bg-card/60 p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase leading-4 tracking-[0.14em] text-muted-foreground">{label}</p>
        <Badge variant="outline" className="normal-case tracking-normal">{status}</Badge>
      </div>
      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">{description}</p>
    </div>
  );
}

function QueueCard({
  href,
  label,
  value,
  description,
}: {
  href: string;
  label: string;
  value: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      className={`group flex min-h-32 flex-col justify-between rounded-lg border border-border bg-card p-5 transition-colors hover:border-primary/40 ${FOCUS_RING}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase leading-4 tracking-[0.14em] text-muted-foreground">{label}</p>
        <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
      </div>
      <div>
        <p className="mt-4 font-display text-3xl font-semibold leading-none tracking-tight tabular-nums text-foreground">{value}</p>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{description}</p>
      </div>
    </Link>
  );
}

/* Small local date wrappers keep this page independent of the report helpers' internals. */
function addDaysIsoLocal(date: string, delta: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}

function mondayOfWeek(date: string): string {
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  return addDaysIsoLocal(date, -((weekday + 6) % 7));
}

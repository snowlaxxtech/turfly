import Link from 'next/link';
import { Activity, AlertTriangle, CheckCircle2, Clock3, Database, HeartPulse, Inbox, ListChecks, Radio, Settings2, ShieldCheck } from 'lucide-react';
import { requirePlatformAdmin } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { ButtonLink } from '@/components/ui/Button';
import { ReportCard, ReportKpi, ReportWarning } from '@/components/reports/report-ui';
import { formatCount, formatIstDateTime, formatIstTimestamp } from '@/components/reports/report-format';

export const metadata = { title: 'Operations' };
export const dynamic = 'force-dynamic';

type CountResult = { count: number | null; error: boolean };

async function countRows(
  query: PromiseLike<{ count: number | null; error: unknown }>
): Promise<CountResult> {
  try {
    const result = await query;
    return { count: result.error ? null : result.count ?? 0, error: Boolean(result.error) };
  } catch {
    return { count: null, error: true };
  }
}

function configured(value: string | undefined): boolean {
  return Boolean(value && value.trim());
}

function Signal({
  label,
  status,
  detail,
  icon: Icon,
}: {
  label: string;
  status: 'ready' | 'attention' | 'off';
  detail: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  const tone =
    status === 'ready'
      ? 'border-primary/25 bg-primary/[0.04] text-primary'
      : status === 'attention'
        ? 'border-amber-600/30 bg-amber-500/[0.06] text-amber-800 dark:text-amber-300'
        : 'border-border bg-background text-muted-foreground';

  return (
    <div className={`rounded-lg border p-4 ${tone}`}>
      <div className="flex items-center justify-between gap-2">
        <Icon className="size-4" aria-hidden />
        <span className="text-[9px] font-bold uppercase tracking-[0.14em]">
          {status === 'ready' ? 'Ready' : status === 'attention' ? 'Attention' : 'Not configured'}
        </span>
      </div>
      <p className="mt-3 text-sm font-semibold text-foreground">{label}</p>
      <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{detail}</p>
    </div>
  );
}

export default async function AdminOperationsPage() {
  await requirePlatformAdmin('/platform-admin/operations');
  const supabase = await supabaseServerReadClient();

  const [pendingVenues, failedWebhooks, queuedDeliveries, failedDeliveries, openTickets, audits, jobHealth] =
    await Promise.all([
      countRows(
        supabase
          .from('venues')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'pending_review')
      ),
      countRows(
        supabase
          .from('webhook_events')
          .select('id', { count: 'exact', head: true })
          .eq('processed', false)
      ),
      countRows(
        supabase
          .from('notification_deliveries')
          .select('id', { count: 'exact', head: true })
          .in('status', ['queued', 'processing'])
      ),
      countRows(
        supabase
          .from('notification_deliveries')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'failed')
      ),
      countRows(
        supabase
          .from('support_tickets')
          .select('id', { count: 'exact', head: true })
          .in('status', ['open', 'waiting'])
      ),
      supabase
        .from('audit_logs')
        .select('id, action, entity, created_at')
        .order('created_at', { ascending: false })
        .limit(8),
      supabase.rpc('job_queue_health').then(
        (result) => result,
        () => ({ data: null, error: true })
      ),
    ]);

  const warnings: string[] = [];
  if (failedWebhooks.error) warnings.push('Webhook health could not be read.');
  if (queuedDeliveries.error || failedDeliveries.error) warnings.push('Notification delivery health could not be read.');
  if (openTickets.error) warnings.push('Support queue could not be read.');
  if (pendingVenues.error) warnings.push('Approval queue could not be read.');

  const queues = Array.isArray(jobHealth.data) ? jobHealth.data : [];
  const queueDepth = queues.reduce((total: number, row: any) => total + Number(row?.queue_depth || 0), 0);
  const deadLetters = queues.reduce((total: number, row: any) => total + Number(row?.dead_letters || 0), 0);
  const oldestJobMinutes = queues.reduce(
    (oldest: number, row: any) => Math.max(oldest, Number(row?.oldest_job_minutes || 0)),
    0
  );
  const topIssues = [
    { label: 'Pending venue approvals', value: pendingVenues.count, href: '/platform-admin/approvals' },
    { label: 'Unprocessed webhook events', value: failedWebhooks.count, href: '/platform-admin/payments' },
    { label: 'Notification deliveries waiting', value: queuedDeliveries.count, href: '/owner/notifications' },
    { label: 'Failed notification deliveries', value: failedDeliveries.count, href: '/owner/notifications' },
    { label: 'Open support tickets', value: openTickets.count, href: '/platform-admin/support' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Live operations</p>
          <h1 className="mt-2 font-display text-2xl font-semibold tracking-[-0.03em] text-foreground">Know what needs attention.</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Infrastructure readiness, queue depth and the events that need an operator. Values are read from the configured services; missing credentials are shown as not configured, never as healthy.
          </p>
        </div>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Clock3 className="size-3.5" aria-hidden /> Read at {formatIstTimestamp()}
        </p>
      </div>

      {warnings.length > 0 && (
        <div className="space-y-2">
          {warnings.map((warning) => <ReportWarning key={warning}>{warning}</ReportWarning>)}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <ReportKpi
          label="Pending approvals"
          value={pendingVenues.count === null ? 'n/a' : formatCount(pendingVenues.count)}
          hint="Venues waiting for review"
          definition="Venues with status pending_review. Approval is a platform decision and does not enable online payments by itself."
          tone="warn"
        />
        <ReportKpi
          label="Queue depth"
          value={queues.length ? formatCount(queueDepth) : 'Not exposed'}
          hint={queues.length ? 'pgmq jobs waiting' : 'Run the pgmq migration and worker'}
          definition="Waiting jobs across pgmq queues. A missing queue backend is shown as not exposed, never as zero."
        />
        <ReportKpi
          label="Dead letters"
          value={queues.length ? formatCount(deadLetters) : 'Not exposed'}
          hint={queues.length ? 'Jobs requiring replay or a fix' : 'No queue backend'}
          definition="Jobs that exhausted retries. Replay only after fixing the handler or provider failure."
          tone={deadLetters > 0 ? 'warn' : 'default'}
        />
      </div>

      <section aria-labelledby="service-readiness">
        <div className="mb-4 flex items-end justify-between gap-3 border-b border-border pb-3">
          <div>
            <h2 id="service-readiness" className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Service readiness</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">Configuration is shown without values. A missing provider stays disabled.</p>
          </div>
          <HeartPulse className="size-4 text-muted-foreground" aria-hidden />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <Signal label="Supabase" status={configured(process.env.NEXT_PUBLIC_SUPABASE_URL) ? 'ready' : 'off'} detail="Database, Auth and Storage" icon={Database} />
          <Signal label="Sentry" status={configured(process.env.SENTRY_DSN) ? 'ready' : 'off'} detail="Exception and performance capture" icon={ShieldCheck} />
          <Signal label="OpenTelemetry" status={configured(process.env.OTEL_EXPORTER_OTLP_ENDPOINT) ? 'ready' : 'off'} detail="Managed OTLP trace export" icon={Radio} />
          <Signal label="Upstash Redis" status={configured(process.env.UPSTASH_REDIS_REST_URL) ? 'ready' : 'off'} detail="Distributed limits and cache" icon={Activity} />
          <Signal label="pgmq workers" status={queues.length > 0 ? 'ready' : 'off'} detail="Durable background job processing" icon={ListChecks} />
          <Signal label="Worker authentication" status={configured(process.env.WORKER_SECRET) || configured(process.env.CRON_SECRET) ? 'ready' : 'off'} detail="Worker and cron endpoint guard" icon={Settings2} />
        </div>
      </section>

      <ReportCard title="Needs attention" description="These are the places to look first when an owner or player reports a problem.">
        <div className="space-y-2">
          {topIssues.map((issue) => (
            <Link
              key={issue.label}
              href={issue.href}
              className="flex min-h-12 items-center justify-between gap-3 rounded-lg border border-border bg-background px-4 py-3 transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                {issue.value && issue.value > 0 ? <AlertTriangle className="size-4 text-amber-700 dark:text-amber-400" aria-hidden /> : <CheckCircle2 className="size-4 text-primary" aria-hidden />}
                {issue.label}
              </span>
              <span className="text-sm font-semibold tabular-nums text-foreground">
                {issue.value === null ? 'n/a' : formatCount(issue.value)}
              </span>
            </Link>
          ))}
        </div>
      </ReportCard>

      <div className="grid gap-4 xl:grid-cols-2">
        <ReportCard title="Queue detail" description="pgmq is the durable job source. The database remains the source of truth for job state.">
          {queues.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-5 text-sm leading-6 text-muted-foreground">
              Queue health is not exposed yet. Apply migration <code className="rounded bg-muted px-1.5 py-0.5 text-xs">20260316000000_pgmq_jobs.sql</code> and set <code className="rounded bg-muted px-1.5 py-0.5 text-xs">WORKER_SECRET</code> before scheduling the worker.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  <tr><th className="py-2 pr-3">Queue</th><th className="py-2 pr-3">Depth</th><th className="py-2 pr-3">Oldest</th><th className="py-2">Dead</th></tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {queues.map((row: any) => (
                    <tr key={String(row.queue_name)}>
                      <td className="py-2 pr-3 font-mono text-[11px] text-foreground">{String(row.queue_name)}</td>
                      <td className="py-2 pr-3 tabular-nums">{formatCount(Number(row.queue_depth || 0))}</td>
                      <td className="py-2 pr-3 tabular-nums">{Number(row.oldest_job_minutes || 0)}m</td>
                      <td className="py-2 tabular-nums">{formatCount(Number(row.dead_letters || 0))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-[10px] text-muted-foreground">Oldest job: {oldestJobMinutes} minutes. Follow docs/runbooks/QUEUE_BACKLOG.md in the repository.</p>
            </div>
          )}
        </ReportCard>

        <ReportCard title="Recent platform activity" description="The latest audited actions. This is the trail to use when investigating who changed what.">
          {audits.error ? (
            <p className="text-sm text-muted-foreground">Audit log unavailable. Check the database connection and permissions.</p>
          ) : (audits.data || []).length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-5 text-sm text-muted-foreground">
              <Inbox className="size-4" aria-hidden /> No audit events recorded yet.
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {(audits.data || []).map((row: any) => (
                <li key={row.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-foreground">{String(row.action).replace(/_/g, ' ')}</span>
                    <span className="mt-0.5 block truncate text-muted-foreground">{String(row.entity || 'platform')}</span>
                  </span>
                  <time className="shrink-0 text-[10px] text-muted-foreground">{formatIstDateTime(row.created_at)}</time>
                </li>
              ))}
            </ul>
          )}
        </ReportCard>
      </div>

      <div className="flex flex-wrap gap-3 border-t border-border pt-5">
        <ButtonLink href="/platform-admin/approvals">Review approvals</ButtonLink>
        <ButtonLink href="/platform-admin/subscriptions" variant="outline">Manage subscriptions</ButtonLink>
        <ButtonLink href="/platform-admin/security" variant="outline">Security and MFA</ButtonLink>
        <ButtonLink href="/platform-admin/audit-logs" variant="outline">Audit logs</ButtonLink>
      </div>
    </div>
  );
}

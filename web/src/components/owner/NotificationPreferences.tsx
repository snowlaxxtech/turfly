'use client';

import * as React from 'react';
import { useActionState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Check,
  Clock3,
  Info,
  Mail,
  RotateCcw,
  Save,
  ShieldCheck,
} from 'lucide-react';
import {
  resetVenueNotificationPreferences,
  saveNotificationPreferences,
} from '@/app/owner/notification-actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { NotificationEventIcon } from '@/components/owner/NotificationBits';
import {
  DIGEST_MODES,
  DIGEST_MODE_LABELS,
  NOTIFICATION_EVENT_TYPES,
  notificationEventMeta,
  parseQuietHours,
  type DigestMode,
  type NotificationEventType,
  type NotificationPreferenceRow,
  type NotificationPreferencesActionState,
} from '@/lib/notifications/types';
import { cn } from '@/lib/utils';

const EMAIL_STATUS_ID = 'notification-email-provider-status';

interface VenueOption {
  id: string;
  name: string;
}

interface ChannelDraft {
  event_type: NotificationEventType;
  in_app: boolean;
  email: boolean;
}

function buildDraft(
  scopeId: string | null,
  globalRows: NotificationPreferenceRow[],
  scopedRows: NotificationPreferenceRow[]
): ChannelDraft[] {
  const globalByType = new Map(globalRows.map((row) => [row.event_type, row]));
  const scopedByType = new Map((scopeId ? scopedRows : globalRows).map((row) => [row.event_type, row]));
  return NOTIFICATION_EVENT_TYPES.map((eventType) => {
    const scoped = scopedByType.get(eventType);
    const fallback = globalByType.get(eventType);
    return {
      event_type: eventType,
      in_app: scoped?.in_app ?? fallback?.in_app ?? true,
      email: scoped?.email ?? fallback?.email ?? false,
    };
  });
}

function seedTiming(
  scopeId: string | null,
  globalRows: NotificationPreferenceRow[],
  scopedRows: NotificationPreferenceRow[]
) {
  const rows = scopeId ? scopedRows : globalRows;
  const first = rows[0];
  const fallback = globalRows[0];
  const digest = (first?.digest_mode ?? fallback?.digest_mode ?? 'instant') as DigestMode;
  const quiet = parseQuietHours(first?.quiet_hours ?? fallback?.quiet_hours ?? null);
  return {
    digest: DIGEST_MODES.includes(digest) ? digest : ('instant' as DigestMode),
    quiet,
  };
}

function ChannelToggle({
  checked,
  onChange,
  label,
  describedBy,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  describedBy?: string;
}) {
  return (
    <label className="relative inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center">
      <input
        type="checkbox"
        className="peer sr-only"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        aria-label={label}
        aria-describedby={describedBy}
      />
      <span
        aria-hidden
        className={cn(
          'grid size-9 place-items-center rounded-xl border transition-colors',
          'peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background',
          checked
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-border bg-background text-muted-foreground'
        )}
      >
        {checked ? <Check className="size-4" /> : <span className="size-1.5 rounded-full bg-current" />}
      </span>
    </label>
  );
}

export function NotificationPreferences({
  venues,
  globalRows,
  venueRows,
  emailConfigured,
}: {
  venues: VenueOption[];
  globalRows: NotificationPreferenceRow[];
  venueRows: Record<string, NotificationPreferenceRow[]>;
  emailConfigured: boolean;
}) {
  const [scope, setScope] = React.useState('global');
  const scopeId = scope === 'global' ? null : scope;
  const scopeName =
    scope === 'global' ? 'All venues' : venues.find((venue) => venue.id === scope)?.name ?? 'Venue';
  const scopedRows = scopeId ? venueRows[scopeId] ?? [] : globalRows;
  const hasVenueOverride = Boolean(scopeId && scopedRows.length > 0);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold tracking-tight text-foreground">
              Notification preferences
            </h2>
            <p className="mt-0.5 max-w-2xl text-[11px] leading-relaxed text-muted-foreground">
              Choose what reaches your owner inbox. All-venues is the default; a venue override
              changes only your notifications for that venue.
            </p>
          </div>
          <div className="w-full sm:w-64">
            <Label>Preference scope</Label>
            <Select value={scope} onValueChange={setScope}>
              <SelectTrigger aria-label="Preference scope" className="mt-1.5">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="global">All venues (default)</SelectItem>
                {venues.map((venue) => (
                  <SelectItem key={venue.id} value={venue.id}>
                    {venue.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-background/60 px-3 py-2.5">
          <Badge variant={scopeId ? (hasVenueOverride ? 'default' : 'secondary') : 'outline'}>
            {scopeId
              ? hasVenueOverride
                ? 'Venue override saved'
                : 'Using all-venues defaults'
              : 'Default for every venue'}
          </Badge>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            {scopeId
              ? `Saving below creates or updates your own override for ${scopeName}.`
              : 'A venue-specific row takes precedence over this default.'}
          </p>
        </div>
      </section>

      <div
        id={EMAIL_STATUS_ID}
        className={cn(
          'flex items-start gap-3 rounded-2xl border p-4 text-[11px] leading-relaxed',
          emailConfigured
            ? 'border-border bg-muted/40 text-muted-foreground'
            : 'border-amber-500/25 bg-amber-500/[0.07] text-amber-800 dark:text-amber-300'
        )}
      >
        {emailConfigured ? (
          <Mail className="mt-0.5 size-4 shrink-0" aria-hidden />
        ) : (
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        )}
        <div>
          <p className="font-black uppercase tracking-[0.12em]">
            {emailConfigured ? 'Email delivery is configured' : 'Email delivery is not configured'}
          </p>
          <p className="mt-0.5">
            {emailConfigured
              ? 'Email preferences are stored, but actual delivery also depends on the notification worker. In-app updates arrive in this inbox and the bell.'
              : 'Email choices are saved as preferences only. No email will be sent until BookTurfly configures an email provider. In-app notifications are unaffected.'}
          </p>
        </div>
      </div>

      <PreferenceForm
        key={scope}
        scopeId={scopeId}
        scopeName={scopeName}
        hasVenueOverride={hasVenueOverride}
        globalRows={globalRows}
        scopedRows={scopedRows}
        emailConfigured={emailConfigured}
      />
    </div>
  );
}

function PreferenceForm({
  scopeId,
  scopeName,
  hasVenueOverride,
  globalRows,
  scopedRows,
  emailConfigured,
}: {
  scopeId: string | null;
  scopeName: string;
  hasVenueOverride: boolean;
  globalRows: NotificationPreferenceRow[];
  scopedRows: NotificationPreferenceRow[];
  emailConfigured: boolean;
}) {
  const router = useRouter();
  const [rows, setRows] = React.useState<ChannelDraft[]>(() =>
    buildDraft(scopeId, globalRows, scopedRows)
  );
  const timing = React.useMemo(
    () => seedTiming(scopeId, globalRows, scopedRows),
    [scopeId, globalRows, scopedRows]
  );
  const [digest, setDigest] = React.useState<DigestMode>(timing.digest);
  const [quietEnabled, setQuietEnabled] = React.useState(Boolean(timing.quiet));
  const [quietStart, setQuietStart] = React.useState(timing.quiet?.start ?? '22:00');
  const [quietEnd, setQuietEnd] = React.useState(timing.quiet?.end ?? '08:00');
  const [clientError, setClientError] = React.useState<string | null>(null);
  const [state, formAction, pending] = useActionState<NotificationPreferencesActionState, FormData>(
    saveNotificationPreferences,
    {}
  );
  const [resetState, resetAction, resetPending] = useActionState<
    NotificationPreferencesActionState,
    FormData
  >(resetVenueNotificationPreferences, {});
  const errorRef = React.useRef<HTMLParagraphElement>(null);
  const handledReset = React.useRef<NotificationPreferencesActionState | null>(null);

  React.useEffect(() => {
    if (state.ok) router.refresh();
  }, [state, router]);

  React.useEffect(() => {
    if (!resetState.ok || handledReset.current === resetState) return;
    handledReset.current = resetState;
    const fallback = buildDraft(null, globalRows, globalRows);
    const nextTiming = seedTiming(null, globalRows, globalRows);
    setRows(fallback);
    setDigest(nextTiming.digest);
    setQuietEnabled(Boolean(nextTiming.quiet));
    setQuietStart(nextTiming.quiet?.start ?? '22:00');
    setQuietEnd(nextTiming.quiet?.end ?? '08:00');
    router.refresh();
  }, [resetState, globalRows, router]);

  React.useEffect(() => {
    if (clientError || state.error || resetState.error) errorRef.current?.focus();
  }, [clientError, state.error, resetState.error]);

  const setChannel = (eventType: NotificationEventType, channel: 'in_app' | 'email', value: boolean) => {
    setRows((prev) =>
      prev.map((row) => (row.event_type === eventType ? { ...row, [channel]: value } : row))
    );
  };

  const payload = JSON.stringify({
    scope: scopeId,
    rows: rows.map((row) => ({
      event_type: row.event_type,
      in_app: row.in_app,
      email: row.email,
    })),
    digest_mode: digest,
    quiet_hours: quietEnabled ? { start: quietStart, end: quietEnd } : null,
  });

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    if (quietEnabled) {
      if (!quietStart || !quietEnd) {
        event.preventDefault();
        setClientError('Choose both a quiet-hours start and end time.');
        return;
      }
      if (quietStart === quietEnd) {
        event.preventDefault();
        setClientError('Quiet hours must start and end at different times.');
        return;
      }
    }
    setClientError(null);
  };

  const statusMessage = clientError || state.error || state.message || resetState.error || resetState.message;

  return (
    <div className="space-y-4">
      <form
        id="owner-notification-preferences-form"
        action={formAction}
        onSubmit={onSubmit}
        className="space-y-4"
      >
        <input type="hidden" name="payload" value={payload} />

        <section
          aria-labelledby="notification-matrix-heading"
          className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-5">
            <div>
              <h3 id="notification-matrix-heading" className="font-display text-base font-bold text-foreground">
                Events for {scopeName}
              </h3>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                In-app is the owner inbox and bell. Email is stored as a preference only.
              </p>
            </div>
            {!emailConfigured && <Badge variant="warn">Email provider off</Badge>}
          </div>

          <div className="hidden border-b border-border px-4 py-2.5 sm:grid sm:grid-cols-[minmax(0,1fr)_5rem_5rem] sm:gap-3 sm:px-5">
            <span className="text-[11px] font-black uppercase tracking-[0.12em] text-muted-foreground">
              Event
            </span>
            <span className="text-center text-[11px] font-black uppercase tracking-[0.12em] text-muted-foreground">
              In-app
            </span>
            <span className="text-center text-[11px] font-black uppercase tracking-[0.12em] text-muted-foreground">
              Email
            </span>
          </div>

          <ul className="divide-y divide-border">
            {rows.map((row) => {
              const meta = notificationEventMeta(row.event_type);
              return (
                <li
                  key={row.event_type}
                  className="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_5rem_5rem] sm:items-center sm:gap-3 sm:px-5"
                >
                  <div className="flex items-start gap-3">
                    <NotificationEventIcon eventType={row.event_type} />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-foreground">{meta.label}</p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                        {meta.description}
                      </p>
                    </div>
                  </div>
                  <div className="flex min-h-11 items-center justify-between gap-2 sm:justify-center">
                    <span className="text-[11px] font-black uppercase tracking-[0.12em] text-muted-foreground sm:hidden">
                      In-app
                    </span>
                    <ChannelToggle
                      checked={row.in_app}
                      onChange={(value) => setChannel(row.event_type, 'in_app', value)}
                      label={`${meta.label}: in-app notifications`}
                    />
                  </div>
                  <div className="flex min-h-11 items-center justify-between gap-2 sm:justify-center">
                    <span className="text-[11px] font-black uppercase tracking-[0.12em] text-muted-foreground sm:hidden">
                      Email
                    </span>
                    <ChannelToggle
                      checked={row.email}
                      onChange={(value) => setChannel(row.event_type, 'email', value)}
                      label={`${meta.label}: email notifications`}
                      describedBy={emailConfigured ? undefined : EMAIL_STATUS_ID}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section
          aria-labelledby="notification-timing-heading"
          className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5"
        >
          <div className="flex items-start gap-2">
            <Clock3 className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <div>
              <h3 id="notification-timing-heading" className="font-display text-base font-bold text-foreground">
                Delivery timing
              </h3>
              <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                Digest and quiet hours affect non-in-app delivery. In-app notifications arrive
                immediately.
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <Label>Digest mode</Label>
              <Select value={digest} onValueChange={(value) => setDigest(value as DigestMode)}>
                <SelectTrigger aria-label="Digest mode" className="mt-1.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DIGEST_MODES.map((mode) => (
                    <SelectItem key={mode} value={mode}>
                      {DIGEST_MODE_LABELS[mode]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                Saved for email delivery. In-app notifications are never digested.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-background/50 p-3">
              <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold text-foreground">
                <input
                  type="checkbox"
                  checked={quietEnabled}
                  onChange={(event) => {
                    setQuietEnabled(event.target.checked);
                    setClientError(null);
                  }}
                  className="size-4 rounded border-border accent-[hsl(var(--primary))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                />
                Quiet hours
              </label>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Applies to email and other non-in-app delivery. In-app keeps working.
              </p>

              {quietEnabled && (
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-black uppercase tracking-[0.12em] text-muted-foreground">
                      Start
                    </span>
                    <Input
                      type="time"
                      value={quietStart}
                      onChange={(event) => setQuietStart(event.target.value)}
                      aria-label="Quiet hours start"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-black uppercase tracking-[0.12em] text-muted-foreground">
                      End
                    </span>
                    <Input
                      type="time"
                      value={quietEnd}
                      onChange={(event) => setQuietEnd(event.target.value)}
                      aria-label="Quiet hours end"
                    />
                  </label>
                </div>
              )}
            </div>
          </div>
        </section>

        <div
          aria-live="polite"
          aria-atomic="true"
          className="min-h-5 text-[11px]"
        >
          {statusMessage && (
            <p
              ref={errorRef}
              tabIndex={-1}
              role={clientError || state.error || resetState.error ? 'alert' : 'status'}
              className={cn(
                'rounded-lg px-3 py-2 font-semibold outline-none',
                clientError || state.error || resetState.error
                  ? 'bg-destructive/10 text-destructive'
                  : 'bg-primary/10 text-primary'
              )}
            >
              {statusMessage}
            </p>
          )}
        </div>
      </form>

      <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="submit"
            form="owner-notification-preferences-form"
            className="h-11"
            loading={pending}
          >
            <Save aria-hidden />
            Save preferences
          </Button>

          {scopeId && (
            <form action={resetAction}>
              <input type="hidden" name="venue_id" value={scopeId} />
              <Button
                type="submit"
                variant="outline"
                className="h-11"
                loading={resetPending}
                disabled={!hasVenueOverride}
                aria-describedby={!hasVenueOverride ? 'notification-reset-hint' : undefined}
              >
                <RotateCcw aria-hidden />
                Use all-venues defaults
              </Button>
              {!hasVenueOverride && (
                <span
                  id="notification-reset-hint"
                  className="block max-w-[11rem] text-[11px] leading-snug text-muted-foreground"
                >
                  No venue override is saved for {scopeName} yet.
                </span>
              )}
            </form>
          )}
        </div>

        <p className="max-w-md text-[11px] leading-relaxed text-muted-foreground">
          <ShieldCheck className="mr-1 inline size-3.5 align-[-2px]" aria-hidden />
          Preferences are stored per user. They never change what other staff members receive.
        </p>
      </div>
    </div>
  );
}

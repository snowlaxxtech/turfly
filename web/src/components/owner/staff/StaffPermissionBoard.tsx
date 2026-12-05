'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Lock, ShieldCheck, Trash2, Users } from 'lucide-react';
import {
  removeStaffMemberAction,
  setStaffPermissionAction,
} from '@/app/owner/staff-permission-actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/Button';
import {
  PERMISSION_KEYS,
  PERMISSIONS_BY_GROUP,
  permissionDefinition,
  permissionSourceLabel,
  permissionToggleBlockReason,
  removeMemberBlockReason,
  roleLabel,
  roleRank,
  type PermissionKey,
  type PermissionMap,
  type PermissionState,
  type VenueRole,
} from '@/components/owner/staff/permission-model';
import { cn } from '@/lib/utils';

export interface StaffBoardMember {
  id: string;
  name: string;
  role: VenueRole;
  joinedAt: string | null;
  hasMembership: boolean;
  isPrimaryOwner: boolean;
  permissions: PermissionMap;
  explicitCount: number;
  lastActivityAt: string | null;
  lastActivityLabel: string | null;
  permissionChangedAt: string | null;
  permissionChangedBy: string | null;
}

export interface StaffPermissionBoardProps {
  venueId: string;
  viewerRole: VenueRole;
  viewerUserId: string;
  rpcAvailable: boolean;
  activityAvailable: boolean;
  ownerMembershipCount: number;
  members: StaffBoardMember[];
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatWhen(value: string | null): string {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function roleBadgeVariant(role: VenueRole) {
  if (role === 'owner') return 'default' as const;
  if (role === 'manager') return 'lime' as const;
  if (role === 'bookings_only') return 'outline' as const;
  return 'secondary' as const;
}

function PermissionSwitch({
  id,
  label,
  description,
  checked,
  source,
  pending,
  disabledReason,
  onChange,
}: {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  source: PermissionState;
  pending: boolean;
  disabledReason: string | null;
  onChange: (next: boolean) => void;
}) {
  const sourceText = permissionSourceLabel(source.source);
  const descriptionId = `${id}-description`;
  const sourceId = `${id}-source`;

  return (
    <div className="flex flex-col items-start gap-1">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          role="switch"
          id={id}
          aria-checked={checked}
          aria-label={label}
          aria-describedby={`${descriptionId} ${sourceId}`}
          aria-busy={pending}
          disabled={Boolean(disabledReason) || pending}
          onClick={() => onChange(!checked)}
          title={disabledReason || description}
          className={cn(
            'inline-flex h-11 w-12 shrink-0 items-center justify-center rounded-xl',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
            'disabled:cursor-not-allowed disabled:opacity-60'
          )}
        >
          <span
            aria-hidden
            className={cn(
              'relative block h-6 w-11 rounded-full border p-0.5 transition-colors motion-reduce:transition-none',
              checked ? 'border-primary bg-primary' : 'border-border bg-muted'
            )}
          >
            <span
              className={cn(
                'absolute top-0.5 size-5 rounded-full bg-background shadow-sm transition-transform motion-reduce:transition-none',
                checked ? 'left-[22px]' : 'left-0.5'
              )}
            />
          </span>
        </button>
        {pending ? (
          <Loader2 className="size-3.5 animate-spin text-primary" aria-hidden />
        ) : disabledReason ? (
          <Lock className="size-3.5 text-muted-foreground" aria-hidden />
        ) : null}
      </div>
      <span id={sourceId} className="text-[11px] font-semibold leading-tight text-muted-foreground">
        {pending ? 'Saving…' : checked ? 'Allowed' : 'Blocked'} · {sourceText}
      </span>
      <span id={descriptionId} className="sr-only">
        {description}
        {disabledReason ? ` ${disabledReason}` : ''}
      </span>
    </div>
  );
}

export default function StaffPermissionBoard({
  venueId,
  viewerRole,
  viewerUserId,
  rpcAvailable,
  activityAvailable,
  ownerMembershipCount,
  members,
}: StaffPermissionBoardProps) {
  const router = useRouter();
  const [optimistic, setOptimistic] = React.useState<Record<string, boolean>>({});
  const [pending, setPending] = React.useState<Record<string, boolean>>({});
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [notice, setNotice] = React.useState<{ text: string; tone: 'success' | 'warning' } | null>(null);
  const [confirmRemove, setConfirmRemove] = React.useState<string | null>(null);
  const [removing, setRemoving] = React.useState<string | null>(null);
  const [removed, setRemoved] = React.useState<Record<string, boolean>>({});

  const serverSignature = members
    .map(
      (member) =>
        `${member.id}:${member.role}:${PERMISSION_KEYS.map((key) =>
          member.permissions[key].effective ? '1' : '0'
        ).join('')}`
    )
    .join('|');

  // A successful action re-renders the server component. Drop local optimistic
  // values then so the matrix always follows the last server-confirmed state.
  React.useEffect(() => {
    setOptimistic({});
    setRemoved({});
    setErrors({});
    setConfirmRemove(null);
  }, [serverSignature]);

  const activeMembers = React.useMemo(
    () =>
      members
        .filter((member) => !removed[member.id])
        .slice()
        .sort((a, b) => roleRank(a.role) - roleRank(b.role) || a.name.localeCompare(b.name)),
    [members, removed]
  );

  function permissionKey(memberId: string, permission: PermissionKey): string {
    return `${memberId}:${permission}`;
  }

  function currentPermission(member: StaffBoardMember, permission: PermissionKey): boolean {
    return optimistic[permissionKey(member.id, permission)] ?? member.permissions[permission].effective;
  }

  function blockedReason(
    member: StaffBoardMember,
    permission: PermissionKey,
    nextGranted: boolean
  ): string | null {
    return permissionToggleBlockReason({
      viewerRole,
      targetRole: member.role,
      targetIsOwner: member.isPrimaryOwner || member.role === 'owner',
      rpcAvailable,
      permission,
      nextGranted,
    });
  }

  async function toggle(member: StaffBoardMember, permission: PermissionKey) {
    const key = permissionKey(member.id, permission);
    if (pending[key]) return;

    const current = currentPermission(member, permission);
    const next = !current;
    const reason = blockedReason(member, permission, next);
    if (reason) {
      setErrors((currentErrors) => ({ ...currentErrors, [key]: reason }));
      return;
    }

    setErrors((currentErrors) => {
      const copy = { ...currentErrors };
      delete copy[key];
      return copy;
    });
    setNotice(null);
    setOptimistic((currentOptimistic) => ({ ...currentOptimistic, [key]: next }));
    setPending((currentPending) => ({ ...currentPending, [key]: true }));

    try {
      const result = await setStaffPermissionAction({
        venueId,
        userId: member.id,
        permission,
        granted: next,
      });

      if (!result.ok) {
        setOptimistic((currentOptimistic) => {
          const copy = { ...currentOptimistic };
          delete copy[key];
          return copy;
        });
        setErrors((currentErrors) => ({ ...currentErrors, [key]: result.error }));
        return;
      }

      setOptimistic((currentOptimistic) => ({ ...currentOptimistic, [key]: result.effective }));
      setNotice({
        text: `${member.name}: ${permissionDefinition(permission).label} ${
          result.effective ? 'granted' : 'revoked'
        }. The change is saved and audited.`,
        tone: 'success',
      });
      router.refresh();
    } catch {
      setOptimistic((currentOptimistic) => {
        const copy = { ...currentOptimistic };
        delete copy[key];
        return copy;
      });
      setErrors((currentErrors) => ({
        ...currentErrors,
        [key]: 'The server could not be reached. The permission was not changed.',
      }));
    } finally {
      setPending((currentPending) => {
        const copy = { ...currentPending };
        delete copy[key];
        return copy;
      });
    }
  }

  function memberBlockReason(member: StaffBoardMember): string | null {
    if (!rpcAvailable) {
      // The page-level banner explains the service outage; keep the per-member
      // card from repeating the same sentence 14 times.
      return null;
    }
    if (member.isPrimaryOwner || member.role === 'owner') {
      return 'Owner access is fixed and includes all 14 permissions.';
    }
    if (viewerRole === 'manager' && member.role === 'manager') {
      return 'Only an owner can change manager permissions.';
    }
    return null;
  }

  function removalReason(member: StaffBoardMember): string | null {
    return removeMemberBlockReason({
      viewerRole,
      targetRole: member.role,
      targetIsPrimaryOwner: member.isPrimaryOwner,
      isSelf: member.id === viewerUserId,
      ownerCount: ownerMembershipCount,
      hasMembership: member.hasMembership,
    });
  }

  async function remove(member: StaffBoardMember) {
    if (removing) return;
    setErrors((currentErrors) => {
      const copy = { ...currentErrors };
      delete copy[`remove:${member.id}`];
      return copy;
    });
    setRemoving(member.id);
    setNotice(null);

    try {
      const result = await removeStaffMemberAction({ venueId, userId: member.id });
      if (!result.ok) {
        setErrors((currentErrors) => ({ ...currentErrors, [`remove:${member.id}`]: result.error }));
        setConfirmRemove(null);
        return;
      }

      setRemoved((currentRemoved) => ({ ...currentRemoved, [member.id]: true }));
      setConfirmRemove(null);
      setNotice({
        text: result.warning || `${member.name} no longer has access to this venue.`,
        tone: result.warning ? 'warning' : 'success',
      });
      router.refresh();
    } catch {
      setErrors((currentErrors) => ({
        ...currentErrors,
        [`remove:${member.id}`]: 'The server could not be reached. Access was not removed.',
      }));
      setConfirmRemove(null);
    } finally {
      setRemoving(null);
    }
  }

  function memberHeader(member: StaffBoardMember, compact: boolean) {
    const reason = removalReason(member);
    const permissionsBlockedReason = memberBlockReason(member);
    const error = errors[`remove:${member.id}`];
    const isConfirming = confirmRemove === member.id;
    const isBusy = removing === member.id;

    return (
      <div className="min-w-0">
        <div className="flex items-start gap-2.5">
          <span
            aria-hidden
            className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-[11px] font-black text-primary"
          >
            {initials(member.name)}
          </span>
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-bold tracking-tight text-foreground">
              {member.name}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <Badge variant={roleBadgeVariant(member.role)}>{roleLabel(member.role)}</Badge>
              {member.explicitCount > 0 && (
                <Badge variant="outline">
                  {member.explicitCount} override{member.explicitCount === 1 ? '' : 's'}
                </Badge>
              )}
            </div>
          </div>
        </div>

        <dl className="mt-2 space-y-1 text-[11px] leading-snug text-muted-foreground">
          <div>
            <dt className="inline font-semibold text-foreground">Joined: </dt>
            <dd className="inline">{member.joinedAt ? formatWhen(member.joinedAt) : 'not recorded'}</dd>
          </div>
          <div>
            <dt className="inline font-semibold text-foreground">Last activity: </dt>
            <dd className="inline">
              {member.lastActivityAt
                ? `${member.lastActivityLabel || 'Activity'} · ${formatWhen(member.lastActivityAt)}`
                : activityAvailable
                  ? 'none recorded'
                  : 'unavailable right now'}
            </dd>
          </div>
          {member.permissionChangedAt && (
            <div>
              <dt className="inline font-semibold text-foreground">Permissions: </dt>
              <dd className="inline">
                updated {formatWhen(member.permissionChangedAt)}
                {member.permissionChangedBy ? ` by ${member.permissionChangedBy}` : ''}
              </dd>
            </div>
          )}
        </dl>

        {member.role === 'owner' ? (
          <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-primary/20 bg-primary/[0.04] p-2 text-[11px] font-semibold text-primary">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            Owner access includes all 14 permissions and is fixed.
          </p>
        ) : permissionsBlockedReason ? (
          <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-border bg-muted/40 p-2 text-[11px] font-semibold text-muted-foreground">
            <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {permissionsBlockedReason}
          </p>
        ) : null}

        <div className="mt-2">
          {reason ? (
            <p className={cn('flex items-start gap-1.5 text-[11px] text-muted-foreground', compact && 'max-w-56')}>
              <Lock className="mt-0.5 size-3 shrink-0" aria-hidden />
              <span>{reason}</span>
            </p>
          ) : isConfirming ? (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold text-destructive">
                Remove {member.name}? They lose access immediately and their explicit overrides are cleared.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="min-h-11"
                  disabled={isBusy}
                  onClick={() => setConfirmRemove(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  className="min-h-11"
                  loading={isBusy}
                  onClick={() => remove(member)}
                >
                  <Trash2 aria-hidden />
                  Confirm remove
                </Button>
              </div>
            </div>
          ) : (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="min-h-11"
              onClick={() => {
                setNotice(null);
                setConfirmRemove(member.id);
              }}
            >
              <Trash2 aria-hidden />
              Remove access
            </Button>
          )}
          {error && (
            <p role="alert" className="mt-1 text-[11px] font-semibold text-destructive">
              {error}
            </p>
          )}
        </div>
      </div>
    );
  }

  function permissionControl(member: StaffBoardMember, permission: PermissionKey, prefix: string) {
    const key = permissionKey(member.id, permission);
    const state = member.permissions[permission];
    const current = currentPermission(member, permission);
    const pendingPermission = Boolean(pending[key]);
    const reason = blockedReason(member, permission, !current);
    const broadReason = memberBlockReason(member);
    const shouldExplainLocally = Boolean(
      rpcAvailable && reason && reason !== broadReason && !pendingPermission
    );
    const error = errors[key];
    const definition = permissionDefinition(permission);

    return (
      <div>
        <PermissionSwitch
          id={`${prefix}-${member.id}-${permission}`}
          label={`${definition.label} for ${member.name}`}
          description={definition.description}
          checked={current}
          source={state}
          pending={pendingPermission}
          disabledReason={reason}
          onChange={() => toggle(member, permission)}
        />
        {shouldExplainLocally && (
          <p className="mt-1 flex max-w-44 items-start gap-1 text-[11px] leading-tight text-muted-foreground">
            <Lock className="mt-0.5 size-3 shrink-0" aria-hidden />
            {reason}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-1 max-w-44 text-[11px] font-semibold text-destructive">
            {error}
          </p>
        )}
      </div>
    );
  }

  if (activeMembers.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-10 text-center">
        <Users className="mx-auto size-5 text-muted-foreground" aria-hidden />
        <p className="mt-2 text-xs font-bold text-foreground">No team members found</p>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Invite a manager or staff member above. The owner is always shown once a membership exists.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div aria-live="polite" className="space-y-2">
        {notice && (
          <p
            className={cn(
              'rounded-xl border p-3 text-[11px] font-semibold',
              notice.tone === 'warning'
                ? 'border-amber-500/30 bg-amber-500/[0.07] text-amber-800 dark:text-amber-300'
                : 'border-primary/25 bg-primary/[0.05] text-primary'
            )}
          >
            {notice.text}
          </p>
        )}
      </div>

      {/* Mobile-first permission cards. Hidden from large screens. */}
      <div className="space-y-4 lg:hidden">
        {activeMembers.map((member) => (
          <article key={member.id} className="rounded-2xl border border-border bg-card p-4">
            {memberHeader(member, false)}

            {member.role === 'owner' ? (
              <div className="mt-3 rounded-xl border border-primary/20 bg-primary/[0.04] p-3">
                <p className="flex items-center gap-1.5 text-[11px] font-bold text-primary">
                  <ShieldCheck className="size-3.5" aria-hidden />
                  All 14 permissions · immutable owner access
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  Owner permissions cannot be granted, revoked or overridden. Change the venue owner
                  through ownership transfer, not this matrix.
                </p>
              </div>
            ) : (
              <div className="mt-3 space-y-4">
                {PERMISSIONS_BY_GROUP.map(({ group, permissions }) => (
                  <section key={group.key} aria-labelledby={`${group.key}-${member.id}-heading`}>
                    <div className="border-b border-border pb-1.5">
                      <h3
                        id={`${group.key}-${member.id}-heading`}
                        className="font-display text-[11px] font-black uppercase tracking-[0.14em] text-muted-foreground"
                      >
                        {group.label}
                      </h3>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{group.hint}</p>
                    </div>
                    <ul className="divide-y divide-border/60">
                      {permissions.map((permission) => {
                        const definition = permissionDefinition(permission.key);
                        const state = member.permissions[permission.key];
                        return (
                          <li
                            key={permission.key}
                            className="flex min-h-11 items-start justify-between gap-3 py-3"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-foreground">{definition.label}</p>
                              <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                                {definition.description}
                              </p>
                              {permission.ownerOnlyForBookingsOnly &&
                                member.role === 'bookings_only' && (
                                  <p className="mt-1 flex items-start gap-1 text-[11px] font-semibold text-muted-foreground">
                                    <Lock className="mt-0.5 size-3 shrink-0" aria-hidden />
                                    Owner approval required for bookings-only teammates.
                                  </p>
                                )}
                              {state.explicit?.updated_at && (
                                <p className="mt-1 text-[11px] text-muted-foreground">
                                  {state.explicit.granted ? 'Granted' : 'Revoked'}{' '}
                                  {formatWhen(state.explicit.updated_at)}
                                  {state.explicit.updated_by_name
                                    ? ` by ${state.explicit.updated_by_name}`
                                    : ''}
                                </p>
                              )}
                            </div>
                            <div className="shrink-0">
                              {permissionControl(member, permission.key, 'mobile')}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </article>
        ))}
      </div>

      {/* Desktop/tablet permission matrix. */}
      <div className="hidden overflow-x-auto rounded-2xl border border-border bg-card lg:block">
        <table className="w-full min-w-[760px] border-collapse text-left">
          <caption className="sr-only">
            Staff permission matrix. One permission per row, one team member per column. Every toggle
            is saved through set_staff_permission.
          </caption>
          <thead>
            <tr className="border-b border-border">
              <th
                scope="col"
                className="sticky left-0 z-10 min-w-56 bg-card px-4 py-4 text-left align-top"
              >
                <p className="text-[11px] font-black uppercase tracking-[0.14em] text-muted-foreground">
                  Permission
                </p>
                <p className="mt-1 text-[11px] font-normal normal-case tracking-normal text-muted-foreground">
                  Owner access is fixed. Managers and staff follow role defaults plus explicit
                  overrides.
                </p>
              </th>
              {activeMembers.map((member) => (
                <th
                  key={member.id}
                  scope="col"
                  className="min-w-44 border-l border-border px-4 py-4 text-left align-top"
                >
                  {memberHeader(member, true)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PERMISSIONS_BY_GROUP.map(({ group, permissions }) => (
              <React.Fragment key={group.key}>
                <tr className="border-b border-border bg-muted/40">
                  <th
                    scope="colgroup"
                    colSpan={activeMembers.length + 1}
                    className="sticky left-0 px-4 py-2 text-left"
                  >
                    <span className="font-display text-[11px] font-black uppercase tracking-[0.14em] text-foreground">
                      {group.label}
                    </span>
                    <span className="ml-2 text-[11px] font-normal text-muted-foreground">
                      {group.hint}
                    </span>
                  </th>
                </tr>
                {permissions.map((permission) => {
                  const definition = permissionDefinition(permission.key);
                  return (
                    <tr key={permission.key} className="border-b border-border/60 last:border-b-0">
                      <th
                        scope="row"
                        className="sticky left-0 z-10 bg-card px-4 py-3 align-top"
                      >
                        <details className="group">
                          <summary className="cursor-pointer list-none text-xs font-bold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
                            {definition.label}
                            <span className="ml-1 text-[11px] font-normal text-muted-foreground group-open:hidden">
                              · details
                            </span>
                          </summary>
                          <p className="mt-1 max-w-52 text-[11px] leading-snug text-muted-foreground">
                            {definition.description}
                          </p>
                          {definition.ownerOnlyForBookingsOnly && (
                            <p className="mt-1 flex max-w-52 items-start gap-1 text-[11px] font-semibold text-muted-foreground">
                              <Lock className="mt-0.5 size-3 shrink-0" aria-hidden />
                              Owner approval required for bookings-only teammates.
                            </p>
                          )}
                        </details>
                      </th>
                      {activeMembers.map((member) => (
                        <td key={member.id} className="border-l border-border px-3 py-2.5 align-top">
                          {member.role === 'owner' ? (
                            <span className="inline-flex min-h-11 items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                              <Lock className="size-3.5" aria-hidden />
                              All · fixed
                            </span>
                          ) : (
                            permissionControl(member, permission.key, 'desktop')
                          )}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

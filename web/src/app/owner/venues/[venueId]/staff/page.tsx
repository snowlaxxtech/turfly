import { ShieldCheck, Users } from 'lucide-react';
import { requireVenueAccess } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { Badge } from '@/components/ui/badge';
import StaffInvitePanel from '@/components/owner/staff/StaffInvitePanel';
import StaffInvitationsPanel, {
  type StaffInvitationItem,
} from '@/components/owner/staff/StaffInvitationsPanel';
import StaffPermissionBoard, {
  type StaffBoardMember,
} from '@/components/owner/staff/StaffPermissionBoard';
import StaffRefreshNotice from '@/components/owner/staff/StaffRefreshNotice';
import {
  PERMISSION_KEYS,
  countGrantedPermissions,
  invitationDisplayState,
  isStaffModuleMissing,
  mergePermissions,
  normalizeVenueRole,
  permissionDefinition,
  permissionSourceLabel,
  roleLabel,
  roleRank,
  type PermissionKey,
  type PermissionMap,
  type PermissionOverride,
  type VenueRole,
} from '@/components/owner/staff/permission-model';

export const metadata = { title: 'Staff & permissions' };
export const dynamic = 'force-dynamic';

type AnyRecord = Record<string, any>;

interface StaffStatProps {
  label: string;
  value: string | number;
  hint: string;
}

function StaffStat({ label, value, hint }: StaffStatProps) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-[11px] font-black uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground">{value}</p>
      <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{hint}</p>
    </div>
  );
}

function latestOverride(
  overrides: Partial<Record<PermissionKey, PermissionOverride>> | null
): PermissionOverride | null {
  if (!overrides) return null;
  let latest: PermissionOverride | null = null;
  let latestTime = -1;
  for (const override of Object.values(overrides)) {
    if (!override?.updated_at) continue;
    const time = new Date(override.updated_at).getTime();
    if (Number.isNaN(time)) continue;
    if (time > latestTime) {
      latest = override;
      latestTime = time;
    }
  }
  return latest;
}

function SelfAccess({
  permissions,
  rpcAvailable,
}: {
  permissions: PermissionMap;
  rpcAvailable: boolean;
}) {
  const granted = countGrantedPermissions(permissions);

  return (
    <section className="rounded-2xl border border-border bg-card p-4 sm:p-5" aria-labelledby="self-access-heading">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <ShieldCheck className="size-4" aria-hidden />
        </span>
        <div>
          <h2 id="self-access-heading" className="font-display text-base font-bold tracking-tight text-foreground">
            Your access
          </h2>
          <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-muted-foreground">
            Only owners and managers can see or change the full team matrix. This is the effective
            access for your account.
          </p>
        </div>
      </div>

      <p className="mt-3 text-xs font-bold text-foreground">
        {granted} of {PERMISSION_KEYS.length} permissions
      </p>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {PERMISSION_KEYS.map((key) => {
          const state = permissions[key];
          const definition = permissionDefinition(key);
          return (
            <div key={key} className="flex items-start justify-between gap-3 rounded-xl border border-border bg-background p-3">
              <div className="min-w-0">
                <p className="text-xs font-bold text-foreground">{definition.label}</p>
                <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                  {permissionSourceLabel(state.source)}
                </p>
              </div>
              <Badge variant={state.effective ? 'default' : 'outline'}>
                {state.effective ? 'Allowed' : 'Not granted'}
              </Badge>
            </div>
          );
        })}
      </div>

      {!rpcAvailable && (
        <p className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/[0.07] p-3 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
          The permission RPC is unavailable, so these may be role defaults or saved overrides rather
          than server-verified effective permissions.
        </p>
      )}
    </section>
  );
}

function OwnerRules({ viewerRole }: { viewerRole: VenueRole }) {
  return (
    <section
      className="rounded-2xl border border-primary/20 bg-primary/[0.04] p-4 sm:p-5"
      aria-labelledby="owner-rules-heading"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
          <ShieldCheck className="size-4" aria-hidden />
        </span>
        <div>
          <h2 id="owner-rules-heading" className="font-display text-base font-bold tracking-tight text-foreground">
            {viewerRole === 'owner' ? 'Owner-only controls' : 'Owner-only controls (read-only for you)'}
          </h2>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            These rules are enforced by the database and repeated by the server action.
          </p>
        </div>
      </div>

      <ul className="mt-3 grid gap-2 text-[11px] leading-relaxed text-muted-foreground sm:grid-cols-2">
        <li className="rounded-xl border border-border bg-card p-3">
          <strong className="text-foreground">Owner permissions are immutable.</strong> The owner always
          has all 14 permissions. Owner rows cannot be toggled.
        </li>
        <li className="rounded-xl border border-border bg-card p-3">
          <strong className="text-foreground">Managers cannot edit owners or managers.</strong> Managers
          can change operational staff and bookings-only permissions only.
        </li>
        <li className="rounded-xl border border-border bg-card p-3">
          <strong className="text-foreground">Last-owner protection.</strong> At least one owner must
          remain. Another owner membership must already exist before an owner can be removed; this
          screen does not create owner seats. The database rejects the last owner removal.
        </li>
        <li className="rounded-xl border border-border bg-card p-3">
          <strong className="text-foreground">Owner approval for sensitive grants.</strong> Only an owner
          can grant refund or manage-staff access to a bookings-only teammate.
        </li>
      </ul>
    </section>
  );
}

export default async function VenueStaffPage({
  params,
}: {
  params: Promise<{ venueId: string }>;
}) {
  const { venueId } = await params;
  const access = await requireVenueAccess(venueId, `/owner/venues/${venueId}/staff`);
  const supabase = await supabaseServerReadClient();

  const { data: venueData, error: venueError } = await supabase
    .from('venues')
    .select('id, owner_user_id')
    .eq('id', venueId)
    .maybeSingle();

  if (venueError) {
    throw new Error('The venue could not be loaded for the staff page.');
  }
  if (!venueData) {
    throw new Error('This venue is not available to your account.');
  }

  const venue = venueData as { id: string; owner_user_id: string | null };
  const viewerIsOwner = venue.owner_user_id === access.user.id || access.role === 'owner';
  const viewerRole: VenueRole = viewerIsOwner
    ? 'owner'
    : normalizeVenueRole(access.role) ?? 'staff';
  const fullViewer = viewerRole === 'owner' || viewerRole === 'manager';

  const [membersResult, rpcResult, overridesResult, invitationsResult, activityResult] =
    await Promise.all([
      supabase
        .from('venue_members')
        .select('user_id, role, created_at')
        .eq('venue_id', venueId),
      supabase.rpc('list_staff_permissions', { p_venue_id: venueId }),
      supabase
        .from('venue_permissions')
        .select('user_id, permission, granted, updated_at, updated_by')
        .eq('venue_id', venueId),
      fullViewer
        ? supabase
            .from('staff_invitations')
            .select('id, email, role, status, created_at, accepted_at, expires_at, invited_by')
            .eq('venue_id', venueId)
            .order('created_at', { ascending: false })
        : Promise.resolve({ data: [] as AnyRecord[], error: null as any }),
      fullViewer
        ? supabase
            .from('bookings')
            .select('updated_by, updated_at')
            .eq('venue_id', venueId)
            .not('updated_by', 'is', null)
            .order('updated_at', { ascending: false })
            .limit(300)
        : Promise.resolve({ data: [] as AnyRecord[], error: null as any }),
    ]);

  if (membersResult.error) {
    throw new Error('Venue members could not be loaded.');
  }

  const rawMembers = ((membersResult.data as AnyRecord[] | null) || []).filter(
    (member) => typeof member.user_id === 'string'
  );
  const membershipByUser = new Map<string, AnyRecord>(
    rawMembers.map((member) => [member.user_id, member])
  );

  const rpcPayload =
    !rpcResult.error && rpcResult.data && typeof rpcResult.data === 'object'
      ? (rpcResult.data as AnyRecord)
      : null;
  const rpcAvailable = Boolean(rpcPayload);
  const rpcLimited = Boolean(fullViewer && rpcAvailable && rpcPayload?.full === false);
  const matrixRpcAvailable = rpcAvailable && !rpcLimited;
  const rpcMembersRaw = Array.isArray(rpcPayload?.members)
    ? (rpcPayload?.members as AnyRecord[]).filter(
        (member) => typeof member?.user_id === 'string'
      )
    : [];
  const rpcMemberById = new Map<string, AnyRecord>(
    rpcMembersRaw.map((member) => [member.user_id, member])
  );

  const rosterIds = new Set<string>();
  rawMembers.forEach((member) => rosterIds.add(member.user_id));
  rpcMembersRaw.forEach((member) => rosterIds.add(member.user_id));
  if (venue.owner_user_id) rosterIds.add(venue.owner_user_id);

  const overridesByUser = new Map<
    string,
    Partial<Record<PermissionKey, PermissionOverride>>
  >();
  const rawOverrides = ((overridesResult.data as AnyRecord[] | null) || []).filter(
    (row) => typeof row.user_id === 'string'
  );
  for (const row of rawOverrides) {
    if (!PERMISSION_KEYS.includes(row.permission as PermissionKey)) continue;
    const current = overridesByUser.get(row.user_id) ?? {};
    current[row.permission as PermissionKey] = {
      granted: Boolean(row.granted),
      updated_at: typeof row.updated_at === 'string' ? row.updated_at : null,
      updated_by: typeof row.updated_by === 'string' ? row.updated_by : null,
    };
    overridesByUser.set(row.user_id, current);
  }

  const bookingActivityByUser = new Map<string, string>();
  const rawActivity = (activityResult.data as AnyRecord[] | null) || [];
  for (const row of rawActivity) {
    if (typeof row.updated_by !== 'string' || typeof row.updated_at !== 'string') continue;
    if (bookingActivityByUser.has(row.updated_by)) continue;
    bookingActivityByUser.set(row.updated_by, row.updated_at);
  }

  const rawInvitations = ((invitationsResult.data as AnyRecord[] | null) || []).filter(
    (invitation) => typeof invitation.id === 'string'
  );

  const profileIds = new Set<string>(rosterIds);
  rawOverrides.forEach((row) => {
    if (typeof row.updated_by === 'string') profileIds.add(row.updated_by);
  });
  rawActivity.forEach((row) => {
    if (typeof row.updated_by === 'string') profileIds.add(row.updated_by);
  });
  rawInvitations.forEach((invitation) => {
    if (typeof invitation.invited_by === 'string') profileIds.add(invitation.invited_by);
  });

  const { data: profilesData } = profileIds.size
    ? await supabase.from('profiles').select('id, full_name').in('id', Array.from(profileIds))
    : { data: [] as AnyRecord[] };

  const profileById = new Map<string, AnyRecord>(
    ((profilesData as AnyRecord[] | null) || []).map((profile) => [profile.id, profile])
  );

  function displayName(userId: string | null | undefined, fallback?: string | null): string {
    if (!userId) return fallback || 'Unknown teammate';
    const profileName = profileById.get(userId)?.full_name;
    if (typeof profileName === 'string' && profileName.trim()) return profileName;
    if (fallback && fallback.trim()) return fallback;
    return `Member ${userId.slice(0, 8)}`;
  }

  for (const overrides of overridesByUser.values()) {
    for (const override of Object.values(overrides)) {
      if (!override) continue;
      override.updated_by_name = override.updated_by
        ? displayName(override.updated_by)
        : null;
    }
  }

  const ownerMembershipCount = rawMembers.filter(
    (member) => normalizeVenueRole(member.role) === 'owner'
  ).length;

  const members: StaffBoardMember[] = Array.from(rosterIds).map((userId) => {
    const membership = membershipByUser.get(userId);
    const rpcMember = rpcMemberById.get(userId);
    const isPrimaryOwner = userId === venue.owner_user_id;
    const rawRole =
      membership?.role ?? rpcMember?.role ?? (isPrimaryOwner ? 'owner' : 'staff');
    let role: VenueRole = normalizeVenueRole(rawRole) ?? 'staff';
    if (isPrimaryOwner) role = 'owner';

    const overrides = overridesByUser.get(userId) ?? null;
    const permissions = mergePermissions({
      role,
      rpcAvailable: fullViewer ? matrixRpcAvailable : rpcAvailable,
      rpcEffective:
        rpcMember && typeof rpcMember.permissions === 'object'
          ? (rpcMember.permissions as Record<string, boolean>)
          : null,
      overrides,
    });

    const lastOverride = latestOverride(overrides);
    const permissionChangedAt = lastOverride?.updated_at ?? null;
    const permissionChangedBy = lastOverride?.updated_by
      ? displayName(lastOverride.updated_by)
      : null;

    const bookingAt = bookingActivityByUser.get(userId) ?? null;
    const activityCandidates: { at: string; label: string }[] = [];
    if (bookingAt) activityCandidates.push({ at: bookingAt, label: 'Booking activity' });
    if (permissionChangedAt) {
      activityCandidates.push({ at: permissionChangedAt, label: 'Permissions updated' });
    }
    activityCandidates.sort(
      (a, b) => new Date(a.at).getTime() - new Date(b.at).getTime()
    );
    const lastActivity = activityCandidates[activityCandidates.length - 1] ?? null;

    return {
      id: userId,
      name: displayName(userId, typeof rpcMember?.full_name === 'string' ? rpcMember.full_name : null),
      role,
      joinedAt: typeof membership?.created_at === 'string' ? membership.created_at : null,
      hasMembership: Boolean(membership),
      isPrimaryOwner,
      permissions,
      explicitCount: overrides ? Object.keys(overrides).length : 0,
      lastActivityAt: lastActivity?.at ?? null,
      lastActivityLabel: lastActivity?.label ?? null,
      permissionChangedAt,
      permissionChangedBy,
    };
  });

  members.sort(
    (a, b) => roleRank(a.role) - roleRank(b.role) || a.name.localeCompare(b.name)
  );

  const invitations: StaffInvitationItem[] = rawInvitations.map((invitation) => {
    const role = normalizeVenueRole(invitation.role) ?? 'staff';
    return {
      id: invitation.id,
      email: typeof invitation.email === 'string' ? invitation.email : 'Email unavailable',
      role,
      state: invitationDisplayState(invitation.status, invitation.expires_at),
      createdAt: typeof invitation.created_at === 'string' ? invitation.created_at : null,
      expiresAt: typeof invitation.expires_at === 'string' ? invitation.expires_at : null,
      acceptedAt: typeof invitation.accepted_at === 'string' ? invitation.accepted_at : null,
      invitedByName:
        typeof invitation.invited_by === 'string' ? displayName(invitation.invited_by) : null,
    };
  });

  const selfRpcMember = rpcMembersRaw.find((member) => member.user_id === access.user.id);
  const selfPermissions = mergePermissions({
    role: viewerRole,
    rpcAvailable,
    rpcEffective:
      selfRpcMember && typeof selfRpcMember.permissions === 'object'
        ? (selfRpcMember.permissions as Record<string, boolean>)
        : null,
    overrides: overridesByUser.get(access.user.id) ?? null,
  });

  const pendingInviteCount = invitations.filter(
    (invitation) => invitation.state === 'pending'
  ).length;
  const ownerSeatCount = members.filter((member) => member.role === 'owner').length;
  const teammateCount = members.filter((member) => member.role !== 'owner').length;

  const missingRpc = isStaffModuleMissing(rpcResult.error);
  const rpcIssue = rpcResult.error
    ? {
        title: missingRpc ? 'Permission RPC not applied' : 'Permission service unavailable',
        message: missingRpc
          ? 'The staff permission matrix is read-only because the owner-operations migration is not applied in this environment. Apply 20260314000000_owner_operations.sql, then retry. Fallback values below are shown for context only.'
          : 'The permission RPC could not load, so toggles are disabled. Fallback values are shown for context only. Retry after the service recovers.',
      }
    : rpcLimited
      ? {
          title: 'Limited permission data',
          message:
            'The permission service returned only your own access, so the team matrix is read-only. Retry, and check that the owner-operations migration is fully applied.',
        }
      : !rpcAvailable
        ? {
            title: 'Permission data unavailable',
            message:
              'The permission service returned no data, so toggles are disabled and fallback values are shown for context only. Retry once the service recovers.',
          }
        : null;

  const overridesIssue =
    fullViewer && overridesResult.error && !isStaffModuleMissing(overridesResult.error)
      ? {
          title: 'Saved overrides could not be read',
          message:
            'Effective values still come from the permission RPC, but explicit grant/revoke details may be incomplete. Retry to restore the audit detail.',
        }
      : null;

  const invitationsIssue =
    fullViewer && invitationsResult.error
      ? {
          title: 'Invitations could not load',
          message:
            'Team members are still shown. Invitation state and revocation are unavailable until this list loads; retry.',
        }
      : null;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] font-black uppercase tracking-[0.2em] text-primary">
            Team &amp; access
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground">
            Staff &amp; permissions
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
            Invite teammates, see who has access, and control the 14 operational permissions. Role
            defaults live in Postgres; explicit grants and revocations override them.
          </p>
        </div>
        <Badge variant={viewerRole === 'owner' ? 'default' : 'secondary'}>
          You are {roleLabel(viewerRole)}
        </Badge>
      </header>

      {fullViewer && (
        <div className="grid gap-3 sm:grid-cols-3">
          <StaffStat
            label="Team members"
            value={members.length}
            hint={`${ownerSeatCount} owner${ownerSeatCount === 1 ? '' : 's'} · ${teammateCount} operational`}
          />
          <StaffStat
            label="Pending invites"
            value={invitationsResult.error ? ' - ' : pendingInviteCount}
            hint="Invitations expire after 7 days; revoked links stop working immediately."
          />
          <StaffStat
            label="Permissions"
            value={PERMISSION_KEYS.length}
            hint="Owner = all. Manager = all by default. Staff = explicit only. Bookings-only = four defaults."
          />
        </div>
      )}

      {rpcIssue && (
        <StaffRefreshNotice
          title={rpcIssue.title}
          message={rpcIssue.message}
          tone={missingRpc ? 'warning' : 'danger'}
        />
      )}
      {overridesIssue && (
        <StaffRefreshNotice title={overridesIssue.title} message={overridesIssue.message} />
      )}
      {invitationsIssue && (
        <StaffRefreshNotice
          title={invitationsIssue.title}
          message={invitationsIssue.message}
          tone="danger"
        />
      )}

      {!fullViewer ? (
        <>
          <SelfAccess permissions={selfPermissions} rpcAvailable={rpcAvailable} />
          <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
            <h2 className="font-display text-base font-bold tracking-tight text-foreground">
              Permission changes need an owner or manager
            </h2>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
              Your role cannot invite, remove or re-permission team members. Ask a venue owner or
              manager if you need access to a bookings, finance or website area. Owner accounts always
              have every permission; manager and staff limits are enforced by the database.
            </p>
          </section>
        </>
      ) : (
        <>
          <StaffInvitePanel venueId={venueId} />

          {teammateCount === 0 && (
            <div className="flex items-start gap-3 rounded-2xl border border-border bg-card p-4">
              <Users className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <div>
                <p className="text-xs font-bold text-foreground">
                  {members.some((member) => member.role === 'owner')
                    ? 'Only the owner is on this venue'
                    : 'No team members yet'}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  Invite your first manager or staff member to delegate bookings, check-in and
                  collections. Staff start with no permissions; bookings-only starts with four.
                </p>
              </div>
            </div>
          )}

          <section aria-labelledby="current-members-heading" className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2
                  id="current-members-heading"
                  className="font-display text-lg font-bold tracking-tight text-foreground"
                >
                  Current members
                </h2>
                <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                  {members.length} account{members.length === 1 ? '' : 's'} with access. Owner access is
                  always all 14 permissions and cannot be edited.
                </p>
              </div>
              <Badge variant="outline">
                {members.length} member{members.length === 1 ? '' : 's'}
              </Badge>
            </div>

            <StaffPermissionBoard
              venueId={venueId}
              viewerRole={viewerRole}
              viewerUserId={access.user.id}
              rpcAvailable={matrixRpcAvailable}
              activityAvailable={!activityResult.error}
              ownerMembershipCount={ownerMembershipCount}
              members={members}
            />
          </section>

          {invitationsResult.error ? (
            <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
              <h2 className="font-display text-base font-bold tracking-tight text-foreground">
                Invitations
              </h2>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                Invitation state is unavailable right now, so no empty state is shown. Existing
                invitation links keep their 7-day expiry and revocation controls are disabled until the
                list loads; use Retry above.
              </p>
            </section>
          ) : (
            <StaffInvitationsPanel venueId={venueId} invitations={invitations} />
          )}

          <OwnerRules viewerRole={viewerRole} />

          <p className="rounded-xl border border-border bg-muted/30 p-3 text-[11px] leading-relaxed text-muted-foreground">
            <strong className="text-foreground">Audit trail:</strong> every toggle calls{' '}
            <code>set_staff_permission</code>, which records the actor, permission, previous value,
            effective value and timestamp in the venue audit log. Expired or revoked invitations show
            their state above, and explicit revokes remain visible in the matrix. Removing a member
            clears their saved permission overrides; if that cleanup fails, the removal notice says so.
          </p>
        </>
      )}
    </div>
  );
}

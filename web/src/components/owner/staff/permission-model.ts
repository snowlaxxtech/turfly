/**
 * Pure staff-permission model.
 *
 * This module mirrors the frozen matrix in
 * `supabase/migrations/20260314000000_owner_operations.sql`:
 * - owner: always all permissions (immutable)
 * - manager: all permissions by default
 * - bookings_only: view/manage bookings, check-in, mark collected
 * - staff: explicit-only (no defaults)
 *
 * It deliberately contains no server-only imports so it can be shared by the
 * staff page, server actions, client components and unit tests.
 */

export const PERMISSION_KEYS = [
  'view_bookings',
  'manage_bookings',
  'cancel_bookings',
  'mark_collected',
  'refund',
  'view_finance',
  'manage_pricing',
  'manage_resources',
  'manage_website',
  'manage_staff',
  'export_data',
  'send_reviews',
  'manage_notifications',
  'check_in',
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];

export const VENUE_ROLES = ['owner', 'manager', 'staff', 'bookings_only'] as const;
export type VenueRole = (typeof VENUE_ROLES)[number];

export const ROLE_LABELS: Record<VenueRole, string> = {
  owner: 'Owner',
  manager: 'Manager',
  staff: 'Staff',
  bookings_only: 'Caretaker (Front Desk)',
};

export type RestrictedCaretakerAction =
  | 'delete_booking'
  | 'edit_past_date'
  | 'manage_pricing'
  | 'refund'
  | 'manage_payouts';

/**
 * Caretakers (bookings_only / staff without explicit owner overrides) can manage
 * today's walk-ins, QR check-in, and collect balance cash, but are strictly blocked
 * from deleting bookings, editing past dates, changing pricing, or issuing refunds.
 */
export function isCaretakerBlockedAction(
  role: VenueRole | null | undefined,
  action: RestrictedCaretakerAction
): boolean {
  if (role === 'owner' || role === 'manager') return false;
  return [
    'delete_booking',
    'edit_past_date',
    'manage_pricing',
    'refund',
    'manage_payouts',
  ].includes(action);
}

export type PermissionGroupKey = 'bookings' | 'money' | 'venue' | 'team' | 'guest';

export interface PermissionGroup {
  key: PermissionGroupKey;
  label: string;
  hint: string;
}

export interface PermissionDefinition {
  key: PermissionKey;
  label: string;
  description: string;
  group: PermissionGroupKey;
  /** The database only allows an owner to grant this to a bookings_only account. */
  ownerOnlyForBookingsOnly?: boolean;
}

export const PERMISSION_GROUPS: PermissionGroup[] = [
  {
    key: 'bookings',
    label: 'Bookings & check-in',
    hint: 'Day-to-day guest operations.',
  },
  {
    key: 'money',
    label: 'Collections & finance',
    hint: 'Money collection, refunds and reconciliation.',
  },
  {
    key: 'venue',
    label: 'Venue content',
    hint: 'Pricing, resources and the public website.',
  },
  {
    key: 'team',
    label: 'Team & data',
    hint: 'Staff access and data exports.',
  },
  {
    key: 'guest',
    label: 'Guest care',
    hint: 'Post-game review requests.',
  },
];

export const PERMISSIONS: PermissionDefinition[] = [
  {
    key: 'view_bookings',
    label: 'View bookings',
    description: 'See the booking calendar, guest names and contact details for this venue.',
    group: 'bookings',
  },
  {
    key: 'manage_bookings',
    label: 'Manage bookings',
    description: 'Create, edit and confirm manual bookings.',
    group: 'bookings',
  },
  {
    key: 'cancel_bookings',
    label: 'Cancel bookings',
    description: 'Cancel venue bookings and record no-shows.',
    group: 'bookings',
  },
  {
    key: 'check_in',
    label: 'Check in guests',
    description: 'Scan QR passes and check guests in at the venue.',
    group: 'bookings',
  },
  {
    key: 'mark_collected',
    label: 'Mark collections',
    description: 'Record cash, UPI or card collections against a booking.',
    group: 'money',
  },
  {
    key: 'refund',
    label: 'Refund payments',
    description: 'Initiate and review refunds for cancelled bookings.',
    group: 'money',
    ownerOnlyForBookingsOnly: true,
  },
  {
    key: 'view_finance',
    label: 'View finance',
    description: 'See collections, expenses, daily closing and payout totals.',
    group: 'money',
  },
  {
    key: 'manage_pricing',
    label: 'Manage pricing',
    description: 'Edit prices, price rules, promotions and coupons.',
    group: 'venue',
  },
  {
    key: 'manage_resources',
    label: 'Manage resources',
    description: 'Add or edit courts and availability blocks.',
    group: 'venue',
  },
  {
    key: 'manage_website',
    label: 'Manage website',
    description: 'Edit the public venue page, photos and SEO details.',
    group: 'venue',
  },
  {
    key: 'manage_notifications',
    label: 'Manage notifications',
    description: 'Manage venue notification preferences and outbox settings.',
    group: 'venue',
  },
  {
    key: 'manage_staff',
    label: 'Manage staff',
    description: 'Invite teammates and change their permissions.',
    group: 'team',
    ownerOnlyForBookingsOnly: true,
  },
  {
    key: 'export_data',
    label: 'Export data',
    description: 'Download bookings, customer and finance exports.',
    group: 'team',
  },
  {
    key: 'send_reviews',
    label: 'Send review requests',
    description: 'Open review requests for guests after a completed booking.',
    group: 'guest',
  },
];

export const PERMISSIONS_BY_GROUP: { group: PermissionGroup; permissions: PermissionDefinition[] }[] =
  PERMISSION_GROUPS.map((group) => ({
    group,
    permissions: PERMISSIONS.filter((permission) => permission.group === group.key),
  }));

const PERMISSION_LABELS: Record<PermissionKey, string> = PERMISSIONS.reduce(
  (labels, permission) => {
    labels[permission.key] = permission.label;
    return labels;
  },
  {} as Record<PermissionKey, string>
);

const PERMISSION_DEFINITIONS: Record<PermissionKey, PermissionDefinition> = PERMISSIONS.reduce(
  (definitions, permission) => {
    definitions[permission.key] = permission;
    return definitions;
  },
  {} as Record<PermissionKey, PermissionDefinition>
);

const BOOKINGS_ONLY_DEFAULTS = new Set<PermissionKey>([
  'view_bookings',
  'manage_bookings',
  'check_in',
  'mark_collected',
]);

export function isPermissionKey(value: unknown): value is PermissionKey {
  return typeof value === 'string' && (PERMISSION_KEYS as readonly string[]).includes(value);
}

export function permissionLabel(key: PermissionKey): string {
  return PERMISSION_LABELS[key];
}

export function permissionDefinition(key: PermissionKey): PermissionDefinition {
  return PERMISSION_DEFINITIONS[key];
}

/**
 * PostgREST/Supabase error detection for an environment where the
 * owner-operations migration has not been applied (or a function was removed).
 */
export function isStaffModuleMissing(
  error: { code?: string | null; message?: string | null } | null | undefined
): boolean {
  if (!error) return false;
  const code = error.code || '';
  const message = error.message || '';
  return (
    ['42P01', '42883', 'PGRST202', 'PGRST205'].includes(code) ||
    /could not find the function|does not exist|not found/i.test(message)
  );
}

export function normalizeVenueRole(value: unknown): VenueRole | null {
  return typeof value === 'string' && (VENUE_ROLES as readonly string[]).includes(value)
    ? (value as VenueRole)
    : null;
}

export function roleLabel(value: unknown): string {
  const role = normalizeVenueRole(value);
  return role ? ROLE_LABELS[role] : 'Unknown role';
}

export function roleRank(value: unknown): number {
  const role = normalizeVenueRole(value);
  if (role === 'owner') return 0;
  if (role === 'manager') return 1;
  if (role === 'staff') return 2;
  if (role === 'bookings_only') return 3;
  return 4;
}

export function isOperationalRole(value: unknown): boolean {
  return value === 'staff' || value === 'bookings_only';
}

/** The server-side defaults from `_venue_permission_for` (before overrides). */
export function defaultPermissionsForRole(role: unknown): Record<PermissionKey, boolean> {
  const normalized = normalizeVenueRole(role);
  const all = normalized === 'owner' || normalized === 'manager';
  const bookingsOnly = normalized === 'bookings_only';

  return PERMISSION_KEYS.reduce(
    (defaults, key) => {
      defaults[key] = all || (bookingsOnly && BOOKINGS_ONLY_DEFAULTS.has(key));
      return defaults;
    },
    {} as Record<PermissionKey, boolean>
  );
}

export interface PermissionOverride {
  granted: boolean;
  updated_at?: string | null;
  updated_by?: string | null;
  /** Resolved display name for audit-friendly UI (never used for decisions). */
  updated_by_name?: string | null;
}

export type PermissionSource =
  | 'owner'
  | 'explicit-grant'
  | 'explicit-revoke'
  | 'role-default';

export interface PermissionState {
  effective: boolean;
  defaultGranted: boolean;
  source: PermissionSource;
  explicit: PermissionOverride | null;
}

export type PermissionMap = Record<PermissionKey, PermissionState>;

export interface MergePermissionsInput {
  role: unknown;
  /** False when `list_staff_permissions` is unavailable in this environment. */
  rpcAvailable: boolean;
  /** Effective values returned by `list_staff_permissions`. */
  rpcEffective?: Record<string, boolean> | null;
  /** Explicit `venue_permissions` rows for this member. */
  overrides?: Partial<Record<PermissionKey, PermissionOverride>> | null;
}

/**
 * Merge explicit rows with RPC effective values, then role defaults. Explicit
 * metadata is retained so the UI can explain whether a value is a role default,
 * an explicit grant or an explicit revocation.
 */
export function mergePermissions(input: MergePermissionsInput): PermissionMap {
  const role = normalizeVenueRole(input.role);
  const owner = role === 'owner';
  const defaults = defaultPermissionsForRole(role);
  const rpcEffective = input.rpcEffective ?? null;
  const overrides = input.overrides ?? null;

  return PERMISSION_KEYS.reduce(
    (map, key) => {
      const explicit = overrides?.[key] ?? null;

      if (owner) {
        map[key] = {
          effective: true,
          defaultGranted: true,
          source: 'owner',
          explicit: null,
        };
        return map;
      }

      const fromRpc =
        input.rpcAvailable && typeof rpcEffective?.[key] === 'boolean'
          ? rpcEffective[key]
          : null;
      const effective = fromRpc ?? explicit?.granted ?? defaults[key];
      const source: PermissionSource = explicit
        ? explicit.granted
          ? 'explicit-grant'
          : 'explicit-revoke'
        : 'role-default';

      map[key] = {
        effective,
        defaultGranted: defaults[key],
        source,
        explicit,
      };
      return map;
    },
    {} as PermissionMap
  );
}

export function countGrantedPermissions(permissions: PermissionMap): number {
  return PERMISSION_KEYS.filter((key) => permissions[key].effective).length;
}

export function permissionSourceLabel(source: PermissionSource): string {
  if (source === 'owner') return 'Owner · always on';
  if (source === 'explicit-grant') return 'Explicit grant';
  if (source === 'explicit-revoke') return 'Explicit revoke';
  return 'Role default';
}

/** Only these two grants are owner-only for a bookings_only teammate. */
export function isOwnerOnlyForBookingsOnly(
  permission: PermissionKey,
  targetRole: unknown
): boolean {
  return (
    targetRole === 'bookings_only' &&
    (permission === 'refund' || permission === 'manage_staff')
  );
}

export interface PermissionToggleInput {
  viewerRole: VenueRole | null;
  targetRole: VenueRole | null;
  targetIsOwner: boolean;
  rpcAvailable: boolean;
  permission: PermissionKey;
  nextGranted: boolean;
}

/**
 * The client-side explanation for a disabled switch. The server action and the
 * database RPC repeat these checks; this only keeps the UI honest.
 */
export function permissionToggleBlockReason(input: PermissionToggleInput): string | null {
  if (input.viewerRole !== 'owner' && input.viewerRole !== 'manager') {
    return 'Only owners and managers can change permissions.';
  }
  if (!input.rpcAvailable) {
    return 'The permission service is unavailable. Reload once the owner-operations migration is applied.';
  }
  if (!input.targetRole) {
    return 'This person is not an active member of this venue.';
  }
  if (input.targetIsOwner || input.targetRole === 'owner') {
    return 'The venue owner always has every permission and cannot be changed here.';
  }
  if (input.viewerRole === 'manager' && input.targetRole === 'manager') {
    return 'Only an owner can change manager permissions.';
  }
  if (
    input.viewerRole === 'manager' &&
    input.nextGranted &&
    isOwnerOnlyForBookingsOnly(input.permission, input.targetRole)
  ) {
    return 'Only an owner can grant refund or manage-staff access to a bookings-only teammate.';
  }
  return null;
}

export interface RemoveMemberInput {
  viewerRole: VenueRole | null;
  targetRole: VenueRole | null;
  targetIsPrimaryOwner: boolean;
  isSelf: boolean;
  ownerCount: number;
  hasMembership: boolean;
}

/**
 * The UI mirror of the membership guard. The server action repeats it and the
 * database trigger remains the final authority (including last-owner).
 */
export function removeMemberBlockReason(input: RemoveMemberInput): string | null {
  if (!input.hasMembership) {
    return 'This owner is recorded on the venue itself, not as a removable membership.';
  }
  if (input.isSelf) {
    return 'You cannot remove your own access from this screen.';
  }
  if (input.viewerRole !== 'owner' && input.viewerRole !== 'manager') {
    return 'Only owners and managers can remove team members.';
  }
  if (!input.targetRole) {
    return 'This person is not a member of this venue.';
  }
  if (input.targetIsPrimaryOwner) {
    return 'The primary owner is set on the venue record. Ownership transfer is not available on this screen.';
  }
  if (input.targetRole === 'owner') {
    if (input.viewerRole !== 'owner') {
      return 'Only an owner can remove another owner.';
    }
    if (input.ownerCount <= 1) {
      return 'At least one owner must remain. Another owner membership must exist before this one can be removed.';
    }
    return null;
  }
  if (
    input.viewerRole === 'manager' &&
    input.targetRole !== 'staff' &&
    input.targetRole !== 'bookings_only'
  ) {
    return 'Managers can remove operational staff only.';
  }
  return null;
}

export type InvitationDisplayState = 'pending' | 'accepted' | 'expired' | 'revoked' | 'unknown';

export function invitationDisplayState(
  status: unknown,
  expiresAt: unknown,
  now: Date = new Date()
): InvitationDisplayState {
  const raw = typeof status === 'string' ? status.toLowerCase() : '';
  if (raw === 'accepted') return 'accepted';
  if (raw === 'revoked') return 'revoked';
  if (raw === 'expired') return 'expired';
  if (raw !== 'pending') return 'unknown';

  const expiry =
    expiresAt instanceof Date ? expiresAt : new Date(typeof expiresAt === 'string' ? expiresAt : '');
  if (Number.isNaN(expiry.getTime())) return 'unknown';
  if (expiry.getTime() <= now.getTime()) return 'expired';
  return 'pending';
}

export function invitationStateLabel(state: InvitationDisplayState): string {
  if (state === 'pending') return 'Pending';
  if (state === 'accepted') return 'Accepted';
  if (state === 'expired') return 'Expired';
  if (state === 'revoked') return 'Revoked';
  return 'Unknown';
}

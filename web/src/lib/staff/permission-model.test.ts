import { describe, expect, it } from 'vitest';
import {
  PERMISSIONS,
  PERMISSIONS_BY_GROUP,
  PERMISSION_KEYS,
  countGrantedPermissions,
  defaultPermissionsForRole,
  invitationDisplayState,
  invitationStateLabel,
  isOwnerOnlyForBookingsOnly,
  isPermissionKey,
  isStaffModuleMissing,
  mergePermissions,
  normalizeVenueRole,
  permissionSourceLabel,
  permissionToggleBlockReason,
  removeMemberBlockReason,
  roleRank,
  type PermissionKey,
} from '@/components/owner/staff/permission-model';

const ALL_TRUE = Object.fromEntries(
  PERMISSION_KEYS.map((key) => [key, true])
) as Record<PermissionKey, boolean>;

describe('permission catalog', () => {
  it('defines exactly the 14 permission keys from the owner-operations migration', () => {
    expect(PERMISSION_KEYS).toHaveLength(14);
    expect(new Set(PERMISSION_KEYS).size).toBe(14);
    expect(PERMISSIONS).toHaveLength(14);
    expect(new Set(PERMISSIONS.map((permission) => permission.key))).toEqual(
      new Set(PERMISSION_KEYS)
    );
  });

  it('puts every permission in exactly one rendered group', () => {
    const grouped = PERMISSIONS_BY_GROUP.flatMap(({ permissions }) =>
      permissions.map((permission) => permission.key)
    );
    expect(grouped).toHaveLength(14);
    expect(new Set(grouped)).toEqual(new Set(PERMISSION_KEYS));
  });

  it('recognises only known keys and roles', () => {
    expect(isPermissionKey('refund')).toBe(true);
    expect(isPermissionKey('delete_venue')).toBe(false);
    expect(normalizeVenueRole('bookings_only')).toBe('bookings_only');
    expect(normalizeVenueRole('admin')).toBeNull();
    expect(roleRank('owner')).toBeLessThan(roleRank('manager'));
    expect(roleRank('manager')).toBeLessThan(roleRank('staff'));
    expect(roleRank('staff')).toBeLessThan(roleRank('bookings_only'));
  });
});

describe('role defaults', () => {
  it('gives owners and managers all 14 permissions by default', () => {
    expect(defaultPermissionsForRole('owner')).toEqual(ALL_TRUE);
    expect(defaultPermissionsForRole('manager')).toEqual(ALL_TRUE);
  });

  it('gives bookings_only exactly the four operational defaults', () => {
    const defaults = defaultPermissionsForRole('bookings_only');
    expect(PERMISSION_KEYS.filter((key) => defaults[key])).toEqual([
      'view_bookings',
      'manage_bookings',
      'mark_collected',
      'check_in',
    ]);
  });

  it('gives staff and unknown roles no defaults', () => {
    expect(Object.values(defaultPermissionsForRole('staff')).some(Boolean)).toBe(false);
    expect(Object.values(defaultPermissionsForRole('nonsense')).some(Boolean)).toBe(false);
  });
});

describe('mergePermissions', () => {
  it('keeps owner access immutable and all-on even when an override says revoked', () => {
    const merged = mergePermissions({
      role: 'owner',
      rpcAvailable: true,
      rpcEffective: ALL_TRUE,
      overrides: {
        refund: { granted: false, updated_at: '2026-11-01T10:00:00.000Z' },
      },
    });

    expect(merged.refund.effective).toBe(true);
    expect(merged.refund.source).toBe('owner');
    expect(merged.refund.explicit).toBeNull();
  });

  it('marks explicit grants and revocations over role defaults', () => {
    const merged = mergePermissions({
      role: 'staff',
      rpcAvailable: true,
      rpcEffective: { ...Object.fromEntries(PERMISSION_KEYS.map((key) => [key, false])), view_finance: true },
      overrides: {
        view_finance: { granted: true, updated_at: '2026-11-01T10:00:00.000Z' },
      },
    });

    expect(merged.view_finance.effective).toBe(true);
    expect(merged.view_finance.defaultGranted).toBe(false);
    expect(merged.view_finance.source).toBe('explicit-grant');
    expect(merged.refund.effective).toBe(false);
    expect(merged.refund.source).toBe('role-default');
  });

  it('marks an explicit revocation of a manager default', () => {
    const merged = mergePermissions({
      role: 'manager',
      rpcAvailable: true,
      rpcEffective: { ...ALL_TRUE, refund: false },
      overrides: {
        refund: { granted: false, updated_at: '2026-11-01T10:00:00.000Z' },
      },
    });

    expect(merged.refund.effective).toBe(false);
    expect(merged.refund.defaultGranted).toBe(true);
    expect(merged.refund.source).toBe('explicit-revoke');
  });

  it('prefers the RPC effective value when no override metadata is available', () => {
    const merged = mergePermissions({
      role: 'bookings_only',
      rpcAvailable: true,
      rpcEffective: { ...Object.fromEntries(PERMISSION_KEYS.map((key) => [key, false])), view_finance: true },
    });

    expect(merged.view_finance.effective).toBe(true);
    expect(merged.view_finance.source).toBe('role-default');
  });

  it('falls back to role defaults plus readable overrides when the RPC is unavailable', () => {
    const merged = mergePermissions({
      role: 'bookings_only',
      rpcAvailable: false,
      rpcEffective: null,
      overrides: {
        manage_website: { granted: true },
        view_bookings: { granted: false },
      },
    });

    expect(merged.view_bookings.effective).toBe(false);
    expect(merged.view_bookings.source).toBe('explicit-revoke');
    expect(merged.manage_website.effective).toBe(true);
    expect(merged.manage_website.source).toBe('explicit-grant');
    expect(merged.refund.effective).toBe(false);
    expect(merged.refund.source).toBe('role-default');
  });

  it('counts effective permissions and labels sources without relying on colour', () => {
    const merged = mergePermissions({
      role: 'bookings_only',
      rpcAvailable: true,
      rpcEffective: Object.fromEntries(PERMISSION_KEYS.map((key) => [key, false])) as Record<
        string,
        boolean
      >,
    });

    expect(countGrantedPermissions(merged)).toBe(0);
    expect(permissionSourceLabel('role-default')).toBe('Role default');
    expect(permissionSourceLabel('explicit-grant')).toBe('Explicit grant');
    expect(permissionSourceLabel('explicit-revoke')).toBe('Explicit revoke');
    expect(permissionSourceLabel('owner')).toContain('always');
  });
});

describe('permission toggle guards', () => {
  const base = {
    viewerRole: 'manager' as const,
    targetRole: 'staff' as const,
    targetIsOwner: false,
    rpcAvailable: true,
    permission: 'view_bookings' as const,
    nextGranted: true,
  };

  it('allows an owner to change a manager or operational member', () => {
    expect(
      permissionToggleBlockReason({
        ...base,
        viewerRole: 'owner',
        targetRole: 'manager',
      })
    ).toBeNull();
    expect(
      permissionToggleBlockReason({
        ...base,
        viewerRole: 'owner',
        targetRole: 'bookings_only',
        permission: 'refund',
      })
    ).toBeNull();
  });

  it('blocks managers from editing owners and other managers', () => {
    expect(
      permissionToggleBlockReason({
        ...base,
        targetRole: 'owner',
        targetIsOwner: true,
      })
    ).toMatch(/owner always has every permission/i);
    expect(
      permissionToggleBlockReason({
        ...base,
        targetRole: 'manager',
      })
    ).toMatch(/Only an owner/i);
  });

  it('blocks a manager from granting owner-only keys to bookings_only but allows revoking them', () => {
    expect(
      permissionToggleBlockReason({
        ...base,
        targetRole: 'bookings_only',
        permission: 'refund',
        nextGranted: true,
      })
    ).toMatch(/Only an owner/i);
    expect(
      permissionToggleBlockReason({
        ...base,
        targetRole: 'bookings_only',
        permission: 'refund',
        nextGranted: false,
      })
    ).toBeNull();
    expect(isOwnerOnlyForBookingsOnly('manage_staff', 'bookings_only')).toBe(true);
    expect(isOwnerOnlyForBookingsOnly('manage_staff', 'staff')).toBe(false);
  });

  it('blocks non-managers, missing members and environments without the RPC', () => {
    expect(
      permissionToggleBlockReason({
        ...base,
        viewerRole: 'staff',
      })
    ).toMatch(/Only owners and managers/i);
    expect(
      permissionToggleBlockReason({
        ...base,
        targetRole: null,
      })
    ).toMatch(/not an active member/i);
    expect(
      permissionToggleBlockReason({
        ...base,
        rpcAvailable: false,
      })
    ).toMatch(/permission service is unavailable/i);
  });
});

describe('member removal guards', () => {
  const base = {
    viewerRole: 'owner' as const,
    targetRole: 'staff' as const,
    targetIsPrimaryOwner: false,
    isSelf: false,
    ownerCount: 2,
    hasMembership: true,
  };

  it('lets owners remove operational members and co-owners while a co-owner remains', () => {
    expect(removeMemberBlockReason(base)).toBeNull();
    expect(
      removeMemberBlockReason({
        ...base,
        targetRole: 'owner',
        ownerCount: 2,
      })
    ).toBeNull();
    expect(
      removeMemberBlockReason({
        ...base,
        targetRole: 'manager',
      })
    ).toBeNull();
  });

  it('lets managers remove operational staff only', () => {
    expect(
      removeMemberBlockReason({
        ...base,
        viewerRole: 'manager',
        targetRole: 'staff',
      })
    ).toBeNull();
    expect(
      removeMemberBlockReason({
        ...base,
        viewerRole: 'manager',
        targetRole: 'bookings_only',
      })
    ).toBeNull();
    expect(
      removeMemberBlockReason({
        ...base,
        viewerRole: 'manager',
        targetRole: 'manager',
      })
    ).toMatch(/operational staff only/i);
    expect(
      removeMemberBlockReason({
        ...base,
        viewerRole: 'manager',
        targetRole: 'owner',
      })
    ).toMatch(/Only an owner/i);
  });

  it('explains last-owner and primary-owner protection', () => {
    expect(
      removeMemberBlockReason({
        ...base,
        targetRole: 'owner',
        ownerCount: 1,
      })
    ).toMatch(/At least one owner must remain/i);
    expect(
      removeMemberBlockReason({
        ...base,
        targetIsPrimaryOwner: true,
      })
    ).toMatch(/primary owner/i);
  });

  it('blocks self-removal, non-members and owners without a membership row', () => {
    expect(removeMemberBlockReason({ ...base, isSelf: true })).toMatch(/your own access/i);
    expect(removeMemberBlockReason({ ...base, targetRole: null })).toMatch(/not a member/i);
    expect(removeMemberBlockReason({ ...base, hasMembership: false })).toMatch(
      /not as a removable membership/i
    );
    expect(
      removeMemberBlockReason({
        ...base,
        viewerRole: 'staff',
      })
    ).toMatch(/Only owners and managers/i);
  });
});

describe('invitation state', () => {
  const now = new Date('2026-11-01T12:00:00.000Z');

  it('classifies pending, expired, accepted and revoked invitations', () => {
    expect(invitationDisplayState('pending', '2026-11-05T12:00:00.000Z', now)).toBe('pending');
    expect(invitationDisplayState('pending', '2026-10-01T12:00:00.000Z', now)).toBe('expired');
    expect(invitationDisplayState('expired', '2026-11-05T12:00:00.000Z', now)).toBe('expired');
    expect(invitationDisplayState('accepted', null, now)).toBe('accepted');
    expect(invitationDisplayState('revoked', null, now)).toBe('revoked');
    expect(invitationDisplayState('something_else', null, now)).toBe('unknown');
    expect(invitationDisplayState('pending', 'not-a-date', now)).toBe('unknown');
    expect(invitationStateLabel('pending')).toBe('Pending');
    expect(invitationStateLabel('expired')).toBe('Expired');
    expect(invitationStateLabel('revoked')).toBe('Revoked');
  });
});

describe('module availability helper', () => {
  it('detects missing migrations/functions but not ordinary errors', () => {
    expect(isStaffModuleMissing({ code: 'PGRST202' })).toBe(true);
    expect(isStaffModuleMissing({ code: '42P01' })).toBe(true);
    expect(isStaffModuleMissing({ code: '42883' })).toBe(true);
    expect(isStaffModuleMissing({ message: 'Could not find the function public.list_staff_permissions' })).toBe(true);
    expect(isStaffModuleMissing({ code: '42501', message: 'permission denied' })).toBe(false);
    expect(isStaffModuleMissing(null)).toBe(false);
  });
});

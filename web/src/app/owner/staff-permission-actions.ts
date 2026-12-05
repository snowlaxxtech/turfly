'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { inviteStaff } from '@/app/owner/venue-actions';
import { supabaseServerActionClient, type SupabaseClient } from '@/lib/supabase/clients';
import {
  PERMISSION_KEYS,
  isStaffModuleMissing,
  normalizeVenueRole,
  permissionToggleBlockReason,
  type VenueRole,
} from '@/components/owner/staff/permission-model';

const venueIdSchema = z.string().uuid();
const userIdSchema = z.string().uuid();
const invitationIdSchema = z.string().uuid();
const invitationRoleSchema = z.enum(['manager', 'staff', 'bookings_only']);
const permissionSchema = z.enum([...PERMISSION_KEYS]);

const setPermissionInputSchema = z
  .object({
    venueId: venueIdSchema,
    userId: userIdSchema,
    permission: permissionSchema,
    granted: z.boolean(),
  })
  .strict();

const removeMemberInputSchema = z
  .object({
    venueId: venueIdSchema,
    userId: userIdSchema,
  })
  .strict();

const revokeInvitationInputSchema = z
  .object({
    venueId: venueIdSchema,
    invitationId: invitationIdSchema,
  })
  .strict();

const inviteInputSchema = z
  .object({
    venue_id: venueIdSchema,
    email: z.string().trim().toLowerCase().email().max(254),
    role: invitationRoleSchema,
  })
  .strict();

export type StaffActionFailure = { ok: false; error: string; warning?: string };
export type SetStaffPermissionResult =
  | { ok: true; effective: boolean }
  | StaffActionFailure;
export type RemoveStaffMemberResult =
  | { ok: true; warning?: string }
  | StaffActionFailure;
export type RevokeInvitationResult = { ok: true } | StaffActionFailure;
export type InviteStaffActionResult = {
  ok?: boolean;
  error?: string;
  warning?: string;
  invite_link?: string;
  emailed?: boolean;
  email_configured?: boolean;
  email_error?: string;
};

interface StaffActor {
  userId: string;
  role: VenueRole;
  venue: { owner_user_id: string | null };
}

type ActorResult =
  | { ok: true; actor: StaffActor; supabase: SupabaseClient }
  | StaffActionFailure;

function mapPermissionError(message: string): string {
  if (isStaffModuleMissing({ message })) {
    return 'The staff permission service is not available in this environment. Apply the owner-operations migration and retry.';
  }
  if (message.includes('owner_permission_immutable')) {
    return 'Owner permissions are fixed and cannot be changed.';
  }
  if (message.includes('owner_required')) {
    return 'Only an owner can grant refund or manage-staff access to a bookings-only teammate.';
  }
  if (message.includes('target_not_member')) {
    return 'That person is not an active member of this venue.';
  }
  if (message.includes('not_authenticated')) {
    return 'Please sign in again.';
  }
  if (message.includes('not_authorized')) {
    return 'Only owners and managers can change staff permissions.';
  }
  if (message.includes('invalid_permission')) {
    return 'That permission key is not recognised.';
  }
  if (message.includes('venue_not_found')) {
    return 'This venue is no longer available.';
  }
  return 'The permission change could not be saved. Try again.';
}

function mapMembershipError(message: string): string {
  if (message.includes('last_owner_forbidden')) {
    return 'At least one owner must remain. Another owner membership must exist before this one can be removed.';
  }
  if (message.includes('owner_grant_forbidden') || message.includes('not_authorized')) {
    return 'Your role cannot remove this team member.';
  }
  if (message.includes('not_authenticated')) {
    return 'Please sign in again.';
  }
  return 'This person could not be removed. Their access has not changed.';
}

async function requireStaffManager(
  supabase: SupabaseClient,
  venueId: string
): Promise<ActorResult> {
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth?.user) {
    return { ok: false, error: 'Please sign in again.' };
  }

  const [venueResult, membershipResult] = await Promise.all([
    supabase
      .from('venues')
      .select('owner_user_id')
      .eq('id', venueId)
      .maybeSingle(),
    supabase
      .from('venue_members')
      .select('role')
      .eq('venue_id', venueId)
      .eq('user_id', auth.user.id)
      .maybeSingle(),
  ]);

  if (venueResult.error || !venueResult.data) {
    return { ok: false, error: 'This venue is not available.' };
  }

  const venue = venueResult.data as { owner_user_id: string | null };
  const isOwner = venue.owner_user_id === auth.user.id;
  const role = isOwner ? 'owner' : normalizeVenueRole((membershipResult.data as { role?: string } | null)?.role);

  if (role !== 'owner' && role !== 'manager') {
    return { ok: false, error: 'Only owners and managers can manage staff.' };
  }

  return {
    ok: true,
    actor: { userId: auth.user.id, role, venue },
    supabase,
  };
}

/**
 * Toggle one permission through `set_staff_permission`.
 *
 * The venue id, target id and permission are re-validated against the caller's
 * membership and the target's membership before the RPC is called. Role/owner
 * checks are never trusted from the browser.
 */
export async function setStaffPermissionAction(
  input: unknown
): Promise<SetStaffPermissionResult> {
  const parsed = setPermissionInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: 'Invalid permission request.' };
  }

  const { venueId, userId, permission, granted } = parsed.data;
  const supabase = await supabaseServerActionClient();
  const actorResult = await requireStaffManager(supabase, venueId);
  if (!actorResult.ok) return actorResult;

  const { actor } = actorResult;
  const targetIsOwner = userId === actor.venue.owner_user_id;
  if (targetIsOwner) {
    return {
      ok: false,
      error: 'The venue owner always has every permission and cannot be changed here.',
    };
  }

  const { data: target, error: targetError } = await supabase
    .from('venue_members')
    .select('role')
    .eq('venue_id', venueId)
    .eq('user_id', userId)
    .maybeSingle();

  if (targetError || !target) {
    return { ok: false, error: 'That person is not an active member of this venue.' };
  }

  const targetRole = normalizeVenueRole((target as { role?: string }).role);
  const blockReason = permissionToggleBlockReason({
    viewerRole: actor.role,
    targetRole,
    targetIsOwner,
    rpcAvailable: true,
    permission,
    nextGranted: granted,
  });
  if (blockReason) {
    return { ok: false, error: blockReason };
  }

  const { data, error } = await supabase.rpc('set_staff_permission', {
    p_venue_id: venueId,
    p_user_id: userId,
    p_permission: permission,
    p_granted: granted,
  });

  if (error) {
    return { ok: false, error: mapPermissionError(error.message || '') };
  }

  const result = (data || {}) as { effective?: unknown; granted?: unknown };
  const effective =
    typeof result.effective === 'boolean'
      ? result.effective
      : typeof result.granted === 'boolean'
        ? result.granted
        : granted;

  revalidatePath(`/owner/venues/${venueId}/staff`);
  return { ok: true, effective };
}

/**
 * Remove a team member. Managers may remove operational staff only; owners may
 * remove co-owners while at least one owner membership remains. The primary
 * owner is fixed on the venue record and is not removable here.
 */
export async function removeStaffMemberAction(
  input: unknown
): Promise<RemoveStaffMemberResult> {
  const parsed = removeMemberInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: 'Invalid team member request.' };
  }

  const { venueId, userId } = parsed.data;
  const supabase = await supabaseServerActionClient();
  const actorResult = await requireStaffManager(supabase, venueId);
  if (!actorResult.ok) return actorResult;

  const { actor } = actorResult;
  if (userId === actor.userId) {
    return { ok: false, error: 'You cannot remove your own access from this screen.' };
  }
  if (userId === actor.venue.owner_user_id) {
    return {
      ok: false,
      error:
        'The primary owner is set on the venue record. Ownership transfer is not available on this screen.',
    };
  }

  const { data: target, error: targetError } = await supabase
    .from('venue_members')
    .select('role')
    .eq('venue_id', venueId)
    .eq('user_id', userId)
    .maybeSingle();

  if (targetError || !target) {
    return { ok: false, error: 'That person is not an active member of this venue.' };
  }

  const targetRole = normalizeVenueRole((target as { role?: string }).role);
  if (!targetRole) {
    return { ok: false, error: 'That member has an unknown role and cannot be removed here.' };
  }

  const { data: ownerRows, count: ownerCount, error: ownerError } = await supabase
    .from('venue_members')
    .select('user_id', { count: 'exact' })
    .eq('venue_id', venueId)
    .eq('role', 'owner');

  if (ownerError) {
    return { ok: false, error: 'The owner roster could not be checked. No access was removed.' };
  }

  const resolvedOwnerCount =
    typeof ownerCount === 'number' ? ownerCount : Array.isArray(ownerRows) ? ownerRows.length : 0;

  if (targetRole === 'owner') {
    if (actor.role !== 'owner') {
      return { ok: false, error: 'Only an owner can remove another owner.' };
    }
    if (resolvedOwnerCount <= 1) {
      return {
        ok: false,
        error:
          'At least one owner must remain. Another owner membership must exist before this one can be removed.',
      };
    }
  } else if (
    actor.role === 'manager' &&
    targetRole !== 'staff' &&
    targetRole !== 'bookings_only'
  ) {
    return { ok: false, error: 'Managers can remove operational staff only.' };
  }

  const { data: deletedRows, error: deleteError } = await supabase
    .from('venue_members')
    .delete()
    .eq('venue_id', venueId)
    .eq('user_id', userId)
    .select('user_id');

  if (deleteError) {
    return { ok: false, error: mapMembershipError(deleteError.message || '') };
  }
  if (!Array.isArray(deletedRows) || deletedRows.length === 0) {
    return {
      ok: false,
      error: 'The membership was not removed. It may have changed already; refresh and try again.',
    };
  }

  // A re-invited member must not inherit stale explicit grants/revocations.
  const { error: cleanupError } = await supabase
    .from('venue_permissions')
    .delete()
    .eq('venue_id', venueId)
    .eq('user_id', userId);

  revalidatePath(`/owner/venues/${venueId}/staff`);

  if (cleanupError && !isStaffModuleMissing(cleanupError)) {
    return {
      ok: true,
      warning:
        'Access was removed, but saved permission overrides could not be cleared. Contact support before re-inviting this person.',
    };
  }

  return { ok: true };
}

/**
 * Revoke a pending invitation. The invitation must belong to this venue; an
 * accepted invitation is managed by removing the member instead.
 */
export async function revokeStaffInvitationAction(
  input: unknown
): Promise<RevokeInvitationResult> {
  const parsed = revokeInvitationInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: 'Invalid invitation request.' };
  }

  const { venueId, invitationId } = parsed.data;
  const supabase = await supabaseServerActionClient();
  const actorResult = await requireStaffManager(supabase, venueId);
  if (!actorResult.ok) return actorResult;

  const { data: invitation, error: invitationError } = await supabase
    .from('staff_invitations')
    .select('id, status')
    .eq('id', invitationId)
    .eq('venue_id', venueId)
    .maybeSingle();

  if (invitationError || !invitation) {
    return { ok: false, error: 'That invitation could not be found for this venue.' };
  }

  const status = (invitation as { status?: string }).status;
  if (status === 'accepted') {
    return {
      ok: false,
      error: 'This invitation was already accepted. Remove the member from the team instead.',
    };
  }
  if (status === 'revoked') {
    return { ok: false, error: 'This invitation is already revoked.' };
  }

  const { data: updatedRows, error: updateError } = await supabase
    .from('staff_invitations')
    .update({ status: 'revoked' })
    .eq('id', invitationId)
    .eq('venue_id', venueId)
    .in('status', ['pending', 'expired'])
    .select('id');

  if (updateError) {
    return {
      ok: false,
      error: 'The invitation could not be revoked. Its link may still be active; try again.',
    };
  }
  if (!Array.isArray(updatedRows) || updatedRows.length === 0) {
    return {
      ok: false,
      error: 'The invitation changed before it could be revoked. Refresh and check its state.',
    };
  }

  revalidatePath(`/owner/venues/${venueId}/staff`);
  return { ok: true };
}

/**
 * Reuse the existing invitation/token/email mechanism, but enforce the
 * owner/manager check before calling it. The email action itself is still
 * protected by RLS, so a direct caller cannot bypass the membership policy.
 */
export async function inviteStaffMember(
  _prev: unknown,
  formData: FormData
): Promise<InviteStaffActionResult> {
  const parsed = inviteInputSchema.safeParse({
    venue_id: String(formData.get('venue_id') || ''),
    email: String(formData.get('email') || ''),
    role: String(formData.get('role') || ''),
  });

  if (!parsed.success) {
    return { error: 'Enter a valid email address and choose a role.' };
  }

  const supabase = await supabaseServerActionClient();
  const actorResult = await requireStaffManager(supabase, parsed.data.venue_id);
  if (!actorResult.ok) return { error: actorResult.error };

  const safeFormData = new FormData();
  safeFormData.set('venue_id', parsed.data.venue_id);
  safeFormData.set('email', parsed.data.email);
  safeFormData.set('role', parsed.data.role);

  let result: InviteStaffActionResult;
  try {
    result = (await inviteStaff(null, safeFormData)) as InviteStaffActionResult;
  } catch {
    return { error: 'The invitation could not be saved. Please try again.' };
  }
  if (result?.error) {
    return { error: 'The invitation could not be saved. Check the email address and try again.' };
  }

  // Return only the fields the form needs. Provider error details stay server-side.
  return {
    ok: result.ok,
    invite_link: result.invite_link,
    emailed: result.emailed,
    email_configured: result.email_configured,
  };
}

'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { supabaseServerActionClient } from '@/lib/supabase/clients';
import {
  checkInErrorCode,
  mapCheckInError,
  normalizeCheckInToken,
  parseCheckInRpcResult,
  toCheckInReceipt,
  type CheckInReceipt,
} from '@/lib/check-in/check-in';

const venueIdSchema = z.string().uuid();

export type CheckInSubmitStatus = 'idle' | 'success' | 'duplicate' | 'wrong_venue' | 'error';

export interface CheckInSubmitResult {
  status: CheckInSubmitStatus;
  code?: string;
  message?: string;
  receipt?: CheckInReceipt;
  venueName?: string | null;
}

function errorResult(code: string, message?: string): CheckInSubmitResult {
  return {
    status: 'error',
    code,
    message: message ?? mapCheckInError(code),
  };
}

/**
 * Owner/staff check-in entry point.
 *
 * Security:
 * - The venue is re-checked against the caller's owned venues and memberships.
 * - `has_venue_permission('check_in')` is re-checked before the RPC.
 * - The database RPC still performs the authoritative venue/permission/window
 *   checks and is idempotent for duplicate scans.
 * - The raw token is never returned, echoed in a message or logged.
 */
export async function submitCheckIn(
  _prev: unknown,
  formData: FormData
): Promise<CheckInSubmitResult> {
  try {
    const venueId = venueIdSchema.safeParse(String(formData.get('venue_id') ?? ''));
    if (!venueId.success) return errorResult('invalid_venue');

    const token = normalizeCheckInToken(String(formData.get('token') ?? ''));
    if (!token) return errorResult('invalid_token');

    const supabase = await supabaseServerActionClient();
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth?.user) return errorResult('not_authenticated');

    // Defence in depth: never trust the venue id supplied by the form. The RPC
    // repeats this, but rejecting before the write avoids side effects for
    // venues the caller cannot see.
    const [ownedVenue, membership] = await Promise.all([
      supabase
        .from('venues')
        .select('id')
        .eq('id', venueId.data)
        .eq('owner_user_id', auth.user.id)
        .maybeSingle(),
      supabase
        .from('venue_members')
        .select('role')
        .eq('venue_id', venueId.data)
        .eq('user_id', auth.user.id)
        .maybeSingle(),
    ]);

    if (!ownedVenue.data && !membership.data) return errorResult('not_authorized');

    const permission = await supabase.rpc('has_venue_permission', {
      p_venue_id: venueId.data,
      p_permission: 'check_in',
    });
    if (permission.error) {
      return errorResult(checkInErrorCode(permission.error.message));
    }
    if (permission.data !== true) return errorResult('permission_denied');

    const checkedIn = await supabase.rpc('check_in_booking', { p_token: token });
    if (checkedIn.error) {
      return errorResult(checkInErrorCode(checkedIn.error.message));
    }

    const parsed = parseCheckInRpcResult(checkedIn.data);
    if (!parsed) return errorResult('invalid_response');

    const receipt = toCheckInReceipt(parsed);
    revalidatePath('/owner/check-in');

    // A pass may belong to another venue the caller also staffs. The database
    // has already recorded the check-in at the pass's real venue; report that
    // honestly instead of pretending the selected venue changed.
    if (parsed.venueId !== venueId.data) {
      const { data: passVenue } = await supabase
        .from('venues')
        .select('name')
        .eq('id', parsed.venueId)
        .maybeSingle();
      const venueName = (passVenue as { name?: string } | null)?.name ?? null;
      return {
        status: 'wrong_venue',
        code: 'wrong_venue',
        message: venueName
          ? `This pass belongs to ${venueName}. Check-in was recorded there; switch venue to see the booking.`
          : 'This pass belongs to another venue. Check-in was recorded at that venue.',
        receipt,
        venueName,
      };
    }

    return {
      status: parsed.duplicate ? 'duplicate' : 'success',
      receipt,
    };
  } catch {
    // Never surface raw errors, tokens or database details to the browser.
    return errorResult('network_error');
  }
}

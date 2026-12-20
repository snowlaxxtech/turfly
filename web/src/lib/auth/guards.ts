import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { safeRedirectPath } from '@/lib/url-safety';

export interface SessionUser {
  id: string;
  email: string;
  full_name: string;
  phone: string;
}

export interface GuardContext {
  user: SessionUser | null;
  isPlatformAdmin: boolean;
  /** venue memberships: venue_id -> role */
  memberships: { venue_id: string; role: string }[];
  /** false only when an owner account exists and is suspended/disabled */
  ownerActive: boolean;
}

export const getGuardContext = cache(async (): Promise<GuardContext> => {
  const empty: GuardContext = { user: null, isPlatformAdmin: false, memberships: [], ownerActive: true };
  try {
    const cookieStore = await cookies();
    const hasSupabaseAuthCookie = cookieStore
      .getAll()
      .some((cookie) => cookie.name.startsWith('sb-'));
    if (!hasSupabaseAuthCookie) return empty;

    const supabase = await supabaseServerReadClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data?.user) return empty;
    const userId = data.user.id;

    const [profileRes, adminRes, memberRes, ownerRes] = await Promise.all([
      supabase.from('profiles').select('full_name, phone').eq('id', userId).maybeSingle(),
      supabase.from('platform_roles').select('role').eq('user_id', userId),
      supabase.from('venue_members').select('venue_id, role').eq('user_id', userId),
      supabase.from('owner_accounts').select('status').eq('user_id', userId).maybeSingle(),
    ]);

    return {
      user: {
        id: userId,
        email: data.user.email || '',
        full_name: (profileRes.data?.full_name as string | undefined) || 'BookTurfly User',
        phone: (profileRes.data?.phone as string | undefined) || '',
      },
      isPlatformAdmin: Boolean(adminRes.data?.some((r: any) => r.role === 'platform_admin')),
      memberships: ((memberRes.data as any[]) || []).map((m) => ({ venue_id: m.venue_id, role: m.role })),
      ownerActive: !(ownerRes.data as any)?.status || (ownerRes.data as any).status === 'active',
    };
  } catch {
    return empty;
  }
});

export async function requireUser(nextPath = '/account'): Promise<SessionUser> {
  const ctx = await getGuardContext();
  if (!ctx.user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  return ctx.user;
}

export async function requireVenueAccess(
  venueId: string,
  nextPath: string
): Promise<{ user: SessionUser; role: string; memberships: GuardContext['memberships'] }> {
  const ctx = await getGuardContext();
  if (!ctx.user) redirect(`/owner/login?next=${encodeURIComponent(nextPath)}`);
  if (!ctx.ownerActive) redirect('/owner/login?error=account_suspended');
  const membership = ctx.memberships.find((m) => m.venue_id === venueId);
  if (!membership) redirect('/owner/dashboard?error=access_denied');
  return { user: ctx.user, role: membership.role, memberships: ctx.memberships };
}

const AUTH_ENTRY_PATHS = ['/login', '/signup', '/owner/login', '/owner/signup', '/owner/register', '/auth/login', '/auth/signup'];

/**
 * Resolve the safest post-auth destination for a signed-in user across
 * player, owner, and platform-admin roles without ever creating redirect loops.
 */
export function resolveAuthenticatedHome(input: {
  isPlatformAdmin: boolean;
  membershipsCount: number;
  surface: 'player' | 'owner';
  requestedNext?: string | null;
}): string {
  const defaultDest =
    input.surface === 'owner'
      ? input.isPlatformAdmin && input.membershipsCount === 0
        ? '/platform-admin/overview'
        : input.membershipsCount > 0
          ? '/owner/dashboard'
          : '/owner/onboarding'
      : '/account/upcoming';

  if (!input.requestedNext) return defaultDest;
  const candidate = safeRedirectPath(input.requestedNext, '');
  if (!candidate) return defaultDest;
  const candidatePath = candidate.split(/[?#]/, 1)[0] || '';
  if (AUTH_ENTRY_PATHS.includes(candidatePath)) return defaultDest;
  return candidate;
}

export async function requireOwner(
  nextPath = '/owner/dashboard'
): Promise<{ user: SessionUser; memberships: GuardContext['memberships']; isPlatformAdmin: boolean }> {
  const ctx = await getGuardContext();
  if (!ctx.user) redirect(`/owner/login?next=${encodeURIComponent(nextPath)}`);
  if (!ctx.ownerActive) redirect('/owner/login?error=account_suspended');
  return { user: ctx.user, memberships: ctx.memberships, isPlatformAdmin: ctx.isPlatformAdmin };
}

export async function requirePlatformAdmin(nextPath = '/admin'): Promise<SessionUser> {
  const ctx = await getGuardContext();
  if (!ctx.user) redirect(`/owner/login?next=${encodeURIComponent(nextPath)}`);
  if (!ctx.isPlatformAdmin) redirect('/?error=admin_only');
  return ctx.user;
}

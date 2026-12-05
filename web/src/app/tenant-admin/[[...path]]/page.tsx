import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { getGuardContext } from '@/lib/auth/guards';
import { supabaseServerReadClient } from '@/lib/supabase/clients';
import { getEnv } from '@/lib/env-init';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Venue admin' };

const SECTIONS = new Set([
  'calendar', 'bookings', 'customers', 'pricing', 'promotions',
  'website', 'staff', 'reports', 'settings', 'payments', 'photos', 'reviews', 'expenses', 'partners', 'coupons',
]);

async function resolveSlug() {
  const h = await headers();
  const explicit = h.get('x-turfly-venue-slug');
  if (explicit) return explicit;
  const host = (h.get('host') || '').split(':')[0].toLowerCase();
  const { env } = getEnv();
  const root = (env.ROOT_DOMAIN || '').toLowerCase();
  if (root && host.endsWith(`.${root}`)) return host.slice(0, -(root.length + 1));
  try {
    const supabase = await supabaseServerReadClient();
    const { data } = await supabase.rpc('resolve_venue_domain', { p_host: host });
    return typeof data === 'string' ? data : null;
  } catch {
    return null;
  }
}

export default async function TenantAdminPage({ params }: { params: Promise<{ path?: string[] }> }) {
  const { path = [] } = await params;
  const slug = await resolveSlug();
  if (!slug) notFound();

  const pathSuffix = path.length ? `/${path.join('/')}` : '';
  const ctx = await getGuardContext();
  if (!ctx.user) {
    redirect(`/owner/login?next=${encodeURIComponent(`/admin${pathSuffix}`)}`);
  }

  const supabase = await supabaseServerReadClient();
  const { data } = await supabase.rpc('venue_admin_by_slug', { p_slug: slug });
  const venue = (Array.isArray(data) ? data[0] : data) as { id: string; name: string; slug: string; status: string } | null;
  if (!venue?.id) notFound();

  let isMember = ctx.user.id && ctx.memberships.some((m) => m.venue_id === venue.id);
  if (!isMember) {
    const { data: member } = await supabase.rpc('has_venue_membership', { p_venue_id: venue.id, p_user_id: ctx.user.id });
    isMember = Boolean(member) || ctx.isPlatformAdmin;
  }

  if (!isMember) {
    return (
      <main className="grid min-h-screen place-items-center bg-background px-4">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
          <h1 className="font-display text-xl font-bold text-foreground">Access denied</h1>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            You are signed in, but your account is not a member of {venue.name}. Ask the owner to invite you with the correct email.
          </p>
          <Link href="/owner/dashboard" className="mt-4 inline-flex h-9 items-center rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground">Go to owner console</Link>
        </div>
      </main>
    );
  }

  if (path[0] === 'login') {
    redirect(`/owner/venues/${venue.id}/calendar`);
  }

  const requested = path[0] || 'calendar';
  const section = SECTIONS.has(requested) ? requested : 'calendar';
  redirect(`/owner/venues/${venue.id}/${section}`);
}

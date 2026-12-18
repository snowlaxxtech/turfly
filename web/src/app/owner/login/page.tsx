import { redirect } from 'next/navigation';
import AuthForm from '@/components/common/AuthForm';
import { getGuardContext, resolveAuthenticatedHome } from '@/lib/auth/guards';

export const metadata = { title: 'Owner sign-in', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function OwnerLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const [{ next, error }, ctx] = await Promise.all([searchParams, getGuardContext()]);
  if (ctx.user && ctx.ownerActive && error !== 'account_suspended') {
    redirect(
      resolveAuthenticatedHome({
        isPlatformAdmin: ctx.isPlatformAdmin,
        membershipsCount: ctx.memberships.length,
        surface: 'owner',
        requestedNext: next,
      })
    );
  }
  return <AuthForm variant="owner-login" next={next} />;
}

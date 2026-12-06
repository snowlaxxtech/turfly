import { redirect } from 'next/navigation';
import AuthForm from '@/components/common/AuthForm';
import { getGuardContext, resolveAuthenticatedHome } from '@/lib/auth/guards';

export const metadata = { robots: { index: false, follow: false }, title: 'Log in' };
export const dynamic = 'force-dynamic';

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const [{ next }, ctx] = await Promise.all([searchParams, getGuardContext()]);
  if (ctx.user) {
    redirect(
      resolveAuthenticatedHome({
        isPlatformAdmin: ctx.isPlatformAdmin,
        membershipsCount: ctx.memberships.length,
        surface: 'player',
        requestedNext: next,
      })
    );
  }
  return <AuthForm variant="customer-login" next={next} />;
}

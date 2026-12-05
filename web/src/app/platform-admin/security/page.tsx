import { requirePlatformAdmin } from '@/lib/auth/guards';
import { safeAdminNextPath } from '@/lib/auth/mfa';
import { getMfaState } from '@/app/platform-admin/security/status';
import { SecurityConsole } from '@/components/platform-admin/SecurityConsole';

export const metadata = {
  title: 'Platform admin security',
  robots: { index: false, follow: false },
};
export const dynamic = 'force-dynamic';

export default async function PlatformAdminSecurityPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePlatformAdmin('/platform-admin/security');

  const params = await searchParams;
  const required = params.required === '1';
  const suppliedNext = typeof params.next === 'string' ? params.next : undefined;
  const nextPath = safeAdminNextPath(suppliedNext);

  const state = await getMfaState();

  return <SecurityConsole state={state} required={required} nextPath={nextPath} />;
}

import { PublicFooter, PublicNavbar } from '@/components/common/Chrome';
import { getGuardContext } from '@/lib/auth/guards';
import { getRequestHostContext } from '@/lib/host';
import { BookingStatusView } from '@/components/booking/BookingStatusView';

export const metadata = { title: 'Booking status', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function BookingStatusPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const [ctx, context] = await Promise.all([getGuardContext(), getRequestHostContext()]);
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <PublicNavbar user={ctx.user} />
      <main className="flex-1">
        <div className="container-wide max-w-xl py-12">
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">Booking status</h1>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            This page checks the status and confirms only what the server has actually recorded.
          </p>
          <div className="mt-6">
            <BookingStatusView initialToken={token} mainHost={context.isMainHost} />
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

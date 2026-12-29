import type { Metadata } from 'next';
import { getRequestHostContext } from '@/lib/host';

export async function generateMetadata(): Promise<Metadata> {
  const ctx = await getRequestHostContext();
  try {
    return { metadataBase: new URL(ctx.baseUrl) };
  } catch {
    return {};
  }
}

export default function VenueSiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}

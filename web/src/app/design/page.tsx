import { notFound } from 'next/navigation';
import { designFontVariables } from '@/lib/design/fonts';
import { isDesignPreviewEnabled } from '@/lib/design/config';
import { DesignPreview } from '@/components/design/DesignPreview';
import { DesignSpecimens } from '@/components/marketing/DesignSpecimens';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Design system preview',
  robots: { index: false, follow: false },
};

export default function DesignPage() {
  if (!isDesignPreviewEnabled()) notFound();
  return (
    <div className={designFontVariables}>
      <DesignSpecimens />
      <DesignPreview />
    </div>
  );
}

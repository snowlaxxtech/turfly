'use client';

import * as React from 'react';
import { Eye, Smartphone } from 'lucide-react';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import type { OnboardingData } from './types';
import { VenueSitePreview } from './VenueSitePreview';

interface PreviewSurfaceProps {
  data: OnboardingData;
  domain: string;
  templateId: string;
}

export function PreviewSheetButton({
  data,
  domain,
  templateId,
  className,
  label = 'Preview site',
  compact = false,
}: PreviewSurfaceProps & {
  className?: string;
  label?: string;
  compact?: boolean;
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className={cn('h-11', className)}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        title="Open a mobile preview of your venue website"
      >
        {compact ? <Smartphone aria-hidden /> : <Eye aria-hidden />}
        <span className={compact ? 'sr-only' : undefined}>{label}</span>
      </Button>
      <BottomSheet
        open={open}
        onOpenChange={setOpen}
        title="Your website preview"
        description="This uses the details entered so far. It stays private until BookTurfly approves the venue."
        footer={
          <Button type="button" variant="outline" className="h-11 w-full" onClick={() => setOpen(false)}>
            Close preview
          </Button>
        }
      >
        <VenueSitePreview data={data} domain={domain} templateId={templateId} device="mobile" />
      </BottomSheet>
    </>
  );
}

export function PreviewRail({ data, domain, templateId }: PreviewSurfaceProps) {
  return (
    <aside className="hidden xl:block" aria-label="Live website preview">
      <div className="sticky top-24 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] font-black uppercase tracking-[0.16em] text-muted-foreground">Live preview</p>
          <span className="rounded-full border border-border px-2 py-0.5 text-[9px] font-bold text-muted-foreground">
            Private draft
          </span>
        </div>
        <VenueSitePreview data={data} domain={domain} templateId={templateId} />
      </div>
    </aside>
  );
}

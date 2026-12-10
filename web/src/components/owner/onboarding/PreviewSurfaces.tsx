'use client';

import * as React from 'react';
import { Eye, Monitor, Smartphone, X } from 'lucide-react';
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
  const [device, setDevice] = React.useState<'mobile' | 'desktop'>('mobile');

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className={cn('h-11', className)}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        title="Open an interactive preview of your venue website"
      >
        {compact ? <Smartphone aria-hidden /> : <Eye aria-hidden />}
        <span className={compact ? 'sr-only' : undefined}>{label}</span>
      </Button>
      <BottomSheet
        open={open}
        onOpenChange={setOpen}
        title="Your website preview"
        description="Switch between Mobile and Desktop views. Stays private until BookTurfly approves the venue."
        footer={
          <Button type="button" variant="outline" className="h-11 w-full" onClick={() => setOpen(false)}>
            Close preview
          </Button>
        }
      >
        <div className="sticky top-0 z-20 -mx-1 mb-3 flex items-center justify-between gap-2 rounded-xl border border-border bg-card/95 px-2.5 py-2 backdrop-blur-md">
          <div className="inline-flex rounded-lg border border-border bg-background p-0.5">
            <button
              type="button"
              onClick={() => setDevice('mobile')}
              aria-pressed={device === 'mobile'}
              className={cn(
                'inline-flex min-h-9 items-center gap-1.5 rounded-md px-3 text-xs font-bold transition-colors',
                device === 'mobile' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Smartphone className="size-3.5" aria-hidden /> Mobile
            </button>
            <button
              type="button"
              onClick={() => setDevice('desktop')}
              aria-pressed={device === 'desktop'}
              className={cn(
                'inline-flex min-h-9 items-center gap-1.5 rounded-md px-3 text-xs font-bold transition-colors',
                device === 'desktop' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Monitor className="size-3.5" aria-hidden /> Desktop
            </button>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close preview"
            className="grid size-9 place-items-center rounded-lg border border-border text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <div className={cn(device === 'desktop' && 'overflow-x-auto')}>
          <div className={cn(device === 'desktop' ? 'min-w-[680px]' : 'mx-auto max-w-[390px]')}>
            <VenueSitePreview data={data} domain={domain} templateId={templateId} device={device} />
          </div>
        </div>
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

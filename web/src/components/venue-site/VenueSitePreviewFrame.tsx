'use client';

import * as React from 'react';
import type { ReactNode } from 'react';
import { Monitor, Smartphone, Tablet } from 'lucide-react';
import { cn } from '@/lib/utils';

type PreviewDevice = 'desktop' | 'tablet' | 'mobile';

const DEVICES: { key: PreviewDevice; label: string; icon: typeof Monitor; width: string }[] = [
  { key: 'desktop', label: 'Desktop', icon: Monitor, width: '100%' },
  { key: 'tablet', label: 'Tablet', icon: Tablet, width: '834px' },
  { key: 'mobile', label: 'Mobile', icon: Smartphone, width: '390px' },
];

export function VenueSitePreviewFrame({ children }: { children: ReactNode }) {
  const [device, setDevice] = React.useState<PreviewDevice>('desktop');
  const active = DEVICES.find((entry) => entry.key === device) ?? DEVICES[0];

  return (
    <div className="min-h-[70vh] bg-muted/40">
      <div className="container-wide flex flex-wrap items-center justify-between gap-3 py-3">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
          Device preview
        </p>
        <div className="inline-flex max-w-full overflow-x-auto rounded-xl border border-border bg-background p-0.5" role="group" aria-label="Preview device">
          {DEVICES.map((entry) => {
            const Icon = entry.icon;
            return (
              <button
                key={entry.key}
                type="button"
                aria-pressed={device === entry.key}
                onClick={() => setDevice(entry.key)}
                className={cn(
                  'inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                  entry.key === 'tablet' && 'hidden sm:inline-flex',
                  device === entry.key
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <Icon className="size-3.5" aria-hidden />
                {entry.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="container-wide pb-10">
        <div
          className={cn(
            'mx-auto w-full overflow-x-clip border border-border bg-background shadow-sm transition-[max-width] duration-300 ease-out motion-reduce:transition-none',
            device === 'mobile' &&
              'my-2 sm:my-3 sm:max-h-[820px] sm:overflow-y-auto sm:rounded-[32px] sm:border-[8px] sm:border-zinc-900 sm:shadow-2xl',
            device === 'tablet' && 'my-2 overflow-x-auto rounded-2xl border-4 border-zinc-800 shadow-xl'
          )}
          style={{ maxWidth: device === 'desktop' ? '100%' : active.width }}
          data-preview-device={device}
        >
          {device === 'mobile' && (
            <div className="sticky top-0 z-40 hidden items-center justify-center bg-zinc-900 py-1.5 sm:flex" aria-hidden>
              <span className="h-1.5 w-16 rounded-full bg-zinc-700" />
            </div>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}

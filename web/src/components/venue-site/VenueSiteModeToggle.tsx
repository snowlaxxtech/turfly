'use client';

import * as React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSiteMode } from './site-mode-context';
import type { SiteModePreference } from '@/lib/venue-site/theme';

const OPTIONS: { value: SiteModePreference; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'Match device', icon: Monitor },
];

export function VenueSiteModeToggle({ className }: { className?: string }) {
  const mode = useSiteMode();
  const detailsRef = React.useRef<HTMLDetailsElement>(null);
  if (!mode) return null;

  const CurrentIcon = mode.resolvedMode === 'dark' ? Moon : Sun;

  function choose(preference: SiteModePreference) {
    mode?.setPreference(preference);
    if (detailsRef.current) detailsRef.current.open = false;
  }

  return (
    <details ref={detailsRef} className={cn('relative', className)}>
      <summary
        className={cn(
          'grid size-11 cursor-pointer list-none place-items-center rounded-[var(--site-radius-sm)] border border-border bg-background text-foreground transition-colors',
          'hover:border-primary/45 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [&::-webkit-details-marker]:hidden',
        )}
        aria-label={`Colour mode: ${mode.preference === 'system' ? 'match device' : mode.preference}`}
        title="Colour mode"
      >
        <CurrentIcon className="size-4" aria-hidden />
      </summary>
      <div className="absolute right-0 z-50 mt-2 w-44 overflow-hidden rounded-[var(--site-radius-md)] border border-border bg-card p-1 shadow-lift">
        {OPTIONS.map((option) => {
          const Icon = option.icon;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => choose(option.value)}
              aria-pressed={mode.preference === option.value}
              className={cn(
                'flex min-h-11 w-full items-center gap-2 rounded-[var(--site-radius-sm)] px-3 text-left text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                mode.preference === option.value
                  ? 'bg-secondary text-foreground'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              {option.label}
            </button>
          );
        })}
      </div>
    </details>
  );
}

'use client';

import * as React from 'react';
import { Languages } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface LanguageOption {
  code: string;
  label: string;
  available?: boolean;
}

export interface LanguageToggleProps {
  options: LanguageOption[];
  value: string;
  onChange?: (code: string) => void;
  className?: string;
}

export function LanguageToggle({ options, value, onChange, className }: LanguageToggleProps) {
  return (
    <div className={cn('inline-flex items-center gap-1 rounded-xl border border-border bg-card p-1', className)} role="group" aria-label="Language">
      <span className="grid size-11 place-items-center text-muted-foreground" aria-hidden>
        <Languages className="size-4" />
      </span>
      {options.map((option) => {
        const active = option.code === value;
        const available = option.available !== false;
        return (
          <button
            key={option.code}
            type="button"
            aria-pressed={active}
            disabled={!available}
            title={available ? option.label : `${option.label} is not available yet`}
            onClick={() => onChange?.(option.code)}
            className={cn(
              'min-h-11 min-w-11 rounded-lg px-2.5 text-[11px] font-bold uppercase tracking-[0.08em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-45',
              active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            {option.code}
            <span className="sr-only"> - {option.label}</span>
          </button>
        );
      })}
      {options.some((option) => option.available === false) ? (
        <span className="px-1 text-[9px] font-semibold text-muted-foreground">Phase 4</span>
      ) : null}
    </div>
  );
}

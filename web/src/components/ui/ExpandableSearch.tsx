'use client';

import * as React from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ExpandableSearchProps {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  label?: string;
  className?: string;
}

/**
 * Compact pill button that expands smoothly on tap/focus into an active search
 * bar, keeping mobile toolbars uncluttered until needed.
 */
export function ExpandableSearch({
  value,
  onChange,
  placeholder = 'Search guides...',
  label = 'Search',
  className,
}: ExpandableSearchProps) {
  const [expanded, setExpanded] = React.useState(Boolean(value));
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const isOpen = expanded || Boolean(value);

  const openSearch = () => {
    setExpanded(true);
    window.requestAnimationFrame(() => inputRef.current?.focus());
  };

  const clearOrClose = () => {
    if (value) {
      onChange('');
      inputRef.current?.focus();
    } else {
      setExpanded(false);
    }
  };

  return (
    <div
      className={cn(
        'relative flex h-11 items-center overflow-hidden rounded-full border border-border bg-card transition-[width,border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
        isOpen
          ? 'w-full border-primary/45 shadow-sm ring-2 ring-primary/10 sm:w-64'
          : 'w-28 hover:border-primary/40',
        className
      )}
    >
      <button
        type="button"
        onClick={openSearch}
        aria-expanded={isOpen}
        aria-label={label}
        className={cn(
          'flex h-full shrink-0 items-center gap-1.5 px-3.5 text-xs font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          isOpen ? 'pointer-events-none px-3 text-primary' : 'w-full justify-center'
        )}
      >
        <Search className="size-3.5 shrink-0" aria-hidden />
        {!isOpen ? <span>{label}</span> : null}
      </button>

      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={() => {
          if (!value) setExpanded(false);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            onChange('');
            setExpanded(false);
          }
        }}
        placeholder={placeholder}
        aria-label={placeholder}
        tabIndex={isOpen ? 0 : -1}
        className={cn(
          'h-full min-w-0 flex-1 bg-transparent pr-9 text-base text-foreground placeholder:text-muted-foreground/75 focus:outline-none sm:text-xs',
          !isOpen && 'pointer-events-none opacity-0'
        )}
      />

      {isOpen ? (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={clearOrClose}
          aria-label={value ? 'Clear search' : 'Close search'}
          className="absolute right-1 grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="size-3.5" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}

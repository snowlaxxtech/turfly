'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Check, ChevronDown, Languages } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, type Locale } from '@/i18n/config';
import { cn } from '@/lib/utils';

const OPTIONS: { code: Locale; label: string; short: string }[] = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'hi', label: 'हिन्दी', short: 'हिं' },
  { code: 'mr', label: 'मराठी', short: 'मर' },
];

function persistLocale(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax`;
}

export function LanguageSwitcher({
  value,
  onChange,
  variant = 'menu',
  className,
  ariaLabel = 'Language',
}: {
  value: Locale;
  onChange?: (locale: Locale) => void;
  variant?: 'menu' | 'inline' | 'pills';
  className?: string;
  ariaLabel?: string;
}) {
  const router = useRouter();
  const active = OPTIONS.find((option) => option.code === value) ?? OPTIONS[0];

  const select = React.useCallback(
    (locale: Locale) => {
      if (locale === value) return;
      persistLocale(locale);
      onChange?.(locale);
      router.refresh();
    },
    [onChange, router, value]
  );

  if (variant === 'pills') {
    return (
      <div
        role="group"
        aria-label={ariaLabel}
        className={cn(
          'inline-flex items-center rounded-full border border-border bg-secondary/80 p-0.5',
          className
        )}
      >
        {OPTIONS.map((option) => {
          const isCurrent = option.code === value;
          return (
            <button
              key={option.code}
              type="button"
              lang={option.code}
              aria-pressed={isCurrent}
              title={option.label}
              onClick={() => select(option.code)}
              className={cn(
                'inline-flex min-h-9 min-w-[2.05rem] items-center justify-center rounded-full px-2 text-[11px] font-bold leading-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                isCurrent
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {option.short}
            </button>
          );
        })}
      </div>
    );
  }

  if (variant === 'inline') {
    return (
      <div
        className={cn(
          'relative inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-card pl-2.5 pr-2',
          className
        )}
      >
        <Languages className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <select
          value={value}
          onChange={(event) => select(event.target.value as Locale)}
          aria-label={ariaLabel}
          className="min-h-11 min-w-0 cursor-pointer appearance-none bg-transparent py-2 pr-5 text-[11px] font-bold text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {OPTIONS.map((option) => (
            <option key={option.code} value={option.code} lang={option.code}>
              {option.code === 'en' ? 'English' : option.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2 size-3.5 text-muted-foreground" aria-hidden />
      </div>
    );
  }

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn(
            'h-10 gap-1.5 rounded-full border-border bg-secondary/60 px-3 text-foreground hover:bg-secondary',
            className
          )}
          aria-label={`${ariaLabel}: ${active.label}`}
        >
          <Languages className="size-3.5 text-primary" aria-hidden />
          <span className="text-xs font-bold leading-none">{active.short}</span>
          <ChevronDown className="size-3 text-muted-foreground" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44 rounded-xl p-1.5">
        {OPTIONS.map((option) => (
          <DropdownMenuItem
            key={option.code}
            onSelect={() => select(option.code)}
            className="min-h-11 rounded-lg px-3 text-sm font-semibold"
          >
            <span lang={option.code}>{option.label}</span>
            <span className="ml-2 text-[11px] font-bold text-muted-foreground">{option.short}</span>
            {option.code === value ? <Check className="ml-auto size-4 text-primary" aria-hidden /> : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

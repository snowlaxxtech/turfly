'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Check, Languages, Type } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { LOCALE_COOKIE, isLocale, type Locale } from '@/i18n/config';
import { setOwnerLocale } from '@/app/owner/dashboard/preferences-actions';
import {
  TEXT_SIZE_LABELS,
  TEXT_SIZES,
  TEXT_SIZE_STORAGE_KEY,
  resolveStoredTextSize,
  textSizePx,
  type OwnerTextSize,
} from '@/components/owner/owner-preferences';
import { NEEDS_NATIVE_REVIEW_NOTE } from '@/components/owner/owner-labels';

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

const LOCALE_LABELS: Record<Locale, string> = {
  en: 'English',
  hi: 'Hindi',
  mr: 'Marathi',
};

function readCookieLocale(): Locale {
  if (typeof document === 'undefined') return 'en';
  const match = document.cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${LOCALE_COOKIE}=`));
  const value = match ? decodeURIComponent(match.slice(LOCALE_COOKIE.length + 1)) : '';
  return isLocale(value) ? value : 'en';
}

export function OwnerPreferences({ initialLocale = 'en' }: { initialLocale?: Locale }) {
  const router = useRouter();
  const [textSize, setTextSize] = React.useState<OwnerTextSize>('md');
  const [locale, setLocale] = React.useState<Locale>(initialLocale);
  const [localeError, setLocaleError] = React.useState('');
  const [pending, setPending] = React.useState(false);

  React.useEffect(() => {
    let stored: OwnerTextSize = 'md';
    try {
      stored = resolveStoredTextSize(window.localStorage.getItem(TEXT_SIZE_STORAGE_KEY));
    } catch {
    }
    setTextSize(stored);
    document.documentElement.style.fontSize = textSizePx(stored);
    setLocale(readCookieLocale());
  }, []);

  function applyTextSize(next: OwnerTextSize) {
    setTextSize(next);
    document.documentElement.style.fontSize = textSizePx(next);
    try {
      window.localStorage.setItem(TEXT_SIZE_STORAGE_KEY, next);
    } catch {
    }
  }

  async function changeLocale(next: Locale) {
    setLocaleError('');
    setPending(true);
    try {
      const result = await setOwnerLocale(next);
      if (result?.error) {
        setLocaleError(result.error);
        return;
      }
      setLocale(next);
      window.dispatchEvent(new CustomEvent('turfly:locale', { detail: next }));
      router.refresh();
    } catch {
      setLocaleError('The language could not be saved. Try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            'grid size-11 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
            focusRing
          )}
          aria-label="Display and language settings"
        >
          <Type className="size-4" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="flex items-center gap-1.5">
          <Type className="size-3.5" aria-hidden /> Text size
        </DropdownMenuLabel>
        {TEXT_SIZES.map((size) => (
          <DropdownMenuCheckboxItem
            key={size}
            checked={textSize === size}
            onCheckedChange={() => applyTextSize(size)}
          >
            {TEXT_SIZE_LABELS[size]}
            {textSize === size && <Check className="ml-auto size-3.5 text-primary" aria-hidden />}
          </DropdownMenuCheckboxItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="flex items-center gap-1.5">
          <Languages className="size-3.5" aria-hidden /> Language
        </DropdownMenuLabel>
        {(['en', 'hi', 'mr'] as const).map((code) => (
          <DropdownMenuItem
            key={code}
            disabled={pending}
            onSelect={() => {
              void changeLocale(code);
            }}
          >
            <span className="flex-1">{LOCALE_LABELS[code]}</span>
            {locale === code && <Check className="size-3.5 text-primary" aria-hidden />}
          </DropdownMenuItem>
        ))}
        <div className="px-2 pb-1 pt-2">
          <p className="text-[10px] leading-relaxed text-muted-foreground">{NEEDS_NATIVE_REVIEW_NOTE}</p>
          {localeError && (
            <p role="alert" className="mt-1 text-[10px] font-semibold text-destructive">
              {localeError}
            </p>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

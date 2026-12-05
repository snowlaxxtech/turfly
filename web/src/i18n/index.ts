import { DEFAULT_LOCALE, type Locale } from './config';
import { en, type Dictionary } from './dictionaries/en';
import { hi } from './dictionaries/hi';
import { mr } from './dictionaries/mr';

export { DEFAULT_LOCALE, LOCALES, LOCALE_COOKIE, isLocale, isLocaleEnabled, enabledLocales } from './config';
export type { Locale } from './config';
export type { Dictionary } from './dictionaries/en';

export const DICTIONARIES: Record<Locale, Dictionary> = { en, hi, mr };

export function getDictionary(locale: Locale = DEFAULT_LOCALE): Dictionary {
  return DICTIONARIES[locale] ?? DICTIONARIES[DEFAULT_LOCALE];
}

export function interpolate(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{([a-z_]+)\}/gi, (match, key: string) => {
    const value = values[key];
    return value === undefined ? match : String(value);
  });
}

function localeTag(locale: Locale): string {
  return locale === 'en' ? 'en-IN' : `${locale}-IN`;
}

export function formatCurrency(paise: number, locale: Locale = DEFAULT_LOCALE): string {
  return new Intl.NumberFormat(localeTag(locale), {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
    numberingSystem: 'latn',
  }).format(Math.max(0, Math.round(paise)) / 100);
}

export function formatDate(
  value: string | number | Date,
  locale: Locale = DEFAULT_LOCALE,
  options: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short', year: 'numeric' }
): string {
  return new Intl.DateTimeFormat(localeTag(locale), {
    timeZone: 'Asia/Kolkata',
    numberingSystem: 'latn',
    ...options,
  }).format(new Date(value));
}

export function formatTime(
  value: string | number | Date,
  locale: Locale = DEFAULT_LOCALE,
  options: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit', hour12: true }
): string {
  return new Intl.DateTimeFormat(localeTag(locale), {
    timeZone: 'Asia/Kolkata',
    numberingSystem: 'latn',
    ...options,
  }).format(new Date(value));
}

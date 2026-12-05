export const LOCALES = ['en', 'hi', 'mr'] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'en';
export const LOCALE_COOKIE = 'turfly_locale';
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

export function enabledLocales(): Locale[] {
  const configured = process.env.I18N_ENABLED_LOCALES || DEFAULT_LOCALE;
  const enabled = configured
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(isLocale);
  return enabled.length > 0 ? Array.from(new Set(enabled)) : [DEFAULT_LOCALE];
}

export function isLocaleEnabled(locale: Locale): boolean {
  return enabledLocales().includes(locale);
}

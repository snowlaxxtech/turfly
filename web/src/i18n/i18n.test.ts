import { describe, expect, it } from 'vitest';
import { DICTIONARIES, formatCurrency, formatDate, formatTime, getDictionary } from './index';
import { DEFAULT_LOCALE, enabledLocales, isLocale, isLocaleEnabled, LOCALES, type Locale } from './config';

function keys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) => keys(child, prefix ? `${prefix}.${key}` : key));
}

describe('i18n foundation', () => {
  it('has the same key shape for every locale', () => {
    const english = keys(DICTIONARIES.en).sort();
    for (const locale of LOCALES) {
      expect(keys(DICTIONARIES[locale]).sort(), locale).toEqual(english);
    }
  });

  it('falls back to English', () => {
    expect(getDictionary('en')).toBe(DICTIONARIES.en);
    expect(getDictionary('hi')).toBe(DICTIONARIES.hi);
    expect(getDictionary('mr')).toBe(DICTIONARIES.mr);
    expect(getDictionary('en')).toBe(getDictionary(DEFAULT_LOCALE));
  });

  it('validates locale codes', () => {
    expect(isLocale('en')).toBe(true);
    expect(isLocale('hi')).toBe(true);
    expect(isLocale('mr')).toBe(true);
    expect(isLocale('ta')).toBe(false);
    expect(isLocale('')).toBe(false);
    expect(isLocale(null)).toBe(false);
  });

  it('keeps unreviewed locales disabled by default', () => {
    expect(enabledLocales()).toEqual(['en']);
    expect(isLocaleEnabled('en')).toBe(true);
    expect(isLocaleEnabled('hi')).toBe(false);
    expect(isLocaleEnabled('mr')).toBe(false);
  });

  it('formats INR, date and time for every locale without throwing', () => {
    for (const locale of LOCALES) {
      expect(formatCurrency(120000, locale)).toContain('1,200');
      expect(formatDate('2026-11-14T12:00:00Z', locale)).toMatch(/2026/);
      expect(formatTime('2026-11-14T12:00:00Z', locale)).toMatch(/pm|PM/i);
    }
  });

  it('exposes typed dictionaries only for supported locales', () => {
    const locales: Locale[] = ['en', 'hi', 'mr'];
    expect(Object.keys(DICTIONARIES).sort()).toEqual(locales.sort());
  });
});

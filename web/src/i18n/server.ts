import { cookies } from 'next/headers';
import { DEFAULT_LOCALE, isLocale, isLocaleEnabled, LOCALE_COOKIE, type Locale } from './config';
import { getDictionary, type Dictionary } from './index';

export async function getLocale(): Promise<Locale> {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(value) && isLocaleEnabled(value) ? value : DEFAULT_LOCALE;
}

export async function getServerDictionary(): Promise<{ locale: Locale; dictionary: Dictionary }> {
  const locale = await getLocale();
  return { locale, dictionary: getDictionary(locale) };
}

export async function getMarketingLocale(): Promise<Locale> {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

export async function getMarketingDictionary(): Promise<{ locale: Locale; dictionary: Dictionary }> {
  const locale = await getMarketingLocale();
  return { locale, dictionary: getDictionary(locale) };
}

'use server';

import { cookies } from 'next/headers';
import { z } from 'zod';
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE, isLocaleEnabled } from '@/i18n/config';

const localeSchema = z.enum(['en', 'hi', 'mr']);

export async function setOwnerLocale(locale: string) {
  const parsed = localeSchema.safeParse(locale);
  if (!parsed.success) return { error: 'Choose English, Hindi or Marathi.' };
  if (!isLocaleEnabled(parsed.data)) {
    return { error: 'That language is not enabled in this environment.' };
  }

  const store = await cookies();
  store.set(LOCALE_COOKIE, parsed.data, {
    path: '/',
    maxAge: LOCALE_COOKIE_MAX_AGE,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });
  return { ok: true };
}
